// The ledger file, shared by run.mjs and push.mjs: the page's own merge rule
// (js/ledger.js, evaluated here so there is one copy of it) and the file layout
// (one entry per line, keys in order, so the `ledger` branch's history diffs well).
import { readFileSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');

function loadLedgerJs() {
  const store = {};
  const win = { SB: {} };
  const sandbox = {
    window: win,
    localStorage: { getItem: (k) => store[k] ?? null, setItem: (k, v) => (store[k] = v) },
    location: { search: '?logger', hostname: 'localhost', pathname: '/' },
    XMLHttpRequest: function () {
      this.open = () => {};
      this.send = () => (this.status = 404);
      this.getResponseHeader = () => '';
    },
    document: { addEventListener() {}, hidden: false },
    setTimeout: () => 0,
    setInterval: () => 0,
    fetch: async () => ({ ok: false, status: 404 }),
  };
  const src = readFileSync(path.join(ROOT, 'js', 'ledger.js'), 'utf8');
  new Function(...Object.keys(sandbox), src)(...Object.values(sandbox));
  return win.SB.ledger;
}
const L = loadLedgerJs();
export const KEYS = L.KEYS;

// Two whole ledgers, entry by entry: nothing is dropped.
export function mergeAll(a, b) {
  const out = {};
  for (const k of new Set([...KEYS, ...Object.keys(a || {}), ...Object.keys(b || {})])) {
    const m = L.merge(a?.[k], b?.[k]);
    if (Object.keys(m).length || KEYS.includes(k)) out[k] = m;
  }
  return out;
}

export function format(data) {
  const parts = [];
  for (const k of [...KEYS, ...Object.keys(data).filter((k) => !KEYS.includes(k)).sort()]) {
    const v = data[k];
    if (!v || typeof v !== 'object') continue;
    const ids = Object.keys(v).sort();
    parts.push(`${JSON.stringify(k)}: {${ids.length ? '\n' + ids.map((id) => `  ${JSON.stringify(id)}: ${JSON.stringify(v[id])}`).join(',\n') + '\n' : ''}}`);
  }
  return `{\n${parts.join(',\n')}\n}\n`;
}

export async function readLedger(file) {
  try {
    return JSON.parse(await readFile(file, 'utf8')) || {};
  } catch (e) {
    return {};
  }
}
