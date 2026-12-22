// The ledger (since Nov 30): the picks (BONES, MOUSSA, SPENCER, NFL), best bets,
// injury reports and stakes live in this browser's localStorage, and a browser that
// loses its site data loses them (the browser pane did, Nov 29). Two shared copies:
//
// - The shared ledger (since Dec 6): a scheduled GitHub Action (tools/logger,
//   .github/workflows/ledger.yml) opens the board in a headless browser through the
//   afternoon and evening and commits what it logged to the repo's `ledger` branch,
//   so a day's picks are logged with every PC off. Every page (GitHub Pages, or
//   localhost) reads that file at load and every 20 minutes, merged entry by entry.
//   Read-only here: only the Action writes it.
// - The local server (server.py / server.rb) keeps data/ledger.json: read once at
//   page load, before the stores read localStorage (a synchronous request, a few KB
//   on localhost), and written back whenever a ledger changes. On a host without the
//   endpoint (GitHub Pages) it does nothing.
//
// Merging never drops an entry. An entry in both copies keeps the fresher reading
// (at, or injAt for an NBA pick: the last read before the lock wins, so a stale
// morning pick in one browser no longer outlives the logger's read at tip-off),
// carrying over a result the older copy already settled for the same call. With no
// timestamps to compare, the copy that knows more (settled, closing price, fields).
(function () {
  const SB = (window.SB = window.SB || {});
  const KEYS = ['sb.bestBets', 'sb.moussaPicks', 'sb.moussa2Picks', 'sb.moussa3Picks', 'sb.bonesPicks', 'sb.nflPicks', 'sb.injuryLog', 'sb.stakesLog'];
  const URL = 'ledger';
  const LOGGER = /[?&]logger\b/.test(location.search); // the headless logger (tools/logger)
  // The shared ledger's file. On GitHub Pages, the repo the page is served from; else
  // this one. localStorage 'sb.ledgerRepo' = 'owner/repo' points it elsewhere, 'off' stops it.
  const DEFAULT_REPO = 'bskrill4/Scoreboard';
  const REMOTE = (() => {
    if (LOGGER) return null; // the logger's server hands it the same file at /ledger
    let repo = null;
    try {
      repo = localStorage.getItem('sb.ledgerRepo');
    } catch (e) {}
    if (repo === 'off') return null;
    const pages = /^([\w-]+)\.github\.io$/i.exec(location.hostname);
    const path = location.pathname.split('/')[1];
    if (!repo) repo = pages && path ? `${pages[1]}/${path}` : DEFAULT_REPO;
    return /^[\w.-]+\/[\w.-]+$/.test(repo) ? `https://raw.githubusercontent.com/${repo}/ledger/ledger.json` : null;
  })();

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
  // Stores that keep their entries in memory register here (js/bones.js, js/bonezone.js,
  // js/stakes.js), so a shared copy arriving after load reaches them: { [key]: { get, set } }.
  const hooks = () => (SB.ledgerHooks = SB.ledgerHooks || {});

  const isObj = (x) => !!x && typeof x === 'object';
  const settled = (x) => x.won != null || x.push === true; // push: a tied game's bet
  // The copy that knows more: settled beats open, then a closing price, then more fields.
  const known = (x) => (isObj(x) ? (settled(x) ? 100 : 0) + (x.close != null ? 10 : 0) + Object.keys(x).length : 0);
  // When the entry was last read before its lock.
  // A pick read at or after its scheduled start (a board still showing the game "pre",
  // or one waking up the next morning) ranks below any reading from before: it can't
  // replace the locked pick (since Dec 9; at the start itself since Dec 11).
  const fresh = (x) => {
    if (!isObj(x)) return 0;
    const r = Number(x.at || x.injAt) || 0;
    return !x.at && x.injAt && x.t && r >= x.t ? -1 : r;
  };
  const sameCall = (a, b) => a.side === b.side && (a.id == null || b.id == null || String(a.id) === String(b.id));
  const SETTLED = ['won', 'push', 'close', 'final'];
  function entry(local, saved) {
    if (!isObj(saved)) return local;
    if (!isObj(local)) return saved;
    const [fl, fs] = [fresh(local), fresh(saved)];
    if (fl !== fs) {
      const [newer, older] = fl > fs ? [local, saved] : [saved, local];
      if (settled(older) && !settled(newer) && !newer.none && sameCall(newer, older)) {
        const out = { ...newer };
        for (const f of SETTLED) if (older[f] != null && out[f] == null) out[f] = older[f];
        return out;
      }
      return newer;
    }
    return known(local) >= known(saved) ? local : saved;
  }
  function merge(local, saved) {
    const out = { ...(saved || {}) };
    for (const [id, x] of Object.entries(local || {})) out[id] = entry(x, out[id]);
    return out;
  }

  let enabled = false;
  let last = '';
  const current = (k) => (hooks()[k] ? hooks()[k].get() : read(k)) || {};
  const snapshot = () => JSON.stringify(Object.fromEntries(KEYS.map((k) => [k, current(k)])));
  try {
    const xhr = new XMLHttpRequest();
    xhr.open('GET', URL, false);
    xhr.send();
    if (xhr.status === 200 && /json/.test(xhr.getResponseHeader('Content-Type') || '')) {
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

  // Write back when a ledger changed: checked every minute (15 seconds for the
  // logger) and when the page hides. The server copy is merged again before writing,
  // so two open tabs (or this browser and an old copy) never erase each other's entries.
  async function save() {
    if (!enabled) return false;
    const now = snapshot();
    if (now === last) return true;
    try {
      const saved = await fetch(URL, { cache: 'no-store' }).then((r) => (r.ok ? r.json() : {}));
      const body = Object.fromEntries(KEYS.map((k) => [k, merge(current(k), saved[k])]));
      const r = await fetch(URL, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
      if (r.ok) last = now;
      return r.ok;
    } catch (e) {
      return false;
    }
  }
  if (enabled) {
    setInterval(save, LOGGER ? 15e3 : 60e3);
    document.addEventListener('visibilitychange', () => document.hidden && save());
  }

  // The shared ledger, merged into this browser's stores (and on to the local server).
  let remoteAt = 0;
  let remoteBusy = false;
  const remote = { at: 0, entries: 0, error: null };
  function adopt(shared) {
    let added = 0;
    for (const k of KEYS) {
      const s = shared?.[k];
      if (!isObj(s)) continue;
      const h = hooks()[k];
      const cur = (h ? h.get() : read(k)) || {};
      const m = merge(cur, s);
      remote.entries += Object.keys(s).length;
      if (JSON.stringify(m) === JSON.stringify(cur)) continue;
      added++;
      write(k, m);
      if (h) h.set(m);
    }
    return added;
  }
  async function pull() {
    if (!REMOTE || remoteBusy) return;
    remoteBusy = true;
    remoteAt = Date.now();
    try {
      // GitHub's edge caches the raw file for up to 5 minutes (max-age=300), query
      // string or not (checked Dec 6), so a new commit shows up within 5 minutes.
      const r = await fetch(REMOTE, { cache: 'no-store' });
      if (r.status === 404) return; // no ledger branch yet
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      remote.entries = 0;
      if (adopt(await r.json())) {
        save();
        SB.refresh?.();
      }
      remote.at = Date.now();
      remote.error = null;
    } catch (e) {
      remote.error = String(e.message || e);
    } finally {
      remoteBusy = false;
    }
  }
  if (REMOTE) {
    // After the stores have loaded (this file runs before them).
    setTimeout(pull, 0);
    setInterval(() => !document.hidden && pull(), 20 * 60e3);
    document.addEventListener('visibilitychange', () => !document.hidden && Date.now() - remoteAt > 10 * 60e3 && pull());
  }

  SB.ledger = { save, pull, merge, enabled: () => enabled, remote: () => ({ url: REMOTE, ...remote }), KEYS, LOGGER };
})();
