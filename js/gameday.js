// Game cards on Standings (since Dec 1): the NFL's Week list, for the other
// sports. NBA and NHL: today's games; the Premier League: the next 7 days of
// matches (or a note when there are none). Each team's chance of making the
// playoffs (a Champions League place) going into the game, and what a win, a
// loss (or a draw) would make it, from the sport's own projection: its stakes,
// every run playing that day's games each way (js/projections.js stakes, the same
// numbers as the watch index's and Focus mode's). Once a game is over, the change it
// made (pWPA), when this page saw the game's stakes before it ended (kept in
// memory). Swing: the most either team's chance turns on the game. In early
// December the NBA's and NHL's swings are a point or two; they grow as the races do.
(function () {
  const SB = (window.SB = window.SB || {});
  const esc = (s) => SB.ui.esc(String(s ?? ''));
  const SOCCER = 'https://site.api.espn.com/apis/site/v2/sports/soccer';

  const SPORTS = {
    nba: { X: () => SB.standings?.projected?.(), po: 'Playoffs', poLong: 'making the playoffs (through the play-in)', ti: 'title', days: 1 },
    nhl: { X: () => SB.nhlStandings?.projected?.(), po: 'Playoffs', poLong: 'making the playoffs', ti: 'Stanley Cup', days: 1 },
    // Soccer has two races: each club's card shows the one its result moves more (top 4 or relegation).
    'eng.1': { X: () => SB.eplProj?.projected?.(), po: 'Top 4', poLong: 'a Champions League place', ti: 'title', days: 7, soccer: true, name: 'Premier League', alt: { l: 'rel', tag: 'down', race: 'relegation', bad: true } },
    // The Champions League (since Dec 9): its matchday feed (js/standings-ucl.js) uses these cards; its
    // projection plays the whole matchday each way, so any day's match has stakes. Two races: top 24 and top 8.
    'uefa.champions': { X: () => SB.uclProj?.projected?.(), po: 'Top 24', poLong: 'a top-24 place (on to the knockouts)', ti: 'trophy', soccer: true, name: 'Champions League', anyDay: true, alt: { l: 'top8', tag: 'top 8', race: 'a top-8 place (straight to the round of 16)' } },
  };

  // ---------- the games ----------
  const cache = new Map(); // sport -> { at, day, games, loading, error }
  const FRESH_MS = 60e3;
  const getJSON = (url) => fetch(url).then((r) => (r.ok ? r.json() : Promise.reject(new Error(`${r.status} ${url}`))));
  function parse(e) {
    const c = e.competitions?.[0] || {};
    const side = (h) => {
      const x = c.competitors?.find((y) => y.homeAway === h) || {};
      return { id: String(x.team?.id ?? ''), abbr: x.team?.abbreviation || '', logo: x.team?.logo || x.team?.logos?.[0]?.href || '', score: Number(x.score) || 0 };
    };
    const st = e.status?.type || {};
    return { id: String(e.id), t: Date.parse(e.date), day: SB.days.dayOf(Date.parse(e.date)), state: st.state, detail: st.shortDetail || '', home: side('home'), away: side('away') };
  }
  function load(sport) {
    const cfg = SPORTS[sport];
    const today = SB.days.today();
    const c = cache.get(sport) || {};
    if (c.loading || (c.day === today && Date.now() - c.at < FRESH_MS)) return;
    c.loading = true;
    cache.set(sport, c);
    const last = SB.days.shiftDay(today, cfg.days - 1);
    // Soccer's feed takes one date at a time (a range is a 400): the week's 7 days.
    const days = Array.from({ length: cfg.days }, (_, i) => SB.days.shiftDay(today, i));
    const p = cfg.soccer
      ? Promise.all(days.map((d) => getJSON(`${SOCCER}/${sport}/scoreboard?dates=${d}`).catch(() => ({ events: [] })))).then((js) => ({ events: [...new Map(js.flatMap((j) => j.events || []).map((e) => [e.id, e])).values()] }))
      : SB.api.scoreboard(today, sport);
    p.then((j) => Object.assign(c, { games: (j?.events || []).map(parse).filter((g) => g.day >= today && g.day <= last), error: null }))
      .catch(() => Object.assign(c, { error: 'Couldn’t load the games.' }))
      .finally(() => {
        Object.assign(c, { at: Date.now(), day: today, loading: false });
        SB.standings?.redraw?.();
      });
  }

  // ---------- the stakes ----------
  // Today's from the projection itself; another day's (the Premier League's week)
  // from the same projection run as of that day (memoized per projection).
  const dayRuns = new Map(); // `${sport}|${day}` -> { X, out }
  function stakesFor(sport, g, X) {
    if (!X) return null; // the projection is still loading
    if (g.day === SB.days.today() || SPORTS[sport].anyDay) return X.stakes?.[g.id] || null;
    if (sport !== 'eng.1' || !SB.eplProj?.simulate) return null;
    const key = `${sport}|${g.day}`;
    let m = dayRuns.get(key);
    if (!m || m.X !== X) {
      const table = SB.soccer?.tableRows(sport);
      if (!table?.rows?.length) return null;
      try {
        m = { X, out: SB.eplProj.simulate(table, undefined, { day: g.day }) };
      } catch (e) {
        return null;
      }
      dayRuns.set(key, m);
    }
    return m.out.stakes?.[g.id] || null;
  }
  // The stakes as this page last saw them before the game ended, for its pWPA after.
  const seen = new Map(); // id -> S

  // ---------- formatting ----------
  const pct = (x) => (!Number.isFinite(x) ? '–' : x > 0.995 && x < 1 ? '>99%' : x > 0 && x < 0.005 ? '<1%' : `${Math.round(x * 100)}%`);
  const pts = (x) => {
    const v = x * 100;
    const r = Math.abs(v) < 10 ? Math.round(v * 10) / 10 : Math.round(v);
    return `${r > 0 ? '+' : r < 0 ? '−' : '±'}${Math.abs(r)}%`;
  };
  // The cards' compact change: whole points from 1, a decimal under it, no % sign.
  const ptsC = (x) => {
    const v = x * 100;
    const r = Math.abs(v) < 1 ? Math.round(v * 10) / 10 : Math.round(v);
    return `${r > 0 ? '+' : r < 0 ? '−' : '±'}${Math.abs(r)}`;
  };

  function card(sport, g, X, date = null) {
    const cfg = SPORTS[sport];
    let S = g.state !== 'post' ? stakesFor(sport, g, X) : null;
    if (S) seen.set(g.id, S);
    else S = seen.get(g.id) || null;
    const done = g.state === 'post';
    const live = g.state === 'in';
    const outs = S?.outs || (cfg.soccer ? ['h', 'd', 'a'] : ['h', 'a']);
    const result = done ? (g.home.score > g.away.score ? 'h' : g.home.score < g.away.score ? 'a' : 'd') : null;
    // A team's race: playoffs (top 4), or a second race (the Premier League's relegation, the
    // Champions League's top 8) when its result moves that more.
    const alt = cfg.alt;
    const spread = (l, k) => (S && S.cond[outs[0]][l] ? Math.max(...outs.map((o) => S.cond[o][l][k])) - Math.min(...outs.map((o) => S.cond[o][l][k])) : 0);
    const levelOf = (k) => (alt && S?.cond.h[alt.l] && spread(alt.l, k) > spread('po', k) ? alt.l : 'po');
    const side = (k) => {
      const t = k === 0 ? g.home : g.away;
      const [win, lose] = k === 0 ? ['h', 'a'] : ['a', 'h'];
      const l = levelOf(k);
      const isAlt = alt && l === alt.l;
      const good = (d) => (isAlt && alt.bad ? -d : d); // fewer relegation chances is the good direction
      const race = isAlt ? alt.race : cfg.poLong;
      let pre = null;
      let body = '';
      if (S) {
        pre = outs.reduce((s2, o) => s2 + (S.prior[o] || 0) * S.cond[o][l][k], 0);
        const ti = outs.reduce((s2, o) => s2 + (S.prior[o] || 0) * S.cond[o].ti[k], 0);
        if (done) {
          const d = S.cond[result][l][k] - pre;
          body = `<span class="nw-d ${good(d) > 0.0005 ? 'pos' : good(d) < -0.0005 ? 'neg' : ''}" title="${esc(`${t.abbr}: ${race} ${pct(pre)} going in, ${pct(S.cond[result][l][k])} after this game (${cfg.ti}: ${pct(ti)} to ${pct(S.cond[result].ti[k])})`)}"><b>${pts(d)}</b></span>`;
        } else {
          const parts = [`W${ptsC(S.cond[win][l][k] - pre)}`, ...(outs.includes('d') ? [`D${ptsC(S.cond.d[l][k] - pre)}`] : []), `L${ptsC(S.cond[lose][l][k] - pre)}`];
          const full = [`win ${pts(S.cond[win][l][k] - pre)}`, ...(outs.includes('d') ? [`draw ${pts(S.cond.d[l][k] - pre)}`] : []), `lose ${pts(S.cond[lose][l][k] - pre)}`];
          body = `<span class="nw-d" title="${esc(`${t.abbr}'s chance of ${race}: ${full.join(', ')} (${cfg.ti}: ${pct(ti)} now)`)}">${parts.join(' ')}</span>`;
        }
      } else {
        const team = X?.teams?.[t.id];
        const now = team?.playoffs ?? team?.top ?? team?.top24;
        if (now != null) pre = now;
        body = `<span class="nw-d">${done ? '' : '…'}</span>`;
      }
      const score = done || live ? `<em class="nw-score">${t.score}</em>` : '';
      const won = done && ((k === 0 && result === 'h') || (k === 1 && result === 'a'));
      const lost = done && result !== 'd' && !won;
      const tag = cfg.soccer ? ` <small>${esc(isAlt ? alt.tag : cfg.po.toLowerCase())}</small>` : '';
      return `<div class="nw-team${won ? ' won' : ''}${lost ? ' lost' : ''}">
          ${t.logo ? `<img src="${esc(t.logo)}" alt="" loading="lazy">` : '<span></span>'}<b>${esc(t.abbr)}</b>${score}
          <span class="nw-pre" title="Chance of ${esc(race)} going into the game">${pre == null ? '' : pct(pre)}${tag}</span>${body}
        </div>`;
    };
    const when = done ? esc(g.detail || 'Final') : live ? `<span class="nw-live">${esc(g.detail)}</span>` : esc(new Date(g.t).toLocaleString([], { hour: 'numeric', minute: '2-digit' }));
    let big = 0;
    if (S) for (const k of [0, 1]) big = Math.max(big, spread(levelOf(k), k));
    const swing = S ? `<small title="The most either team's chance of ${esc(cfg.poLong)}${alt ? ` (or ${esc(alt.race)})` : ''} turns on this game">swing ${big < 0.1 ? (Math.round(big * 1000) / 10).toFixed(1) : Math.round(big * 100)}</small>` : '';
    // A week (the Premier League): the first match of each day carries the date;
    // the rest keep the line empty, so a row of four stays even.
    const dateLine = date === false ? '' : `<p class="gd-date${date ? '' : ' blank'}">${date ? esc(date) : '&nbsp;'}</p>`;
    return `<section class="nw-game" style="--p:${Math.min(1, big * 2).toFixed(3)}">${dateLine}<h4>${when}${swing}</h4>${side(1)}${side(0)}</section>`;
  }

  // The block for Standings: sport 'nba' | 'nhl' | 'eng.1'.
  function html(sport) {
    const cfg = SPORTS[sport];
    if (!cfg) return '';
    load(sport);
    const c = cache.get(sport) || {};
    const X = cfg.X();
    const title = cfg.days > 1 ? 'This week' : 'Today';
    const sub = `each team's chance of ${cfg.poLong}${cfg.alt ? ` (or of ${cfg.alt.race}, whichever its result moves more)` : ''} going in, and what a result would do to it`;
    const head = `<h3 class="ptable-sub st-sub">${title} <small>${esc(sub)}</small></h3>`;
    if (c.error) return `${head}<p class="st-note">${esc(c.error)}</p>`;
    if (!c.games) return `${head}<p class="st-note">Loading the games…</p>`;
    if (!c.games.length) return `${head}<p class="st-note">${cfg.soccer ? `No ${esc(cfg.name)} matches in the next 7 days.` : 'No games today.'}</p>`;
    const list = c.games.slice().sort((a, b) => a.t - b.t || a.id - b.id);
    const byDay = cfg.days > 1;
    // One grid, four across (since Dec 1): a day with one match doesn't take a row.
    const dayLabel = (d) => SB.days.parseDay(d).toLocaleDateString([], { weekday: 'short', month: 'short', day: 'numeric' });
    const body = `<div class="nfl-week gd-week">${list.map((g, i) => card(sport, g, X, byDay ? (i === 0 || list[i - 1].day !== g.day ? dayLabel(g.day) : null) : false)).join('')}</div>`;
    return `${head}${X ? '' : '<p class="st-note">Running the projection…</p>'}${body}
      <p class="st-note">The percentage is the team's chance of ${esc(cfg.poLong)} going into the game, from the projection below (every run plays ${byDay ? 'that day’s' : 'today’s'} games each way); before the game, what a win${cfg.soccer ? ', a draw' : ''} or a loss would change it by; after it, the change it made (its pWPA), if this page saw the game before it ended. Hover for the ${esc(cfg.ti)} odds. Swing: the most either team's chance turns on the game${cfg.soccer ? '' : ' (a point or two this early in the season)'}.</p>`;
  }

  // card and parse for the Champions League's matchday feed (js/standings-ucl.js).
  SB.gameday = { html, card, parse };
})();
