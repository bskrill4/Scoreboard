// Standings › Premier League projection (since Nov 28): the rest of the season
// played out 1,000 times, for each club's projected points and its chances of
// the title, the Champions League places and relegation. Columns added to
// soccer's own table (js/soccer.js tableHTML's `extra`).
//
// The model: independent Poisson goals (js/projections.js goalRatings). Each
// club's attack and defense are its goals for and against a game, pulled
// toward the league average by 8 matches; home sides get HOME_EDGE more goals and
// away sides that much fewer. A match being played now keeps its score and
// plays out the minutes left. The table's tiebreakers are points, goal
// difference, goals scored, then a coin flip.
// The places: as many Champions League places as the table's zones mark (4 if
// none), and the bottom 3 go down. The fixtures are ESPN's monthly scoreboards
// through May, loaded once a day; the draws are seeded by the day, so a reload
// shows the same projection until a result changes the table.
// Kept in memory only.
(function () {
  const SB = (window.SB = window.SB || {});

  const LEAGUE = 'eng.1';
  const SITE = 'https://site.api.espn.com/apis/site/v2/sports/soccer';
  const HOME = 1.1; // about 1.21x as many goals at home as away (Premier League, recent seasons)
  // Matches' worth of league average in each club's goal rates: goals for (or
  // against) a match spread about 0.4 between clubs against about 1.2 of
  // match-to-match noise, which weigh the same at about 8 matches (1.2² / 0.4²).
  const SHRINK = 8;
  const MATCH_MIN = 95; // a match with stoppage time
  const getJSON = (url) => SB.api.getJSON(url); // gives up after 15 seconds

  const sched = { day: null, at: 0, retryAt: 0, games: null, loading: false, error: null };
  let memo = { key: null, out: null };

  // Every league match not finished yet: { home, away, live: { h, a, left } }.
  async function loadSchedule() {
    const today = SB.days.today();
    // Fixtures: once a day; matches today get their live scores every 2 minutes.
    if (sched.loading || Date.now() < sched.retryAt || (sched.day === today && Date.now() - sched.at < 120e3)) return;
    sched.loading = true;
    try {
      const months = SB.proj.monthsTo(4);
      const boards = await Promise.all(months.map((m) => getJSON(`${SITE}/${LEAGUE}/scoreboard?dates=${m}&limit=500`)));
      const games = [];
      const seen = new Set();
      for (const b of boards)
        for (const e of b.events || []) {
          if (seen.has(e.id)) continue;
          seen.add(e.id);
          const st = e.status?.type || {};
          if (st.state === 'post' && st.completed !== false) continue;
          const c = e.competitions?.[0]?.competitors || [];
          const home = c.find((x) => x.homeAway === 'home');
          const away = c.find((x) => x.homeAway === 'away');
          if (!home || !away) continue;
          const g = { id: e.id, day: SB.days.dayOf(Date.parse(e.date)), home: String(home.team.id), away: String(away.team.id) };
          if (st.state === 'in') {
            const played = Math.min(MATCH_MIN, Math.round((e.status.clock || 0) / 60));
            g.live = { h: Number(home.score) || 0, a: Number(away.score) || 0, left: Math.max(0, (MATCH_MIN - played) / MATCH_MIN) };
          }
          games.push(g);
        }
      Object.assign(sched, { day: today, at: Date.now(), games, error: null });
    } catch (e) {
      sched.error = 'Couldn’t load the rest of the fixtures.';
      sched.retryAt = Date.now() + 30e3; // the redraw below asks again at once
    }
    sched.loading = false;
    SB.standings?.redraw?.();
  }

  // table: { rows } (soccer's table rows); games: the matches left ({ id, day,
  // home, away, live? }). opts (for the backtests, js/projtest.js): day (the
  // date it's run as of), shrink, homeEdge, ratings(rows, opts) -> goalRatings-like.
  function simulate(table, games = sched.games, opts = {}) {
    const P = SB.proj;
    const rows = table.rows;
    const n = rows.length;
    const idx = new Map(rows.map((r, i) => [r.id, i]));
    const HOME_EDGE = opts.homeEdge ?? HOME;
    const R = opts.ratings ? opts.ratings(rows, opts) : P.goalRatings(rows.map((r) => ({ id: r.id, gp: r.p, gf: r.gf, ga: r.ga })), { shrink: opts.shrink ?? SHRINK });
    const ucl = opts.places ?? (rows.filter((r) => /champions league/i.test(r.zone?.text || '')).length || 4);
    const down = rows.filter((r) => /relegat/i.test(r.zone?.text || '')).length || 3;
    const left = [];
    for (const g of games) {
      if (!idx.has(g.home) || !idx.has(g.away)) continue;
      const [lh, la] = P.expGoals(R, g.home, g.away, HOME_EDGE);
      const f = g.live ? g.live.left : 1;
      left.push([idx.get(g.home), idx.get(g.away), lh * f, la * f, g.live?.h || 0, g.live?.a || 0, g.id]);
    }
    const today = opts.day ?? SB.days.today();
    const slate = [];
    games.forEach((g) => {
      if (g.day === today && idx.has(g.home) && idx.has(g.away)) slate.push({ id: g.id, h: idx.get(g.home), a: idx.get(g.away), k: left.findIndex((x) => x[6] === g.id) });
    });
    // rel (since Dec 1): relegation as a third level, for Standings' match cards (js/gameday.js).
    const st = SB.proj.stakes(slate, ['h', 'd', 'a'], ['po', 'ti', 'rel']);
    const goals = left.map(() => [0, 0]);
    const tb = new Float64Array(n);
    const res = { po: new Uint8Array(n), ti: new Uint8Array(n), rel: new Uint8Array(n) };
    const rand = P.rng(P.hash(`${opts.day ?? sched.day}|${LEAGUE}`));
    const pts = rows.map(() => new Uint8Array(P.RUNS));
    const first = new Float64Array(n);
    const top = new Float64Array(n);
    const rel = new Float64Array(n);
    const posSum = new Float64Array(n);
    const p = new Float64Array(n);
    const gd = new Float64Array(n);
    const gf = new Float64Array(n);
    // A result into the table (s = 1) or back out of it (s = -1).
    const book = (h, a, x, y, s) => {
      gd[h] += s * (x - y);
      gd[a] += s * (y - x);
      gf[h] += s * x;
      gf[a] += s * y;
      if (x > y) p[h] += 3 * s;
      else if (y > x) p[a] += 3 * s;
      else (p[h] += s), (p[a] += s);
    };
    const order = () => rows.map((_, i) => i).sort((i, j) => p[j] - p[i] || gd[j] - gd[i] || gf[j] - gf[i] || tb[j] - tb[i]);
    const finish = () => {
      res.po.fill(0);
      res.ti.fill(0);
      res.rel.fill(0);
      order().forEach((i, k) => {
        if (k < ucl) res.po[i] = 1;
        if (k === 0) res.ti[i] = 1;
        if (k >= n - down) res.rel[i] = 1;
      });
      return res;
    };
    // Today's matches the other ways: the fewest goals that turn the drawn
    // score into each result (2-1 becomes 2-2 or 2-3), so goal difference moves
    // as little as it can.
    const turn = (x, y, o) => (o === 'h' ? [Math.max(x, y + 1), y] : o === 'a' ? [x, Math.max(y, x + 1)] : [Math.max(x, y), Math.max(x, y)]);
    for (let r = 0; r < P.RUNS; r++) {
      for (let i = 0; i < n; i++) (p[i] = rows[i].pts), (gd[i] = rows[i].gd), (gf[i] = rows[i].gf), (tb[i] = rand());
      left.forEach(([h, a, lh, la, sh, sa], k) => {
        const x = sh + P.poisson(rand, lh);
        const y = sa + P.poisson(rand, la);
        goals[k] = [x, y];
        book(h, a, x, y, 1);
      });
      order().forEach((i, k) => {
        pts[i][r] = p[i];
        posSum[i] += k + 1;
        if (k === 0) first[i]++;
        if (k < ucl) top[i]++;
        if (k >= n - down) rel[i]++;
      });
      slate.forEach((g, j) => {
        const [x, y] = goals[g.k];
        const drawn = x > y ? 'h' : y > x ? 'a' : 'd';
        st.add(j, drawn, finish(), true);
        for (const o of ['h', 'd', 'a']) {
          if (o === drawn) continue;
          const [x2, y2] = turn(x, y, o);
          book(g.h, g.a, x, y, -1);
          book(g.h, g.a, x2, y2, 1);
          st.add(j, o, finish());
          book(g.h, g.a, x2, y2, -1);
          book(g.h, g.a, x, y, 1);
        }
      });
    }
    const out = { ucl, down, games: left.length, teams: {}, stakes: st.result() };
    rows.forEach((row, i) => {
      const s = Array.from(pts[i]).sort((a, b) => a - b);
      const [lo, hi] = P.range(s);
      out.teams[row.id] = { pts: s.reduce((a, b) => a + b, 0) / P.RUNS, lo, hi, title: first[i] / P.RUNS, top: top[i] / P.RUNS, rel: rel[i] / P.RUNS, pos: posSum[i] / P.RUNS };
    });
    return out;
  }

  // The projection for the table as it is now (null until both are in).
  function projected() {
    const table = SB.soccer?.tableRows(LEAGUE);
    if (!table?.rows?.length || !sched.games) return null;
    const key = `${table.at}|${sched.at}`;
    if (memo.key !== key) memo = { key, out: simulate(table) };
    return memo.out;
  }

  // The extra columns for soccer's table.
  function extra() {
    loadSchedule();
    const X = projected();
    const P = SB.proj;
    const wait = sched.error ? '–' : '…';
    const by = (k) => (a, b) => (X?.teams[a.id]?.[k] ?? -1) - (X?.teams[b.id]?.[k] ?? -1);
    const ucl = X?.ucl || 4;
    return {
      cols: [
        ['xpts', 'Proj', `Projected points: the rest of the season played out ${P.RUNS.toLocaleString()} times (hover a number for the range)`],
        ['title', 'Title', 'Chance of finishing first'],
        ['top', `Top ${ucl}`, `Chance of a Champions League place (the top ${ucl})`],
        ['rel', 'Down', 'Chance of relegation (the bottom 3)'],
      ],
      sorts: { xpts: by('pts'), title: by('title'), top: by('top'), rel: by('rel') },
      cell(r) {
        const t = X?.teams[r.id];
        if (!t) return [`<td class="num st-proj">${wait}</td>`, `<td class="num">${wait}</td>`, `<td class="num">${wait}</td>`, `<td class="num">${wait}</td>`];
        const heat = (x, cls) => `<td class="num st-odds${cls === 'neg' ? ' st-down' : ''}${x >= 0.5 ? ` ${cls}` : ''}" style="--p:${x.toFixed(3)}">${P.pct(x)}</td>`;
        return [
          `<td class="num st-proj" title="${Math.round(t.pts)} points on average (${t.pts.toFixed(1)}); 8 in 10 seasons between ${t.lo} and ${t.hi}. Average finish: ${t.pos.toFixed(1)}.">${Math.round(t.pts)}</td>`,
          heat(t.title, 'pos'),
          heat(t.top, 'pos'),
          heat(t.rel, 'neg'),
        ];
      },
    };
  }

  function note() {
    const X = projected();
    return `<b>Proj</b>, <b>Title</b>, <b>Top ${X?.ucl || 4}</b> and <b>Down</b>: the rest of the season (${X ? `${X.games} matches` : 'every match left'}) played out ${SB.proj.RUNS.toLocaleString()} times. Each club scores and concedes at its goals for and against a game so far, pulled toward the league average by ${SHRINK} matches, with ${Math.round((HOME ** 2 - 1) * 100)}% more goals at home than away; a match being played now keeps its score and plays out the minutes left. Ties on points go to goal difference, then goals scored. It knows nothing about injuries, transfers or a new manager, and early in the season a hot start counts for a lot.`;
  }

  // Load without the page open, for the stakes (js/stakes.js).
  function ensure() {
    SB.soccer?.loadTable(LEAGUE);
    loadSchedule();
  }

  SB.eplProj = { extra, note, projected, ensure, simulate, LEAGUE, SHRINK, HOME_EDGE: HOME };
})();
