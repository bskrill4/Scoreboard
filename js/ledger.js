// Ledger backup (since Nov 30): the pick and best-bet ledgers live in this
// browser's localStorage, and a browser that loses its site data loses them (the
// browser pane did, Nov 29). The local server (server.py / server.rb) keeps a
// copy in data/ledger.json: read once at page load, before the stores read
// localStorage (a synchronous request, a few KB on localhost), merged entry by
// entry, and written back whenever a ledger changes. Merging never drops an
// entry: an entry in both keeps the copy that knows more (settled, closing price).
// On a host without the endpoint (a static server) it does nothing.
(function () {
  const SB = (window.SB = window.SB || {});
  const KEYS = ['sb.bestBets', 'sb.moussaPicks', 'sb.moussa2Picks', 'sb.bonesPicks', 'sb.nflPicks', 'sb.injuryLog', 'sb.stakesLog'];
  const URL = 'ledger';
  const read = (k) => {
    try {
      const v = JSON.parse(localStorage.getItem(k) || 'null');
      return v && typeof v === 'object' && !Array.isArray(v) ? v : null;
    } catch (e) {
      return null;
    }
  };
  const write = (k, v) => {
    try {
      localStorage.setItem(k, JSON.stringify(v));
    } catch (e) {}
  };
  // The copy that knows more: settled beats open, then more fields, then this browser's.
  const known = (x) => (x && typeof x === 'object' ? (x.won != null ? 100 : 0) + (x.close != null ? 10 : 0) + Object.keys(x).length : 0);
  function merge(local, saved) {
    const out = { ...(saved || {}) };
    for (const [id, x] of Object.entries(local || {})) if (!(id in out) || known(x) >= known(out[id])) out[id] = x;
    return out;
  }

  let enabled = false;
  let last = '';
  const snapshot = () => JSON.stringify(Object.fromEntries(KEYS.map((k) => [k, read(k) || {}])));
  try {
    const xhr = new XMLHttpRequest();
    xhr.open('GET', URL, false);
    xhr.send();
    if (xhr.status === 200) {
      enabled = true;
      const saved = JSON.parse(xhr.responseText || '{}') || {};
      for (const k of KEYS) {
        const s = saved[k];
        if (!s || typeof s !== 'object') continue;
        const m = merge(read(k), s);
        if (Object.keys(m).length) write(k, m);
      }
      last = JSON.stringify(Object.fromEntries(KEYS.map((k) => [k, saved[k] || {}])));
    }
  } catch (e) {}

  // Write back when a ledger changed: checked every minute and when the page hides.
  // The server copy is merged again before writing, so two open tabs (or this
  // browser and an old copy) never erase each other's entries.
  async function save() {
    if (!enabled) return;
    const now = snapshot();
    if (now === last) return;
    try {
      const saved = await fetch(URL, { cache: 'no-store' }).then((r) => (r.ok ? r.json() : {}));
      const body = Object.fromEntries(KEYS.map((k) => [k, merge(read(k), saved[k])]));
      const r = await fetch(URL, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
      if (r.ok) last = now;
    } catch (e) {}
  }
  if (enabled) {
    setInterval(save, 60e3);
    document.addEventListener('visibilitychange', () => document.hidden && save());
  }
  SB.ledger = { save, enabled: () => enabled, KEYS };
})();
