// The slate logger (since Dec 6): opens the board headless with ?logger, waits until
// today's picks (BONES, MOUSSA, SPENCER, NFL), best bets, injury reports and stakes
// have been read (SB.loggerDone, js/main.js), and leaves the merged ledger in the file
// it was given. The GitHub Action (.github/workflows/ledger.yml) runs it and commits
// that file to the `ledger` branch, which every page reads (js/ledger.js).
//
// --watch (since Dec 8): then keeps the board open until the day's last NBA or NFL
// start (or --hours), so picks, injury reports and best bets keep being re-read up to
// each lock on the page's own schedule (injury reports every 10 minutes, every 2 in
// the last half hour and every minute in the last 10; best bets every 10 minutes in
// the last hour), and runs --push-cmd every --push-every minutes when the ledger
// changed. GitHub's cron fired about 4 times on Dec 7 instead of ~22, so snapshots
// alone left a day's picks at their 7 AM read; one long watch covers the evening even
// when later triggers are dropped.
//
// Runs on any PC too:
//   cd tools/logger && npm install && npx playwright install chromium
//   node run.mjs --ledger ../../data/ledger.json [--watch] [--minutes 25] [--channel msedge]
//
// It serves the repo itself (GET/POST /ledger backed by --ledger, like server.py), so
// the page's own merge (js/ledger.js) is what writes the file. --profile keeps the
// browser profile between runs: the season's game rows are cached in its localStorage.
import { createServer } from 'node:http';
import { readFile, writeFile, rename, mkdir, appendFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { execFile } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { ROOT, KEYS, format, readLedger as readFileLedger } from './ledgerfile.mjs';

const arg = (name, def) => {
  const i = process.argv.indexOf(`--${name}`);
  return i > 0 && process.argv[i + 1] && !process.argv[i + 1].startsWith('--') ? process.argv[i + 1] : def;
};
const flag = (name) => process.argv.includes(`--${name}`);
const LEDGER = path.resolve(arg('ledger', path.join(ROOT, 'data', 'ledger.json')));
const PORT = Number(arg('port', 5174));
const MINUTES = Number(arg('minutes', 25)); // the most it waits for the page's first full read
const SETTLE = Number(arg('settle', 60)); // seconds the ledger must sit still before the end
const PROFILE = path.resolve(arg('profile', path.join(ROOT, 'data', 'logger-profile')));
const CHANNEL = arg('channel', undefined); // e.g. msedge on Windows; default: Playwright's Chromium
const TZ = arg('tz', 'America/Chicago'); // the board's sports day turns at 6 AM local time
const WATCH = flag('watch');
const HOURS = Number(arg('hours', 5.4)); // the longest a watch lasts (a GitHub job stops at 6 hours)
const GRACE = Number(arg('grace', 5)); // minutes a watch stays open after the last start
const PUSH_EVERY = Number(arg('push-every', 10)); // minutes between pushes while watching
const PUSH_CMD = arg('push-cmd', ''); // e.g. "node push.mjs": run with the ledger file as LEDGER_FILE
// --chain <file> (since Dec 9): the Action starts the next run itself when this run
// writes the file, so the logger never waits on GitHub's cron (Dec 8: no scheduled run
// fired between 10:57 and 23:36 UTC). A watch that ends with nothing left to start
// today first sleeps, browser closed, until the board's next 6 AM day turn (or --hours).
const CHAIN = arg('chain', '');
const started = Date.now();
const log = (...a) => console.log(new Date().toISOString().slice(11, 19), ...a);
const readLedger = () => readFileLedger(LEDGER);
const counts = (d) => Object.fromEntries(KEYS.map((k) => [k, Object.keys(d[k] || {}).length]));
const hash = (s) => createHash('sha1').update(s).digest('hex');
const hhmm = (t) => (t ? new Date(t).toISOString().slice(11, 16) : '-');
// The board's next 6 AM in --tz: when tomorrow's slate becomes today's.
function nextTurn(now = Date.now()) {
  const hour = (t) => +new Intl.DateTimeFormat('en-US', { timeZone: TZ, hour: 'numeric', hourCycle: 'h23' }).format(t);
  let t = Math.ceil((now + 1) / 36e5) * 36e5;
  for (let i = 0; i < 30 && hour(t) !== 6; i++) t += 36e5;
  return t;
}

// Today's entries and when each was last read: the run's own check that picks and
// bets keep moving up to their locks.
function todayReport(data, day) {
  if (!day) return '';
  const y = +day.slice(0, 4), m = +day.slice(4, 6) - 1, d = +day.slice(6, 8);
  const from = Date.UTC(y, m, d, 11); // 5-6 AM Central: the sports day's start, roughly
  const to = from + 864e5;
  const lines = [];
  const picks = Object.entries(data['sb.moussa2Picks'] || {}).filter(([, p]) => p.t >= from && p.t < to);
  for (const [id, p] of picks.sort((a, b) => a[1].t - b[1].t)) {
    const inj = data['sb.injuryLog']?.[id];
    const others = ['sb.bonesPicks', 'sb.moussa3Picks'].map((k) => data[k]?.[id]).map((x) => (x ? `${x[x.side] || x.side} ${hhmm(x.injAt)}` : '-'));
    lines.push(`  ${p.away}@${p.home} tip ${hhmm(p.t)}: SPENCER ${p[p.side] || p.side} ${p.conf} read ${hhmm(p.injAt)}; BONES ${others[0]}; MOUSSA ${others[1]}; injuries read ${hhmm(inj?.at)}${p.won != null ? (p.won ? ' won' : ' lost') : ''}`);
  }
  for (const [k, b] of Object.entries(data['sb.bestBets'] || {}).filter(([k]) => k.startsWith(day)).sort())
    lines.push(b.none ? `  bet ${k}: no edge left, no bet (was ${b.abbr}), read ${hhmm(b.at)} lock ${hhmm(b.lock)}` : `  bet ${k}: ${b.abbr} ${b.ml > 0 ? '+' : ''}${b.ml} read ${hhmm(b.at)} lock ${hhmm(b.lock)}${b.first ? `; first ${b.first.abbr} ${b.first.ml > 0 ? '+' : ''}${b.first.ml} at ${hhmm(b.first.at)}` : ''}${b.push ? ' push' : b.won != null ? (b.won ? ' won' : ' lost') : ''}`);
  return lines.join('\n');
}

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
    if (rel.includes('\\') || rel.split('/').some((p) => p.startsWith('.') || p === '..') || /^(data|tools|node_modules)\//.test(rel)) throw Object.assign(new Error('forbidden'), { code: 403 });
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

// ---------- pushing while watching ----------
let pushedHash = hash(JSON.stringify(await readLedger()));
let pushes = 0;
async function push(why) {
  if (!PUSH_CMD) return;
  const now = hash(JSON.stringify(await readLedger()));
  if (now === pushedHash) return;
  await new Promise((resolve) => {
    const [cmd, ...args] = PUSH_CMD.split(' ');
    execFile(cmd, args, { cwd: fileURLToPath(new URL('.', import.meta.url)), env: { ...process.env, LEDGER_FILE: LEDGER }, timeout: 120e3 }, (err, stdout, stderr) => {
      const out = `${stdout}${stderr}`.trim();
      if (err) log(`push (${why}) failed: ${err.message}${out ? `\n${out}` : ''}`);
      else {
        pushedHash = now;
        pushes++;
        log(`pushed (${why})${out ? `: ${out.split('\n').pop()}` : ''}`);
      }
      resolve();
    });
  });
}

// ---------- the run ----------
const before = await readLedger();
log(`ledger ${LEDGER}: ${JSON.stringify(counts(before))}${WATCH ? `; watching up to ${HOURS} h` : ''}`);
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

const status = () => page.evaluate(() => ({ done: window.SB?.loggerDone || 0, status: window.SB?.logger?.status?.() || null })).catch((e) => ({ error: e.message }));
const save = () => page.evaluate(() => window.SB?.ledger?.save?.()).catch(() => {});
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

// 1. The first full read.
const deadline = Date.now() + MINUTES * 60e3;
let done = false;
let lastStatus = '';
let lastShown = 0;
let st = null;
while (Date.now() < deadline) {
  st = await status();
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
  await wait(5000);
}
log(done ? 'the first read is done' : `gave up waiting after ${MINUTES} minutes; keeping what was logged`);
await save();
await push('first read');

// 2. The watch: the page keeps re-reading on its own; save and push as it goes.
const stop = started + HOURS * 36e5;
let idle = !WATCH; // the watch ended with nothing left to start today
if (WATCH && done) {
  let lastPush = Date.now();
  let lastReport = 0;
  let allStarted = 0;
  for (;;) {
    await wait(30e3);
    st = await status();
    const s = st.status;
    await save();
    if (Date.now() - lastPush >= PUSH_EVERY * 60e3) {
      await push('watch');
      lastPush = Date.now();
    }
    if (Date.now() - lastReport >= 30 * 60e3) {
      lastReport = Date.now();
      log(`watching: ${JSON.stringify(s)}\n${todayReport(await readLedger(), s?.day)}`);
    }
    if (!s) continue;
    if (s.lastTip == null) allStarted = allStarted || Date.now();
    else allStarted = 0;
    if (allStarted && Date.now() - allStarted >= GRACE * 60e3) {
      log('every game today has started; the watch is over');
      idle = true;
      break;
    }
    if (Date.now() >= stop) {
      log(`watched ${HOURS} hours; the next run takes over (last start today ${hhmm(s.lastTip)})`);
      break;
    }
  }
}

// 3. Save until the ledger has stopped changing for SETTLE seconds (the stakes log and
// a late report fill in after the picks), or a few minutes pass.
let still = Date.now();
let prev = '';
const hardStop = Date.now() + 5 * 60e3;
for (;;) {
  await save();
  const now = hash(JSON.stringify(await readLedger()));
  if (now !== prev) {
    prev = now;
    still = Date.now();
  }
  if (!done || Date.now() - still >= SETTLE * 1000 || Date.now() > hardStop) break;
  await wait(10e3);
}

const finalStatus = await page.evaluate(() => window.SB?.logger?.status?.() || null).catch(() => null);
await ctx.close();
server.close();
await push('end');

const after = await readLedger();
const added = Object.fromEntries(KEYS.map((k) => [k, Object.keys(after[k] || {}).filter((id) => !(before[k] || {})[id]).length]));
const changed = Object.fromEntries(KEYS.map((k) => [k, Object.keys(after[k] || {}).filter((id) => (before[k] || {})[id] && JSON.stringify(before[k][id]) !== JSON.stringify(after[k][id])).length]));
const summary = [
  `### Ledger run ${new Date(started).toISOString()} - ${new Date().toISOString()}`,
  `- page ${done ? 'done' : 'not done (timed out)'}${WATCH ? `, watched ${((Date.now() - started) / 36e5).toFixed(1)} h` : ''}; ${posts} writes; ${pushes} pushes; ${errors} page errors; ${espn} ESPN requests (${espnFailed} failed)`,
  `- status: \`${JSON.stringify(finalStatus)}\``,
  '',
  '| ledger | entries | new | updated |',
  '|---|---:|---:|---:|',
  ...KEYS.map((k) => `| ${k} | ${Object.keys(after[k] || {}).length} | ${added[k]} | ${changed[k]} |`),
  '',
  '```',
  todayReport(after, finalStatus?.day) || '(nothing today)',
  '```',
  '',
].join('\n');
console.log(summary);
if (process.env.GITHUB_STEP_SUMMARY) await appendFile(process.env.GITHUB_STEP_SUMMARY, summary + '\n');
// 4. With --chain: sleep to the day turn when today is over, then ask for the next run.
// Not after a failed first read, so a broken board can't start runs back to back.
if (CHAIN && WATCH && done) {
  if (idle) {
    const until = Math.min(stop, nextTurn() + 3 * 60e3);
    if (until > Date.now()) {
      log(`nothing left to start today; sleeping until ${new Date(until).toISOString().slice(11, 16)} UTC`);
      await wait(until - Date.now());
    }
  }
  await writeFile(CHAIN, new Date().toISOString() + '\n');
  log('the next run is asked for');
}
// Exit 0 either way: a partial run's entries are still worth committing.
process.exit(0);
