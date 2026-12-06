// The slate logger (since Dec 6): opens the board headless with ?logger, waits until
// today's picks (BONES, MOUSSA, MOUSSA V2, NFL), best bets, injury reports and stakes
// have been read (SB.loggerDone, js/main.js) and the ledger has stopped changing,
// and leaves the merged ledger in the file it was given. The scheduled GitHub Action
// (.github/workflows/ledger.yml) runs it and commits that file to the `ledger`
// branch, which every page reads (js/ledger.js). Runs on any PC too:
//
//   cd tools/logger && npm install && npx playwright install chromium
//   node run.mjs --ledger ../../data/ledger.json [--minutes 25] [--channel msedge]
//
// It serves the repo itself (GET/POST /ledger backed by --ledger, like server.py), so
// the page's own merge (js/ledger.js) is what writes the file. --profile keeps the
// browser profile between runs: the season's game rows are cached in its
// localStorage, and a fresh profile reads ~325 NBA summaries before the models exist.
import { createServer } from 'node:http';
import { readFile, writeFile, rename, mkdir, appendFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const arg = (name, def) => {
  const i = process.argv.indexOf(`--${name}`);
  return i > 0 && process.argv[i + 1] ? process.argv[i + 1] : def;
};
const LEDGER = path.resolve(arg('ledger', path.join(ROOT, 'data', 'ledger.json')));
const PORT = Number(arg('port', 5174));
const MINUTES = Number(arg('minutes', 25)); // the most it waits for the page
const SETTLE = Number(arg('settle', 60)); // seconds the ledger must sit still after the page is done
const PROFILE = path.resolve(arg('profile', path.join(ROOT, 'data', 'logger-profile')));
const CHANNEL = arg('channel', undefined); // e.g. msedge on Windows; default: Playwright's Chromium
const TZ = arg('tz', 'America/Chicago'); // the board's sports day turns at 6 AM local time
const KEYS = ['sb.bestBets', 'sb.moussaPicks', 'sb.moussa2Picks', 'sb.bonesPicks', 'sb.nflPicks', 'sb.injuryLog', 'sb.stakesLog'];
const log = (...a) => console.log(new Date().toISOString().slice(11, 19), ...a);

// The ledger file: one entry per line, keys in order, so the branch's history diffs well.
function format(data) {
  const parts = [];
  for (const k of [...KEYS, ...Object.keys(data).filter((k) => !KEYS.includes(k)).sort()]) {
    const v = data[k];
    if (!v || typeof v !== 'object') continue;
    const ids = Object.keys(v).sort();
    parts.push(`${JSON.stringify(k)}: {${ids.length ? '\n' + ids.map((id) => `  ${JSON.stringify(id)}: ${JSON.stringify(v[id])}`).join(',\n') + '\n' : ''}}`);
  }
  return `{\n${parts.join(',\n')}\n}\n`;
}
async function readLedger() {
  try {
    return JSON.parse(await readFile(LEDGER, 'utf8')) || {};
  } catch (e) {
    return {};
  }
}
const counts = (d) => Object.fromEntries(KEYS.map((k) => [k, Object.keys(d[k] || {}).length]));
const hash = (s) => createHash('sha1').update(s).digest('hex');

// ---------- the static server ----------
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.ico': 'image/x-icon', '.webmanifest': 'application/manifest+json' };
let posts = 0;
const server = createServer(async (req, res) => {
  const url = new URL(req.url, 'http://localhost');
  try {
    if (url.pathname === '/ledger') {
      if (req.method === 'GET') {
        const body = JSON.stringify(await readLedger());
        res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
        return res.end(body);
      }
      if (req.method === 'POST') {
        const chunks = [];
        for await (const c of req) chunks.push(c);
        const data = JSON.parse(Buffer.concat(chunks).toString('utf8'));
        if (!data || typeof data !== 'object' || Array.isArray(data)) throw new Error('not an object');
        await mkdir(path.dirname(LEDGER), { recursive: true });
        await writeFile(LEDGER + '.tmp', format(data));
        await rename(LEDGER + '.tmp', LEDGER);
        posts++;
        res.writeHead(204);
        return res.end();
      }
    }
    // Only the page's own files: no dotfiles (.git), no data/, no tools/.
    const rel = decodeURIComponent(url.pathname).replace(/^\/+/, '') || 'index.html';
    if (rel.includes('\\') ||rel.split('/').some((p) => p.startsWith('.') || p === '..') || /^(data|tools|node_modules)\//.test(rel)) throw Object.assign(new Error('forbidden'), { code: 403 });
    const file = path.join(ROOT, rel);
    const body = await readFile(file);
    res.writeHead(200, { 'Content-Type': TYPES[path.extname(file)] || 'application/octet-stream', 'Cache-Control': 'no-cache' });
    res.end(body);
  } catch (e) {
    res.writeHead(e.code === 'ENOENT' ? 404 : e.code === 403 ? 403 : 400);
    res.end();
  }
});
await new Promise((r) => server.listen(PORT, '127.0.0.1', r));

// ---------- the run ----------
const before = await readLedger();
log(`ledger ${LEDGER}: ${JSON.stringify(counts(before))}`);
const ctx = await chromium.launchPersistentContext(PROFILE, { headless: true, channel: CHANNEL, timezoneId: TZ, locale: 'en-US', viewport: { width: 1400, height: 1000 } });
// ESPN's API refuses headless browsers (403 to a HeadlessChrome user agent) but
// serves plain clients, so the page's ESPN requests are fetched here, under a user
// agent that says what this is (not disguised as a browser), and handed back to the
// page. Logos and web fonts aren't needed for logging and are skipped.
const UA = 'ScoreboardLogger/1.0 (scheduled pick logger)';
let espn = 0;
let espnFailed = 0;
await ctx.route(/^https?:\/\/[a-z0-9.-]*\.espn\.com\//i, async (route) => {
  const req = route.request();
  if (req.method() === 'OPTIONS') return route.fulfill({ status: 204, headers: { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': '*' } });
  try {
    const r = await fetch(req.url(), { headers: { 'User-Agent': UA, Accept: 'application/json' }, signal: AbortSignal.timeout(20000) });
    const body = Buffer.from(await r.arrayBuffer());
    espn++;
    if (!r.ok) espnFailed++;
    await route.fulfill({ status: r.status, headers: { 'Content-Type': r.headers.get('content-type') || 'application/json', 'Access-Control-Allow-Origin': '*' }, body });
  } catch (e) {
    espnFailed++;
    await route.abort('failed').catch(() => {});
  }
});
await ctx.route(/^https:\/\/([a-z0-9.-]*\.espncdn\.com|fonts\.googleapis\.com|fonts\.gstatic\.com)\//i, (route) => route.abort());
const page = ctx.pages()[0] || (await ctx.newPage());
let errors = 0;
page.on('pageerror', (e) => {
  if (errors++ < 10) log('page error:', e.message);
});
await page.goto(`http://localhost:${PORT}/?logger`, { waitUntil: 'domcontentloaded' });

const deadline = Date.now() + MINUTES * 60e3;
let done = false;
let lastStatus = '';
let lastShown = 0;
while (Date.now() < deadline) {
  const st = await page.evaluate(() => ({ done: window.SB?.loggerDone || 0, status: window.SB?.logger?.status?.() || null })).catch((e) => ({ error: e.message }));
  const text = JSON.stringify(st.status || st.error || 'loading');
  if (text !== lastStatus || Date.now() - lastShown > 60e3) {
    log('status', text);
    lastStatus = text;
    lastShown = Date.now();
  }
  if (st.done) {
    done = true;
    break;
  }
  await new Promise((r) => setTimeout(r, 5000));
}
log(done ? 'the page is done; waiting for the ledger to sit still' : `gave up waiting after ${MINUTES} minutes; keeping what was logged`);

// Save until the ledger has stopped changing for SETTLE seconds (the stakes log and
// a late report fill in after the picks), or the deadline (plus a few minutes) passes.
let still = Date.now();
let prev = '';
const hardStop = Math.max(deadline, Date.now()) + 5 * 60e3;
for (;;) {
  await page.evaluate(() => window.SB?.ledger?.save?.()).catch(() => {});
  const now = hash(JSON.stringify(await readLedger()));
  if (now !== prev) {
    prev = now;
    still = Date.now();
  }
  if (!done || Date.now() - still >= SETTLE * 1000 || Date.now() > hardStop) break;
  await new Promise((r) => setTimeout(r, 10e3));
}

const finalStatus = await page.evaluate(() => window.SB?.logger?.status?.() || null).catch(() => null);
await ctx.close();
server.close();

const after = await readLedger();
const added = Object.fromEntries(KEYS.map((k) => [k, Object.keys(after[k] || {}).filter((id) => !(before[k] || {})[id]).length]));
const changed = Object.fromEntries(KEYS.map((k) => [k, Object.keys(after[k] || {}).filter((id) => (before[k] || {})[id] && JSON.stringify(before[k][id]) !== JSON.stringify(after[k][id])).length]));
const summary = [
  `### Ledger run ${new Date().toISOString()}`,
  `- page ${done ? "done" : "not done (timed out)"}; ${posts} writes; ${errors} page errors; ${espn} ESPN requests (${espnFailed} failed)`,
  `- status: \`${JSON.stringify(finalStatus)}\``,
  '',
  '| ledger | entries | new | updated |',
  '|---|---:|---:|---:|',
  ...KEYS.map((k) => `| ${k} | ${Object.keys(after[k] || {}).length} | ${added[k]} | ${changed[k]} |`),
  '',
].join('\n');
console.log(summary);
if (process.env.GITHUB_STEP_SUMMARY) await appendFile(process.env.GITHUB_STEP_SUMMARY, summary + '\n');
// Exit 0 either way: a partial run's entries are still worth committing.
process.exit(0);
