// Stakes (since Nov 29): what a game is worth beyond itself, at three levels,
// after baseball's championship WPA (cWPA):
//   WPA:  the change in the chance of winning the game (the win probability line);
//   pWPA: the change in the chance of making the playoffs (college football: the
//         College Football Playoff; the Premier League: a Champions League place;
//         the Champions League: the top 24, on to the knockouts);
//   cWPA: the change in the chance of winning the title (the Cup, the national
//         title, the league, the trophy).
// Each projection (js/standings.js for the NBA, js/standings-nfl.js, js/standings-nhl.js,
// js/standings-cfb.js, js/standings-epl.js, js/standings-ucl.js) plays every one
// of today's games each way in every run, everything else held the same
// (js/projections.js stakes), which gives each team's chance of each level if it
// wins, loses (or draws). Then:
//   chance now = Σ over outcomes of (the game's win probability for it × the chance given it)
//   a play's pWPA = its WPA × (chance if the team wins − chance if it loses)
// so the season's levels move with the game's own win probability, play by
// play. A tip-off with a 20-point swing in playoff odds is a big game; a
// November game's cWPA is usually a fraction of a point, and the rare big one
// is the point.
// Shown in Focus mode (the "What's riding on it" panel), as a chip on the
// cards of today's games that matter most, and on a soccer top match.
// No new fetching beyond loading the projections themselves; nothing saved.
(function () {
  const SB = (window.SB = window.SB || {});

  // Each league: its projection, its levels' names, and how to find a game in it.
  const LEAGUES = {
    nba: { ensure: () => SB.standings?.warm?.(), X: () => SB.standings?.projected?.(), po: 'Playoffs', ti: 'Title', poLong: 'making the playoffs (through the play-in)', tiLong: 'winning the title' },
    // The NFL's: from the week's start, so a game's stakes are what it does to the team's chance going into the week.
    // now: the projection from today's records (this week's games already played count), for the watch index.
    nfl: { ensure: () => SB.nflStandings?.ensure?.(), X: () => SB.nflStandings?.weekly?.(), now: () => SB.nflStandings?.projected?.(), po: 'Playoffs', ti: 'Super Bowl', poLong: 'making the playoffs', tiLong: 'winning the Super Bowl' },
    nhl: { ensure: () => SB.nhlStandings?.ensure?.(), X: () => SB.nhlStandings?.projected?.(), po: 'Playoffs', ti: 'Cup', poLong: 'making the playoffs', tiLong: 'winning the Stanley Cup' },
    ncaaf: { ensure: () => SB.cfbStandings?.ensure?.(), X: () => SB.cfbStandings?.projected?.(), po: 'Playoff', ti: 'Title', poLong: 'making the College Football Playoff (today’s rankings, moved by title games played after them; the champions’ automatic bids; a champion outside the Top 25 is placed by our rating, our guess at the committee’s order)', tiLong: 'winning the national title' },
    'eng.1': { ensure: () => SB.eplProj?.ensure?.(), X: () => SB.eplProj?.projected?.(), po: 'Top 4', ti: 'Title', poLong: 'a Champions League place', tiLong: 'winning the league' },
    'uefa.champions': { ensure: () => SB.uclProj?.ensure?.(), X: () => SB.uclProj?.projected?.(), po: 'Top 24', ti: 'Trophy', poLong: 'a top-24 finish (on to the knockouts)', tiLong: 'winning the Champions League' },
  };
  const keyOf = (g) => (g.soccer ? g.comp : g.league);
  const espnId = (g) => String(g.id).replace(/^s/, '');
  const warmed = new Map(); // league -> last time its projection was asked to load
  const WARM_MS = 60e3;

  // The stakes for a game: { L (the league's names), S (the projection's
  // stakes: cond, prior) } or null. Asks the projection to load (at most once a minute).
  // now: the league's up-to-date projection where it keeps one apart (the NFL's
  // Week list measures from the week's start; the index wants today's).
  function of(g, now = false) {
    const L = LEAGUES[keyOf(g)];
    if (!L) return null;
    const k = keyOf(g);
    if (Date.now() - (warmed.get(k) || 0) > WARM_MS) {
      warmed.set(k, Date.now());
      try {
        L.ensure();
      } catch (e) {}
    }
    const S = (now && L.now ? L.now() : L.X())?.stakes?.[espnId(g)];
    return S ? { L, S } : null;
  }
  // The watch index's stakes (js/watch.js): what the result is worth, both
  // teams added: the playoff swing in the regular season, the title swing in
  // the playoffs (a Super Bowl or a game 7 of the Finals: 100 points each way,
  // 200 in all). { level, value (0-2), L } or null.
  function weight(g) {
    const s = of(g, true);
    if (!s) return logged(g);
    const level = g.postseason ? 'ti' : 'po';
    const W = swing(s.S);
    const value = Math.abs(W.home[level]) + Math.abs(W.away[level]);
    if (!Number.isFinite(value)) return logged(g);
    log(g, level, value, s.S);
    return { level, value, L: s.L };
  }

  // The stakes log (since Dec 5, 'sb.stakesLog', backed up by js/ledger.js): each
  // game's stakes as last priced before it ended, so a replay (whose projection
  // only prices today's unplayed games) and the morning review see a title game
  // at its real weight. { id: { t, lg, level, value, w } }; kept 60 days. w (since
  // Dec 29, for the morning recap): each side's [abbr, its chance of the level if it
  // wins, if it loses, and if they draw where they can].
  const LOG_KEY = 'sb.stakesLog';
  const KEEP_DAYS = 60;
  // Read on first use, not at load: js/ledger.js (loaded after this file) merges the
  // server's copy into localStorage first.
  let stakesLog = null;
  const book = () => {
    if (!stakesLog)
      try {
        stakesLog = JSON.parse(localStorage.getItem(LOG_KEY) || '{}') || {};
      } catch (e) {
        stakesLog = {};
      }
    return stakesLog;
  };
  (SB.ledgerHooks = SB.ledgerHooks || {})[LOG_KEY] = { get: book, set: (v) => (stakesLog = v) };
  let logTimer = null;
  function log(g, level, value, S) {
    if (g.state === 'final' || /[?&]replay/.test(location.search)) return;
    const id = espnId(g);
    const v = +value.toFixed(4);
    const cur = book()[id];
    if (cur && cur.w && cur.value === v && cur.level === level) return;
    const c = (o, k) => +S.cond[o][level][k].toFixed(3);
    const side = (t, k, win, lose) => [t.abbr, c(win, k), c(lose, k), ...(S.cond.d ? [c('d', k)] : [])];
    const w = { home: side(g.home, 0, 'h', 'a'), away: side(g.away, 1, 'a', 'h') };
    stakesLog[id] = { t: g.start || Date.now(), lg: keyOf(g), level, value: v, w, at: Date.now() };
    clearTimeout(logTimer);
    logTimer = setTimeout(() => {
      const cutoff = Date.now() - KEEP_DAYS * 864e5;
      for (const [k, e] of Object.entries(stakesLog)) if (e.t < cutoff) delete stakesLog[k];
      try {
        localStorage.setItem(LOG_KEY, JSON.stringify(stakesLog));
      } catch (e) {}
    }, 1000);
  }
  function logged(g) {
    const e = book()[espnId(g)];
    return e && Number.isFinite(e.value) ? { level: e.level, value: e.value, L: LEAGUES[keyOf(g)], logged: true } : null;
  }

  // Each team's chance of each level given win chances w = { h, a, d }.
  function at(S, w) {
    const out = { home: {}, away: {} };
    for (const l of S.levels)
      for (const [side, k] of [['home', 0], ['away', 1]]) out[side][l] = S.outs.reduce((s, o) => s + (w[o] || 0) * S.cond[o][l][k], 0);
    return out;
  }
  // What a win is worth over a loss, each team and level.
  function swing(S) {
    const out = { home: {}, away: {} };
    for (const l of S.levels) {
      out.home[l] = S.cond.h[l][0] - S.cond.a[l][0];
      out.away[l] = S.cond.a[l][1] - S.cond.h[l][1];
    }
    return out;
  }
  const two = (wp) => ({ h: wp, a: 1 - wp, d: 0 });

  // ---------- formatting ----------
  const esc = (s) => SB.ui.esc(String(s ?? ''));
  // Percent, with a decimal under 10 (cWPA lives in tenths).
  const pc = (x) => {
    if (!Number.isFinite(x)) return '–';
    const v = x * 100;
    if (x > 0.995 && x < 1) return '>99%';
    if (x > 0 && x < 0.001) return '<0.1%';
    return `${Math.abs(v) < 10 ? v.toFixed(1).replace(/\.0$/, '') : Math.round(v)}%`;
  };
  // A change in points of percent: two decimals under 1 (where cWPA usually is), one under 10.
  const pts = (x) => {
    if (!Number.isFinite(x)) return '–';
    const v = x * 100;
    const a = Math.abs(v);
    const r = a < 1 ? Math.round(v * 100) / 100 : a < 10 ? Math.round(v * 10) / 10 : Math.round(v);
    return `${r > 0 ? '+' : r < 0 ? '−' : '±'}${Math.abs(r)}%`;
  };

  // The day's games with a lot on them (the morning recap, js/recap.js), biggest
  // first: 25+ points of playoff odds between the two teams (about one a day, none on
  // half the days, Dec 6-28), or 10+ of title odds in the postseason.
  const BIG = { po: 0.25, ti: 0.1 };
  const bigOn = (day) =>
    Object.entries(book())
      .filter(([, e]) => LEAGUES[e.lg] && e.value >= BIG[e.level] && SB.days.dayOf(e.t) === day)
      .map(([id, e]) => ({ id, ...e, L: LEAGUES[e.lg] }))
      .sort((a, b) => b.value / BIG[b.level] - a.value / BIG[a.level]);

  // ---------- the card chip ----------
  // Today's games where a result moves a team's title odds 3+ points, or its
  // playoff odds 15+ (the bigger, relative to those bars, is the chip).
  const CHIP = { ti: 0.03, po: 0.15 };
  function chip(g) {
    if (g.state === 'final' || g.state === 'post') return null;
    const s = of(g, true);
    if (!s) return null;
    const W = swing(s.S);
    const big = (l) => Math.max(Math.abs(W.home[l]), Math.abs(W.away[l]));
    const [l, v] = [['ti', big('ti')], ['po', big('po')]].sort((a, b) => b[1] / CHIP[b[0]] - a[1] / CHIP[a[0]])[0];
    if (!(v >= CHIP[l])) return null;
    const who = Math.abs(W.home[l]) >= Math.abs(W.away[l]) ? g.home : g.away;
    const text = `${l === 'po' && s.L.po === 'Playoffs' ? 'Playoff' : s.L[l]} odds ±${Math.round(v * 100)}`;
    return { text, tone: 'info', title: `${who.abbr}: a win over a loss is worth ${Math.round(v * 100)} points of its chance of ${s.L[l === 'ti' ? 'tiLong' : 'poLong']}` };
  }

  // ---------- Focus mode: What's riding on it ----------
  // ctx: focus.js's { g, plays }.
  function panel({ g, plays }) {
    const s = of(g);
    const L = LEAGUES[keyOf(g)];
    if (!L) return `<p class="fw-empty">No season projection for this league yet</p>`;
    if (!s) return `<p class="fw-empty">${g.state === 'final' ? 'The projection counts this game as played' : 'Loading the season projection…'}</p>`;
    const { S } = s;
    const W = swing(S);
    // Before the game: the line's first point; with no line yet, the projection's own chances.
    const first = plays.find((p) => Number.isFinite(p.wp) && Number.isFinite(p.delta));
    const preWP = first ? first.wp - first.delta : null;
    const pre = preWP != null ? at(S, two(preWP)) : at(S, S.prior);
    const now = g.state === 'final' ? at(S, two(g.home.score > g.away.score ? 1 : 0)) : g.wp != null && g.state === 'live' ? at(S, two(g.wp)) : pre;
    const started = g.state !== 'pre' && preWP != null;
    // One table: a row a team, a column a level; each cell the chance now (and
    // the change since the start), then if it wins or loses.
    const cell = (side, l) => {
      const t = g[side];
      const k = side === 'home' ? 0 : 1;
      const win = S.cond[side === 'home' ? 'h' : 'a'][l][k];
      const lose = S.cond[side === 'home' ? 'a' : 'h'][l][k];
      const moved = now[side][l] - pre[side][l];
      return `<td><b>${pc(now[side][l])}</b>${started ? `<small class="${moved > 0.0005 ? 'pos' : moved < -0.0005 ? 'neg' : ''}" title="Since the start of the game">${pts(moved)}</small>` : ''}<i title="If ${esc(t.short || t.abbr)} wins, and if it loses">W ${pc(win)} · L ${pc(lose)}</i></td>`;
    };
    // Once both teams are in the playoffs, only the title is at stake.
    const inIt = S.outs.every((o) => S.cond[o].po.every((x) => x === 1));
    const row = (side) => `<tr style="--tc:${g[side].css}"><th scope="row">${esc(g[side].abbr)}</th>${inIt ? '' : cell(side, 'po')}${cell(side, 'ti')}</tr>`;
    const note = `Now, from the game's win probability (the change since the start beside it); W and L: if the team wins or loses (the season played out ${SB.proj.RUNS.toLocaleString()} times each way). A play's pWPA and cWPA are its WPA times what a win is worth.`;
    const table = `<table class="sk-table" title="${esc(note)}"><thead><tr><th></th>${inIt ? '' : `<th title="${esc(L.poLong)}">${esc(L.po)}</th>`}<th title="${esc(L.tiLong)}">${esc(L.ti)}</th></tr></thead><tbody>${row('away')}${row('home')}</tbody></table>`;
    // The two plays that moved the most, at all three levels, for the team they helped.
    const big = plays
      .filter((p) => Number.isFinite(p.delta) && Math.abs(p.delta) >= 0.02)
      .sort((a, b) => Math.abs(b.delta) - Math.abs(a.delta))
      .slice(0, 2);
    const playLine = (p) => {
      const side = p.delta > 0 ? 'home' : 'away';
      const d = Math.abs(p.delta);
      const t = g[side];
      const when = `${SB.league.engine(g.league).periodLabel(p.period)} ${p.clock || ''}`.trim();
      const text = String(p.text || '');
      return `<li style="--tc:${t.css}"><span class="sk-play" title="${esc(text)}"><span class="pb-when">${esc(when)}</span> <b>${esc(t.abbr)}</b> ${esc(text)}</span>
        <span class="sk-three"><i title="WPA: the change in ${esc(t.abbr)}'s chance of winning the game">WPA ${pts(d)}</i>${inIt ? '' : `<i title="pWPA: the change in its chance of ${esc(L.poLong)}">pWPA ${pts(d * W[side].po)}</i>`}<i title="cWPA: the change in its chance of ${esc(L.tiLong)}">cWPA ${pts(d * W[side].ti)}</i></span></li>`;
    };
    return `${table}${big.length ? `<ol class="sk-plays">${big.map(playLine).join('')}</ol>` : ''}`;
  }

  // ---------- a soccer top match ----------
  function soccerLine(g) {
    if (g.state === 'post' || g.state === 'final') return '';
    const s = of(g);
    if (!s) return '';
    const { S, L } = s;
    const w = g.wp3 && g.state === 'live' ? { h: g.wp3.home, d: g.wp3.draw, a: g.wp3.away } : S.prior;
    const now = at(S, w);
    const team = (side, k) => {
      const t = g[side];
      const c = (o, l) => S.cond[o][l][k];
      const [win, lose] = side === 'home' ? ['h', 'a'] : ['a', 'h'];
      return `<span title="${esc(`${t.short}: ${L.poLong} ${pc(now[side].po)} now (win ${pc(c(win, 'po'))}, draw ${pc(c('d', 'po'))}, lose ${pc(c(lose, 'po'))}); ${L.tiLong} ${pc(now[side].ti)} (win ${pc(c(win, 'ti'))}, draw ${pc(c('d', 'ti'))}, lose ${pc(c(lose, 'ti'))})`)}"><b>${esc(t.abbr)}</b> ${esc(L.po)} ${pc(now[side].po)} · ${esc(L.ti)} ${pc(now[side].ti)}</span>`;
    };
    return `<div class="sk-soccer"><em>At stake</em>${team('home', 0)}${team('away', 1)}</div>`;
  }

  SB.stakes = { of, at, swing, weight, chip, panel, soccerLine, LEAGUES, log: book, bigOn, pc };
})();
