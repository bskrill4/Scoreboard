// Standings › NFL (since Nov 29): the table by division, conference or league,
// a projection of the season, the playoff bracket (today's seeds or the
// projected ones), and this week's games with what each is worth to the teams'
// playoff chances (pWPA).
//
// Ratings (SB.proj.marginRatings): points better than an average team on a
// neutral field, least squares on this season's margins (capped at CAP), RIDGE
// games of pull toward average, the home edge fit alongside. A game's win
// chance is logistic in the rating gap, its spread fit out of sample (from week
// 4 on, each week predicted from the weeks before). In the simulation a game's
// margin is normal around the rating gap with the logistic's spread; a game
// being played keeps its score and plays out the time left.
// Since Nov 30 (TESTS.md N06) the NFL stat's quarterback layer is added once the
// picks load (SB.nflStat.live.teamQB): each team's next game with the starter
// the picks name, every game after it and the playoffs with its usual starter;
// the win chance's scale then the picks' (7.75).
//
// The season, 1,000 times: every game left played out, then the playoff field
// (the 4 division winners seeded 1-4, the 3 best other teams 5-7; ties by
// record, then head-to-head, then division record within a division, then
// conference record, then a coin flip: the NFL's tiebreakers go much further),
// then the playoffs computed exactly: 2 v 7, 3 v 6, 4 v 5 with the 1 seed off,
// reseeded so the 1 seed meets the lowest left, the better seed at home, the
// Super Bowl neutral.
//
// Two runs of it:
//  - now: from today's records (games finished count, games being played keep
//    their score): the table's Proj, Playoffs, Div, Bye and SB, the projected
//    bracket, and the stakes of this week's games left for the watch index
//    (js/watch.js: Sunday night's stakes know the afternoon's results);
//  - the week's start: from the records before this week, with every one of
//    this week's games played both ways in every run (SB.proj.stakes): each
//    team's playoff chance going into the week, and if it wins or loses. A
//    team's pWPA for the week is its chance after its result minus its chance
//    going in (in progress: the game's live chance mixes the two). The stakes
//    on the cards and in Focus mode (js/stakes.js) come from this one too.
// The playoffs (since Jan 2, TESTS.md N21) are weeks 19-22 (js/nflstat.js ROUNDS).
// The field is then ESPN's seeds, every finished playoff game counts as played, and
// the rest of the bracket is worked out exactly (simulatePost), so the chances, the
// "If QB sits" column and the stakes are the Super Bowl's.
// Sources: ESPN's standings (records, seeds with the real tiebreakers) and
// weekly scoreboards. Kept in memory only.
(function () {
  const SB = (window.SB = window.SB || {});

  const SITE = 'https://site.api.espn.com/apis/site/v2/sports/football/nfl';
  const STANDINGS_URL = 'https://site.web.api.espn.com/apis/v2/sports/football/nfl/standings?level=3';
  const WEEKS = 18;
  const LAST = 22; // the Super Bowl
  const isPost = () => games.week > WEEKS;
  const weekName = (w) => SB.nflStat.ROUNDS[w] || `Week ${w}`;
  const FRESH_MS = 10 * 60e3;
  const LIVE_MS = 2 * 60e3;
  const CAP = 24;
  const RIDGE = 3;
  const VIEWS = [
    ['division', 'Division'],
    ['conference', 'Conference'],
    ['league', 'League'],
  ];
  const esc = (s) => SB.ui.esc(String(s ?? ''));
  const getJSON = (url) => SB.api.getJSON(url); // gives up after 15 seconds

  const state = { confs: null, at: 0, loading: false, error: null };
  const games = { weeks: new Map(), week: null, at: 0, loading: false, error: null };
  let memo = { key: null, now: null, week: null };
  let view = 'division';
  let bracketMode = 'current';
  let sortKey = null;
  let sortDir = -1;

  // ---------- ESPN ----------
  function entry(e, conf, division) {
    const st = {};
    for (const s of e.stats || []) if (!(s.type in st)) st[s.type] = s;
    const num = (k) => {
      const v = Number(st[k]?.value ?? st[k]?.displayValue);
      return Number.isFinite(v) ? v : 0;
    };
    const logos = e.team.logos || [];
    return {
      id: String(e.team.id),
      abbr: e.team.abbreviation,
      name: e.team.displayName,
      short: e.team.shortDisplayName || e.team.name || e.team.abbreviation,
      logo: (logos.find((l) => l.rel?.includes('dark')) || logos[0])?.href || '',
      conf,
      division,
      w: num('wins'),
      l: num('losses'),
      t: num('ties'),
      pf: num('pointsfor'),
      pa: num('pointsagainst'),
      seed: num('playoffseed') || 99,
      streak: st.streak?.displayValue || '',
      div: st.vsdiv?.displayValue || '',
      vconf: st.vsconf?.displayValue || '',
    };
  }
  async function loadStandings() {
    if (state.loading) return;
    state.loading = true;
    try {
      const j = await getJSON(STANDINGS_URL);
      state.confs = (j.children || []).map((c) => {
        const short = c.abbreviation || (/american/i.test(c.name) ? 'AFC' : 'NFC');
        const divisions = (c.children || []).map((d) => ({ name: d.name, teams: (d.standings?.entries || []).map((e) => entry(e, short, d.name)) }));
        return { name: c.name, short, divisions, teams: divisions.flatMap((d) => d.teams) };
      });
      Object.assign(state, { at: Date.now(), error: null });
    } catch (e) {
      state.error = 'Couldn’t reach ESPN for the NFL standings. It’ll try again shortly.';
      state.at = Date.now() - FRESH_MS + 60e3;
    }
    state.loading = false;
    SB.standings?.redraw?.();
  }
  function parseWeek(j, week) {
    return (j.events || []).filter((e) => week <= WEEKS || SB.nflStat.known(e)).map((e) => {
      const c = e.competitions?.[0] || {};
      const side = (h) => c.competitors?.find((x) => x.homeAway === h) || {};
      const H = side('home');
      const A = side('away');
      const st = e.status?.type || {};
      const g = {
        id: e.id,
        week,
        start: Date.parse(e.date),
        day: SB.days.dayOf(Date.parse(e.date)),
        home: String(H.team?.id ?? ''),
        away: String(A.team?.id ?? ''),
        hs: Number(H.score) || 0,
        as: Number(A.score) || 0,
        neutral: !!c.neutralSite,
        state: st.state,
        detail: st.shortDetail || '',
      };
      if (st.state === 'in') {
        const per = e.status.period || 1;
        g.left = per > 4 ? 0 : ((4 - per) * 900 + (Number(e.status.clock) || 0)) / 3600;
      }
      return g;
    });
  }
  // The week turns over on Tuesday (since Dec 1): ESPN keeps a finished week as
  // "this week" into midweek, so the Week list kept showing Monday night's result
  // until Wednesday. Once every game of the week is final and the local day is past
  // the day of its last game (the Tuesday after Monday night), the board moves to the
  // next week: its games, the playoff chances going into it, their W/L swings.
  function turnOver(week) {
    const list = games.weeks.get(week) || [];
    if (week >= LAST || !list.length || !list.every((g) => g.state === 'post')) return week;
    const lastDay = list.map((g) => g.day).sort().pop();
    return SB.days.today() > lastDay && (games.weeks.get(week + 1) || []).length ? week + 1 : week;
  }
  async function loadGames() {
    if (games.loading) return;
    if (games.weeks.size && Date.now() - games.at < LIVE_MS) return;
    games.loading = true;
    try {
      const year = SB.api.currentSeason('nfl');
      // This week: the scoreboard's own (or past the last week, the last).
      const now = await getJSON(`${SITE}/scoreboard`);
      let week = SB.nflStat.weekOf(now) ?? (now.season?.type > 2 ? LAST : 1);
      // Every week the first time; then this one, the next and any with games left. The playoffs' rounds from week 18 on.
      const todo = Array.from({ length: week >= WEEKS ? LAST : WEEKS }, (_, i) => i + 1).filter((w) => !games.weeks.has(w) || w === week || w === week + 1 || games.weeks.get(w).some((g) => g.state !== 'post'));
      const got = await Promise.all(todo.map((w) => getJSON(SB.nflStat.weekURL(year, w)).then((j) => parseWeek(j, w))));
      todo.forEach((w, i) => games.weeks.set(w, got[i]));
      week = turnOver(week);
      Object.assign(games, { week, at: Date.now(), error: null });
    } catch (e) {
      games.error = 'Couldn’t load the season’s games.';
      games.at = Date.now() - LIVE_MS + 30e3;
    }
    games.loading = false;
    SB.standings?.redraw?.();
  }

  // ---------- the playoff bracket ----------
  // A conference's playoffs, exactly: Map(team -> chance of winning it). seeds: 7
  // teams, 1 first; pGame(home, away): the home side's chance.
  function confChamp(seeds, pGame) {
    const out = new Map();
    const add = (i, p) => out.set(i, (out.get(i) || 0) + p);
    const wc = [[1, 6], [2, 5], [3, 4]];
    for (let mask = 0; mask < 8; mask++) {
      let p = 1;
      const alive = [0];
      wc.forEach(([hi, lo], k) => {
        const q = pGame(seeds[hi], seeds[lo]);
        if (mask & (1 << k)) (p *= q), alive.push(hi);
        else (p *= 1 - q), alive.push(lo);
      });
      if (!p) continue;
      alive.sort((x, y) => x - y);
      // Divisional: 1 hosts the lowest seed left; the other two, the better hosts.
      const d1 = [alive[0], alive[3]];
      const d2 = [alive[1], alive[2]];
      const q1 = pGame(seeds[d1[0]], seeds[d1[1]]);
      const q2 = pGame(seeds[d2[0]], seeds[d2[1]]);
      for (const [x, px] of [[d1[0], q1], [d1[1], 1 - q1]])
        for (const [y, py] of [[d2[0], q2], [d2[1], 1 - q2]]) {
          const [hi, lo] = x < y ? [x, y] : [y, x];
          const q = pGame(seeds[hi], seeds[lo]);
          add(seeds[hi], p * px * py * q);
          add(seeds[lo], p * px * py * (1 - q));
        }
    }
    return out;
  }
  // The playoffs under way: the same shape simulate() returns, worked out exactly.
  // weekStart: going into this round. Null if ESPN's seeds aren't all there.
  function simulatePost(weekStart, opts = {}) {
    const P = SB.proj;
    const teams = state.confs.flatMap((c) => c.teams);
    const ids = teams.map((t) => t.id);
    const has = new Set(ids);
    const W = games.week;
    const all = [...games.weeks.values()].flat().filter((g) => has.has(g.home) && has.has(g.away));
    const counted = (g) => g.state === 'post' && (!weekStart || g.week < W);
    const fields = ['AFC', 'NFC'].map((c) => teams.filter((t) => t.conf === c && t.seed <= 7).sort((a, b) => a.seed - b.seed).map((t) => t.id));
    if (fields.some((f) => f.length !== 7)) return null;
    const M = P.marginRatings(all.filter(counted), ids, { cap: CAP, ridge: RIDGE });
    const QB = SB.nflStat?.live?.teamQB?.(weekStart ? W : null) || null;
    const sat = (id) => opts.sits != null && id === opts.sits;
    const rt = (id) => (M.r.get(id) ?? 0) + (sat(id) ? QB?.get(id)?.ptsBackup || 0 : QB?.get(id)?.ptsUsual || 0);
    const rtNext = (id) => (M.r.get(id) ?? 0) + (sat(id) ? QB?.get(id)?.ptsBackup || 0 : QB?.get(id)?.pts || 0);
    const scale = QB ? SB.nflStat.live.SCALE : M.scale;
    const sigma = (scale * Math.PI) / Math.sqrt(3);
    // Two teams meet at most once in the playoffs, so a pair names its game.
    const pair = (a, b) => (a < b ? `${a}|${b}` : `${b}|${a}`);
    const post = new Map(all.filter((g) => g.week > WEEKS).map((g) => [pair(g.home, g.away), g]));
    const forced = new Map(); // pair -> the winner (the stakes play each game both ways)
    function winP(h, a, neutral) {
      const k = pair(h, a);
      if (forced.has(k)) return forced.get(k) === h ? 1 : 0;
      const g = post.get(k);
      if (g && counted(g) && g.hs !== g.as) return (g.hs > g.as ? g.home : g.away) === h ? 1 : 0;
      const r = g ? rtNext : rt; // the starter the depth chart names, for a game that's set
      const gap = r(h) - r(a) + (neutral ? 0 : M.hfa);
      if (g && g.state === 'in' && !weekStart) {
        const m = (g.home === h ? 1 : -1) * (g.hs - g.as) + gap * g.left;
        return g.left > 0 ? P.normCdf(m / (sigma * Math.sqrt(g.left))) : m > 0 ? 1 : m < 0 ? 0 : 0.5;
      }
      return 1 / (1 + Math.exp(-gap / scale));
    }
    const title = () => {
      const [A, N] = fields.map((f) => confChamp(f, (h, a) => winP(h, a, false)));
      const ti = new Map();
      for (const [a, pa] of A)
        for (const [b, pb] of N) {
          const q = winP(a, b, true);
          ti.set(a, (ti.get(a) || 0) + pa * pb * q);
          ti.set(b, (ti.get(b) || 0) + pa * pb * (1 - q));
        }
      return ti;
    };
    const ti = title();
    const stakes = {};
    if (!opts.noStakes)
      for (const g of post.values()) {
        if (g.week !== W || counted(g)) continue;
        const k = pair(g.home, g.away);
        const h = winP(g.home, g.away, g.neutral);
        const cond = {};
        for (const [o, w] of [['h', g.home], ['a', g.away]]) {
          forced.set(k, w);
          const t = title();
          cond[o] = { po: [1, 1], ti: [t.get(g.home) || 0, t.get(g.away) || 0] };
        }
        forced.delete(k);
        stakes[g.id] = { id: g.id, outs: ['h', 'a'], levels: ['po', 'ti'], cond, prior: { h, a: 1 - h } };
      }
    const field = new Set(fields.flat());
    const out = { M, QB, rt, rtNext, winP, scale, week: W, post, games: 13 - [...post.values()].filter(counted).length, teams: {}, stakes };
    for (const t of teams) {
      const w = t.w + t.t / 2;
      const inIt = field.has(t.id);
      out.teams[t.id] = { w, lo: w, hi: w, playoffs: inIt ? 1 : 0, div: inIt && t.seed <= 4 ? 1 : 0, bye: t.seed === 1 ? 1 : 0, sb: ti.get(t.id) || 0 };
    }
    return out;
  }

  // ---------- the simulation ----------
  // weekStart: the season from before this week's games, each of them played
  // both ways (the week's pWPA). Otherwise from now.
  // opts.sits: a team id whose quarterback is a backup-level passer in every game
  // left and the playoffs ("if he sits"); opts.noStakes: skip this week's both-ways runs.
  function simulate(weekStart, opts = {}) {
    const P = SB.proj;
    const teams = state.confs.flatMap((c) => c.teams);
    const n = teams.length;
    const ids = teams.map((t) => t.id);
    const ix = new Map(ids.map((id, i) => [id, i]));
    const all = [...games.weeks.values()].flat().filter((g) => g.week <= WEEKS && ix.has(g.home) && ix.has(g.away));
    const W = games.week;
    const counted = (g) => g.state === 'post' && (!weekStart || g.week < W);
    // The ratings as of then too: going into the week, only the weeks before it.
    const M = P.marginRatings(all.filter((g) => g.state === 'post' && (!weekStart || g.week < W)), ids, { cap: CAP, ridge: RIDGE });
    // N06: each team's quarterback (js/nflstat.js, the picks' QB layer): the
    // rating plus today's starter against the team's earlier ones, in points, and
    // the picks' logistic scale. Before the picks load, the margin rating alone.
    // The starter the depth chart names counts in the team's next game only; the
    // games after it, and the playoffs, have its usual starter (N06).
    const QB = SB.nflStat?.live?.teamQB?.(weekStart ? W : null) || null;
    const sat = (id) => opts.sits != null && id === opts.sits;
    const rt = (id) => (M.r.get(id) ?? 0) + (sat(id) ? QB?.get(id)?.ptsBackup || 0 : QB?.get(id)?.ptsUsual || 0);
    const rtNext = (id) => (M.r.get(id) ?? 0) + (sat(id) ? QB?.get(id)?.ptsBackup || 0 : QB?.get(id)?.pts || 0);
    const scale = QB ? SB.nflStat.live.SCALE : M.scale;
    const winP = (h, a, neutral) => 1 / (1 + Math.exp(-(rt(h) - rt(a) + (neutral ? 0 : M.hfa)) / scale));
    const sigma = (scale * Math.PI) / Math.sqrt(3);
    const divOf = teams.map((t) => t.division);
    const confOf = teams.map((t) => t.conf);
    // Records: wins (a tie half), division and conference wins, and head-to-head.
    const base = { w: new Float64Array(n), dw: new Float64Array(n), cw: new Float64Array(n), h2h: new Float64Array(n * n) };
    const book = (R, h, a, homeWon, s) => {
      const [x, y] = homeWon === 0.5 ? [h, a] : homeWon ? [h, a] : [a, h];
      const v = homeWon === 0.5 ? 0.5 : 1;
      for (const [i, j, k] of homeWon === 0.5 ? [[x, y, v], [y, x, v]] : [[x, y, v]]) {
        R.w[i] += s * k;
        if (divOf[i] === divOf[j]) R.dw[i] += s * k;
        if (confOf[i] === confOf[j]) R.cw[i] += s * k;
        R.h2h[i * n + j] += s * k;
      }
    };
    for (const g of all) if (counted(g)) book(base, ix.get(g.home), ix.get(g.away), g.hs === g.as ? 0.5 : g.hs > g.as ? 1 : 0, 1);
    // The games left: [home, away, mean margin, spread, margin so far, id].
    const left = [];
    const seen = new Set(); // teams whose next game is already placed
    for (const g of all.slice().sort((a, b) => a.week - b.week || a.start - b.start)) {
      if (counted(g)) continue;
      const live = !weekStart && g.state === 'in';
      const f = live ? g.left : 1;
      const r = (id) => (seen.has(id) || live ? rt(id) : rtNext(id));
      const mean = (r(g.home) - r(g.away) + (g.neutral ? 0 : M.hfa)) * f;
      if (!live) seen.add(g.home).add(g.away);
      left.push([ix.get(g.home), ix.get(g.away), mean, sigma * Math.sqrt(f), live ? g.hs - g.as : 0, g.id]);
    }
    const slate = [];
    // This week's games still to decide (from the week's start: all of them), each played both ways.
    if (!opts.noStakes) for (const [h, a, , , , id] of left) if (all.find((g) => g.id === id)?.week === W) slate.push({ id, h, a, k: left.findIndex((x) => x[5] === id) });
    const st = P.stakes(slate, ['h', 'a'], ['po', 'ti']);

    // The playoff order in a run: wins, head-to-head, division record (same division), conference record, coin.
    const R = { w: new Float64Array(n), dw: new Float64Array(n), cw: new Float64Array(n), h2h: new Float64Array(n * n) };
    const tb = new Float64Array(n);
    const cmp = (a, b) =>
      R.w[b] - R.w[a] || R.h2h[b * n + a] - R.h2h[a * n + b] || (divOf[a] === divOf[b] ? R.dw[b] - R.dw[a] : 0) || R.cw[b] - R.cw[a] || tb[b] - tb[a];
    const confIdx = ['AFC', 'NFC'].map((c) => teams.map((t, i) => (t.conf === c ? i : -1)).filter((i) => i >= 0));
    const seedsOf = (list) => {
      const divs = new Map();
      for (const i of list) divs.set(divOf[i], [...(divs.get(divOf[i]) || []), i]);
      const winners = [...divs.values()].map((d) => d.slice().sort(cmp)[0]).sort(cmp);
      const rest = list.filter((i) => !winners.includes(i)).sort(cmp).slice(0, 3);
      return [...winners, ...rest];
    };
    const pGame = (home, away) => winP(ids[home], ids[away], false);
    const res = { po: new Float64Array(n), ti: new Float64Array(n), div: new Float64Array(n), bye: new Float64Array(n) };
    function finish() {
      for (const k in res) res[k].fill(0);
      const champs = confIdx.map((list) => {
        const s = seedsOf(list);
        s.forEach((i, k) => {
          res.po[i] = 1;
          if (k < 4) res.div[i] = 1;
          if (k === 0) res.bye[i] = 1;
        });
        return confChamp(s, pGame);
      });
      for (const [a, pa] of champs[0])
        for (const [b, pb] of champs[1]) {
          const q = winP(ids[a], ids[b], true);
          res.ti[a] += pa * pb * q;
          res.ti[b] += pa * pb * (1 - q);
        }
      return res;
    }

    const rand = P.rng(P.hash(`${SB.days.today()}|nfl|${weekStart ? W : 'now'}`));
    const wins = teams.map(() => new Float32Array(P.RUNS));
    const sum = { po: new Float64Array(n), ti: new Float64Array(n), div: new Float64Array(n), bye: new Float64Array(n) };
    const homeWon = new Uint8Array(left.length);
    for (let r = 0; r < P.RUNS; r++) {
      R.w.set(base.w);
      R.dw.set(base.dw);
      R.cw.set(base.cw);
      R.h2h.set(base.h2h);
      for (let i = 0; i < n; i++) tb[i] = rand();
      left.forEach(([h, a, mean, sd, cur], k) => {
        const m = cur + mean + P.gauss(rand) * sd;
        homeWon[k] = m > 0 || (m === 0 && rand() < 0.5) ? 1 : 0;
        book(R, h, a, homeWon[k], 1);
      });
      for (let i = 0; i < n; i++) wins[i][r] = R.w[i];
      const b = finish();
      for (const k in sum) for (let i = 0; i < n; i++) sum[k][i] += b[k][i];
      slate.forEach((g, j) => st.add(j, homeWon[g.k] ? 'h' : 'a', b, true));
      slate.forEach((g, j) => {
        const won = homeWon[g.k];
        book(R, g.h, g.a, won, -1);
        book(R, g.h, g.a, won ? 0 : 1, 1);
        st.add(j, won ? 'a' : 'h', finish());
        book(R, g.h, g.a, won ? 0 : 1, -1);
        book(R, g.h, g.a, won, 1);
      });
    }
    const out = { M, QB, rt, rtNext, winP, scale, week: W, games: left.length, teams: {}, stakes: st.result() };
    teams.forEach((t, i) => {
      const s = Array.from(wins[i]).sort((a, b) => a - b);
      const [lo, hi] = P.range(s);
      out.teams[t.id] = { w: s.reduce((a, b) => a + b, 0) / P.RUNS, lo, hi, playoffs: sum.po[i] / P.RUNS, div: sum.div[i] / P.RUNS, bye: sum.bye[i] / P.RUNS, sb: sum.ti[i] / P.RUNS };
    });
    return out;
  }
  function run() {
    if (!state.confs || !games.weeks.size || !games.week) return null;
    const key = `${state.at}|${games.at}|${SB.nflStat?.live?.at?.() || 0}`;
    if (memo.key !== key) {
      const sim = (weekStart) => (isPost() && simulatePost(weekStart)) || simulate(weekStart);
      memo = { key, now: sim(false), week: sim(true), sits: new Map() };
      queueSits(memo);
    }
    return memo;
  }
  // "If he sits": each team's season again with a backup-level passer for its
  // usual starter in every game left (the same random numbers, no stakes), one
  // team at a time while the page is idle; the table fills in as they finish.
  function queueSits(m) {
    if (!m.now?.QB) return;
    const order = Object.entries(m.now.teams)
      .filter(([, x]) => !m.now.post || x.sb > 0) // in the playoffs, the teams still in
      .sort((a, b) => Math.abs(a[1].playoffs - 0.5) - Math.abs(b[1].playoffs - 0.5)) // the races first
      .map(([id]) => id);
    // (A timeout too: a hidden tab may never go idle.)
    const idle = window.requestIdleCallback ? (fn) => window.requestIdleCallback(fn, { timeout: 400 }) : (fn) => setTimeout(fn, 30);
    let k = 0;
    const step = () => {
      if (memo !== m || k >= order.length) return;
      const id = order[k++];
      try {
        const X = (m.now.post ? simulatePost : simulate)(false, { sits: id, noStakes: true });
        m.sits.set(id, { playoffs: X.teams[id].playoffs, sb: X.teams[id].sb });
      } catch (e) {}
      if (k % 4 === 0 || k === order.length) SB.standings?.redraw?.();
      idle(step);
    };
    idle(step);
  }
  const projected = () => run()?.now || null;
  // The week's start, with the week's games both ways (the stakes, js/stakes.js).
  const weekly = () => run()?.week || null;

  // ---------- drawing ----------
  const P = () => SB.proj;
  const teamById = () => new Map(state.confs.flatMap((c) => c.teams).map((t) => [t.id, t]));
  const pctOf = (t) => (t.w + t.l + t.t ? (t.w + t.t / 2) / (t.w + t.l + t.t) : 0);
  const rankSort = (a, b) => pctOf(b) - pctOf(a) || b.w - a.w || b.pf - b.pa - (a.pf - a.pa);
  const sign = (x, d = 0) => `${x > 0 ? '+' : x < 0 ? '−' : ''}${Math.abs(x).toFixed(d)}`;
  const SORTS = {
    team: [(t) => t.short, true],
    w: [(t) => t.w],
    l: [(t) => t.l, true],
    pct: [pctOf],
    pf: [(t) => t.pf],
    pa: [(t) => t.pa, true],
    diff: [(t) => t.pf - t.pa],
    rating: [(t) => projected()?.rt(t.id)],
    proj: [(t) => projected()?.teams[t.id]?.w],
    playoffs: [(t) => projected()?.teams[t.id]?.playoffs],
    div: [(t) => projected()?.teams[t.id]?.div],
    bye: [(t) => projected()?.teams[t.id]?.bye],
    sb: [(t) => projected()?.teams[t.id]?.sb],
    sits: [(t) => {
      const S = run()?.sits?.get(t.id);
      const k = projected().post ? 'sb' : 'playoffs'; // in the playoffs, the Super Bowl
      return S ? S[k] - projected().teams[t.id][k] : undefined;
    }],
  };
  const COLS = [
    ['rank', '#', 'Rank (ESPN’s playoff seed in the conference view). Click to return to this order'],
    ['team', 'Team', 'Sort by name'],
    ['w', 'W', 'Wins'],
    ['l', 'L', 'Losses'],
    ['t', 'T', 'Ties'],
    ['pct', 'Pct', 'Winning percentage (a tie counts half)'],
    ['pf', 'PF', 'Points for'],
    ['pa', 'PA', 'Points against'],
    ['diff', 'Diff', 'Point differential'],
    ['divrec', 'Div', 'Record in the division'],
    ['confrec', 'Conf', 'Record in the conference'],
    ['strk', 'Strk', 'Current streak'],
    ['rating', 'Rating', 'Points better than an average team on a neutral field: every margin this season, plus its usual quarterback against the team’s earlier starters (QB ±: its next game’s starter isn’t the usual one, worth that many points)'],
    ['proj', 'Proj', 'Projected wins: the rest of the season played out 1,000 times (hover for the range)'],
    ['playoffs', 'Playoffs', 'Chance of making the playoffs'],
    ['div', 'Div', 'Chance of winning the division'],
    ['bye', 'Bye', 'Chance of the 1 seed (the only bye)'],
    ['sb', 'SB', 'Chance of winning the Super Bowl'],
    ['sits', 'If QB sits', 'If the usual starter misses the rest of the season: the playoff chance with a backup-level passer in every game left, as the change from now (hover for both, and the Super Bowl). Fills in a few seconds after the table'],
  ];
  function sorted(list) {
    if (!sortKey || !SORTS[sortKey]) return list;
    const [f] = SORTS[sortKey];
    const v = (t) => {
      const x = f(t);
      return x == null || (typeof x === 'number' && !Number.isFinite(x)) ? null : x;
    };
    return list.slice().sort((a, b) => {
      const [x, y] = [v(a), v(b)];
      if (x == null || y == null) return x == null ? (y == null ? 0 : 1) : -1;
      return (typeof x === 'string' ? x.localeCompare(y) : x - y) * sortDir;
    });
  }
  function rowHTML(t, rank, cls) {
    const X = projected()?.teams[t.id];
    const PX = projected();
    const rating = PX?.rt(t.id);
    const qb = PX?.QB?.get(t.id);
    const rTip = PX && qb
      ? `Margin rating ${sign(PX.M.r.get(t.id), 1)}, quarterback ${sign(qb.ptsUsual, 1)} (${qb.usual || '?'}, the usual starter): points better than an average team.${qb.qb && qb.qb !== qb.usual ? ` Next game: ${qb.qb} (${qb.how}), ${sign(PX.rtNext(t.id), 1)}.` : ''}`
      : 'Points better than an average team, from this season’s margins.';
    const swap = qb && qb.qb && qb.qb !== qb.usual ? qb.pts - qb.ptsUsual : 0;
    const wait = games.error ? '–' : '…';
    const d = t.pf - t.pa;
    const heat = (x, scale = 1) => (X ? `<td class="num st-odds${x >= 0.5 ? ' pos' : ''}" style="--p:${Math.min(1, x * scale).toFixed(3)}">${P().pct(x)}</td>` : `<td class="num">${wait}</td>`);
    return `<tr class="${cls}"${SB.drawers ? SB.drawers.team('nfl', t) : ''} tabindex="0">
      <td class="rk">${rank}</td>
      <td><span class="st-team">${t.logo ? `<img src="${esc(t.logo)}" alt="" loading="lazy">` : ''}<b>${esc(t.short)}</b></span></td>
      <td class="num">${t.w}</td><td class="num">${t.l}</td><td class="num">${t.t}</td>
      <td class="num"><b>${pctOf(t).toFixed(3).replace(/^0/, '')}</b></td>
      <td class="num">${t.pf}</td><td class="num">${t.pa}</td>
      <td class="num ${d > 0 ? 'pos' : d < 0 ? 'neg' : ''}">${sign(d)}</td>
      <td class="num">${esc(t.div)}</td><td class="num">${esc(t.vconf)}</td><td class="num">${esc(t.streak)}</td>
      <td class="num" title="${esc(rTip)}">${Number.isFinite(rating) ? sign(rating, 1) : wait}${Math.abs(swap) >= 1 ? `<small class="st-qbmove ${swap > 0 ? 'pos' : 'neg'}">QB ${sign(swap, 0)}</small>` : ''}</td>
      ${X ? `<td class="num st-proj" title="${X.w.toFixed(1)} wins on average; 8 in 10 seasons between ${X.lo} and ${X.hi}.">${Math.round(X.w)}-${Math.round(17 - X.w)}</td>` : `<td class="num st-proj">${wait}</td>`}
      ${heat(X?.playoffs ?? 0)}${heat(X?.div ?? 0)}${heat(X?.bye ?? 0, 2)}${heat(X?.sb ?? 0, 4)}
      ${sitsCell(t, X, qb)}
    </tr>`;
  }
  // If he sits: the playoff chance with a backup-level passer, against now.
  function sitsCell(t, X, qb) {
    const S = run()?.sits?.get(t.id);
    if (!X || !qb) return `<td class="num st-sits">${X ? '–' : '…'}</td>`;
    const post = !!projected()?.post;
    if (!S) return `<td class="num st-sits dim">${post && !X.sb ? '–' : '…'}</td>`;
    const d = Math.round((post ? S.sb - X.sb : S.playoffs - X.playoffs) * 100);
    const tip = `${qb.usual || 'The usual starter'} out ${post ? 'from here on:' : `for the season: playoffs ${P().pct(X.playoffs)} → ${P().pct(S.playoffs)},`} Super Bowl ${P().pct(X.sb)} → ${P().pct(S.sb)}. A backup-level passer is worth ${sign(qb.ptsBackup - qb.ptsUsual, 1)} points a game against him.`;
    return `<td class="num st-sits ${d < 0 ? 'neg' : d > 0 ? 'pos' : ''}" title="${esc(tip)}">${d === 0 ? '±0' : sign(d)}</td>`;
  }
  function tableHTML(title, list, cut = null) {
    const head = COLS.map(([key, label, tip]) => {
      const on = key === sortKey;
      return `<th class="${on ? 'sorted' : ''}${key === 'proj' ? ' st-proj' : ''}" title="${esc(tip)}"${on ? ` aria-sort="${sortDir < 0 ? 'descending' : 'ascending'}"` : ''}><button type="button" class="st-sort" data-nflsort="${key}">${label}${on ? `<i aria-hidden="true">${sortDir < 0 ? '▼' : '▲'}</i>` : ''}</button></th>`;
    }).join('');
    const rows = sorted(list);
    return `${title ? `<h3 class="ptable-sub st-sub">${esc(title)}</h3>` : ''}
      <div class="ptable-wrap"><table class="ptable st-table st-nfl"><thead><tr>${head}</tr></thead>
      <tbody>${rows.map((t, i) => rowHTML(t, i + 1, !sortKey && cut && i + 1 === cut ? 'st-cut' : '')).join('')}</tbody></table></div>`;
  }
  function bodyHTML() {
    if (view === 'league') return tableHTML('League', state.confs.flatMap((c) => c.teams).sort(rankSort));
    if (view === 'conference') return state.confs.map((c) => tableHTML(c.name, c.teams.slice().sort((a, b) => a.seed - b.seed), 7)).join('');
    return state.confs.map((c) => c.divisions.map((d) => tableHTML(d.name, d.teams.slice().sort(rankSort))).join('')).join('');
  }

  // ---------- the bracket ----------
  // Seeds (7 a conference): today's (ESPN's, with the real tiebreakers) or the
  // projected: each division's most likely winner, then the three likeliest
  // playoff teams left, seeded by projected wins.
  function seedsFor(conf, X) {
    if (bracketMode !== 'projected' || !X || X.post) return conf.teams.filter((t) => t.seed <= 7).sort((a, b) => a.seed - b.seed);
    const T = X.teams;
    const winners = conf.divisions.map((d) => d.teams.slice().sort((a, b) => T[b.id].div - T[a.id].div)[0]).sort((a, b) => T[b.id].w - T[a.id].w);
    const rest = conf.teams
      .filter((t) => !winners.includes(t))
      .sort((a, b) => T[b.id].playoffs - T[a.id].playoffs)
      .slice(0, 3)
      .sort((a, b) => T[b.id].w - T[a.id].w);
    return [...winners, ...rest];
  }
  function bracketHTML() {
    const X = projected();
    if (!X) return '';
    const pct0 = (x) => `${Math.round(x * 100)}%`;
    const confs = state.confs.map((c) => ({ c, seeds: seedsFor(c, X) }));
    if (confs.some((x) => x.seeds.length < 7)) return '';
    const post = !!X.post; // the playoffs are on: real results, no projected seeds
    const projSeeds = bracketMode === 'projected' && !post;
    // A finished playoff game between two teams, else null.
    const played = (a, b) => [...(X.post?.values() || [])].find((g) => g.state === 'post' && [g.home, g.away].includes(a) && [g.home, g.away].includes(b)) || null;
    const ptsOf = (g, id) => (g.home === id ? g.hs : g.as);
    const rec = (t) => (projSeeds ? `${Math.round(X.teams[t.id].w)}-${Math.round(17 - X.teams[t.id].w)}` : `${t.w}-${t.l}${t.t ? `-${t.t}` : ''}`);
    const line = (t, seed, p, won, pts = null) => `<div class="br-team${won ? ' won' : ''}"${SB.drawers ? SB.drawers.team('nfl', t) : ''}><i>${seed}</i>${t.logo ? `<img src="${esc(t.logo)}" alt="" loading="lazy">` : ''}<b>${esc(t.abbr)}</b><span>${rec(t)}</span><em>${pts ?? pct0(p)}</em></div>`;
    // A game: { html, winner (seed index) }; hi hosts unless neutral.
    const game = (S, hi, lo, neutral = false, note = '') => {
      const p = X.winP(S[hi].id, S[lo].id, neutral);
      const g = played(S[hi].id, S[lo].id);
      if (g) note = 'Final';
      return { html: `<div class="br-match">${line(S[hi], hi + 1, p, p >= 0.5, g && ptsOf(g, S[hi].id))}${line(S[lo], lo + 1, 1 - p, p < 0.5, g && ptsOf(g, S[lo].id))}${note ? `<small>${esc(note)}</small>` : ''}</div>`, winner: p >= 0.5 ? hi : lo };
    };
    const col = (title, items) => `<div class="br-col"><h4>${title}</h4><div class="br-list">${items.map((x) => x.html).join('')}</div></div>`;
    const sides = confs.map(({ c, seeds: S }) => {
      const wc = [game(S, 1, 6), game(S, 2, 5), game(S, 3, 4)];
      const bye = { html: `<div class="br-match br-bye">${line(S[0], 1, 1, true)}<small>First-round bye</small></div>` };
      const alive = [0, ...wc.map((x) => x.winner)].sort((a, b) => a - b);
      const dv = [game(S, alive[0], alive[3]), game(S, alive[1], alive[2])];
      const [a, b] = [dv[0].winner, dv[1].winner].sort((x, y) => x - y);
      const cf = game(S, a, b);
      return { c, S, html: `<section class="br-conf"><h3>${esc(c.short)}</h3><div class="br-grid nfl-grid">${col('Wild card', [bye, ...wc])}${col('Divisional', dv)}${col('Conference', [cf])}</div></section>`, champ: S[cf.winner] };
    });
    const [A, N] = [sides[0].champ, sides[1].champ];
    const p = X.winP(A.id, N.id, true);
    const sbG = played(A.id, N.id);
    const sbLine = (t, q, won) => `<div class="br-team${won ? ' won' : ''}"><i></i>${t.logo ? `<img src="${esc(t.logo)}" alt="" loading="lazy">` : ''}<b>${esc(t.abbr)}</b><span>${rec(t)}</span><em>${sbG ? ptsOf(sbG, t.id) : pct0(q)}</em></div>`;
    const seg = `<div class="seg st-brmode" role="group" aria-label="Seeds">${[
      ['current', 'Today’s seeds'],
      ['projected', 'Projected seeds'],
    ]
      .map(([k, label]) => `<button type="button" data-nflbr="${k}" class="${bracketMode === k ? 'on' : ''}" aria-pressed="${bracketMode === k}">${label}</button>`)
      .join('')}</div>`;
    return `<div class="st-brhead"><h3 class="ptable-sub st-sub">${post ? 'The playoffs' : projSeeds ? 'If the season ends as projected' : 'If the playoffs started today'}</h3>${post ? '' : seg}</div>
      <div class="bracket nfl-bracket">${sides.map((s) => s.html).join('')}
        <section class="br-finals"><h3>Super Bowl</h3><div class="br-match">${sbLine(A, p, p >= 0.5)}${sbLine(N, 1 - p, p < 0.5)}<small>${sbG ? 'Final' : 'Neutral site'}</small></div><p class="br-champ">${esc((p >= 0.5 ? A : N).name)} <small>${sbG ? 'Super Bowl champions' : `${pct0(Math.max(p, 1 - p))} in the Super Bowl`}</small></p></section>
      </div>
      <p class="st-note">${
        post
          ? 'Finished games show the score.'
          : projSeeds
          ? 'Seeds: each division’s most likely winner (the Div column), seeded by projected wins, then the three likeliest playoff teams left; records shown are projected.'
          : 'Seeds are ESPN’s, with the NFL’s real tiebreakers.'
      } Each game's chance is from the ratings, the better seed at home (the Super Bowl neutral), and the favorite moves on; after the wild-card round the 1 seed plays the lowest seed left. The SB column plays every path, so it won't match one bracket.</p>`;
  }

  // ---------- this week: pWPA ----------
  // Each game: both teams' playoff chance going into the week, and if they win
  // or lose; once it's over, the change (pWPA); while it's on, the game's live
  // chance (from the ratings: the score and the time left) mixes the two.
  // The NFL stat's pick (js/nflstat.js, N05): before kickoff its chance now; after
  // it, the pick locked at kickoff and whether it was right.
  function pickLine(g, T) {
    const L = SB.nflStat?.live;
    if (!L) return '';
    const locked = L.picks()[g.id];
    const pred = [...L.weeks.values()].flatMap((w) => w.games).find((x) => x.id === g.id);
    const abbr = (id) => esc(T.get(id)?.abbr || '');
    if (g.state === 'pre' && pred?.pHome != null) {
      const home = pred.pHome >= 0.5;
      const qbs = `${pred.qbA || '?'} at ${pred.qbH || '?'}`;
      return `<p class="nw-pick" title="${esc(`The NFL stat: margin + each side's starter (${qbs}). Locks at kickoff.`)}">NFL stat: <b>${abbr(home ? g.home : g.away)}</b> ${Math.round(Math.max(pred.pHome, 1 - pred.pHome) * 100)}%</p>`;
    }
    if (!locked) return '';
    const team = abbr(locked.side === 'home' ? g.home : g.away);
    const conf = `${Math.round(locked.conf * 100)}%`;
    if (g.state === 'post') {
      const won = g.hs === g.as ? null : (g.hs > g.as) === (locked.side === 'home');
      return `<p class="nw-pick ${won ? 'ok' : won === false ? 'bad' : ''}">NFL stat: <b>${team}</b> ${conf} ${won ? '✓' : won === false ? '✗' : '(tie)'}</p>`;
    }
    return `<p class="nw-pick" title="Locked at kickoff">NFL stat: <b>${team}</b> ${conf}</p>`;
  }
  function weekHTML() {
    const Wk = weekly();
    if (!Wk) return '';
    // In the playoffs the chance at stake is the Super Bowl's.
    const post = !!Wk.post;
    const [LV, KEY, LV_NAME] = post ? ['ti', 'sb', 'winning the Super Bowl'] : ['po', 'playoffs', 'making the playoffs'];
    const T = teamById();
    const list = (games.weeks.get(Wk.week) || []).filter((g) => T.has(g.home) && T.has(g.away)).sort((a, b) => a.start - b.start || a.id - b.id);
    if (!list.length) return '';
    const P0 = P();
    const pts = (x) => {
      const v = Math.round(x * 100);
      return `${v > 0 ? '+' : v < 0 ? '−' : '±'}${Math.abs(v)}%`;
    };
    const sigma = (Wk.scale * Math.PI) / Math.sqrt(3);
    const liveP = (g) => {
      const f = g.left ?? 0;
      const mean = (Wk.rtNext(g.home) - Wk.rtNext(g.away) + (g.neutral ? 0 : Wk.M.hfa)) * f;
      const m = g.hs - g.as + mean;
      return f > 0 ? P0.normCdf(m / (sigma * Math.sqrt(f))) : m > 0 ? 1 : m < 0 ? 0 : 0.5;
    };
    const card = (g) => {
      const S = Wk.stakes[g.id];
      if (!S) return '';
      const done = g.state === 'post';
      const live = g.state === 'in';
      const wHome = done ? (g.hs > g.as ? 1 : g.hs < g.as ? 0 : 0.5) : live ? liveP(g) : null;
      const side = (id, k) => {
        const t = T.get(id);
        const pre = Wk.teams[id][KEY];
        const preSb = Wk.teams[id].sb;
        const [win, lose] = k === 0 ? [S.cond.h, S.cond.a] : [S.cond.a, S.cond.h];
        const pW = wHome == null ? null : k === 0 ? wHome : 1 - wHome;
        const now = pW == null ? null : pW * win[LV][k] + (1 - pW) * lose[LV][k];
        const nowSb = pW == null ? null : pW * win.ti[k] + (1 - pW) * lose.ti[k];
        const d = now == null ? null : now - pre;
        const score = done || live ? `<em class="nw-score">${k === 0 ? g.hs : g.as}</em>` : '';
        const result =
          d == null
            ? `<span class="nw-d" title="The change in its chance of ${LV_NAME} if ${esc(t.short)} wins, and if it loses">W ${pts(win[LV][k] - pre)} · L ${pts(lose[LV][k] - pre)}</span>`
            : `<span class="nw-d ${d > 0.005 ? 'pos' : d < -0.005 ? 'neg' : ''}" title="${esc(`${t.short}: ${P0.pct(pre)} going into the week, ${P0.pct(now)} ${done ? 'after this game' : 'now'} (win ${P0.pct(win[LV][k])}, lose ${P0.pct(lose[LV][k])}).${post ? '' : ` Super Bowl: ${P0.pct(preSb)} to ${P0.pct(nowSb)}.`}`)}"><b>${pts(d)}</b>${live ? ' <small>so far</small>' : ''}</span>`;
        return `<div class="nw-team${done && pW === 1 ? ' won' : ''}${done && pW === 0 ? ' lost' : ''}"${SB.drawers ? SB.drawers.team('nfl', t) : ''}>
          ${t.logo ? `<img src="${esc(t.logo)}" alt="" loading="lazy">` : ''}<b>${esc(t.abbr)}</b>${score}
          <span class="nw-pre" title="Chance of ${LV_NAME} going into the ${post ? 'round' : 'week'}">${P0.pct(pre)}</span>${result}
        </div>`;
      };
      const when = done ? esc(g.detail || 'Final') : live ? `<span class="nw-live">${esc(g.detail)}</span>` : esc(new Date(g.start).toLocaleString([], { weekday: 'short', hour: 'numeric', minute: '2-digit' }));
      const W2 = SB.stakes ? SB.stakes.swing(S) : null;
      const big = W2 ? Math.max(Math.abs(W2.home[LV]), Math.abs(W2.away[LV])) : 0;
      return `<section class="nw-game" style="--p:${Math.min(1, big * 2).toFixed(3)}"><h4>${when}<small title="The most either team's chance of ${LV_NAME} swings on this game">swing ${Math.round(big * 100)}</small></h4>${side(g.away, 1)}${side(g.home, 0)}${pickLine(g, T)}</section>`;
    };
    if (post)
      return `<h3 class="ptable-sub st-sub">${weekName(Wk.week)} <small>each team's chance of winning the Super Bowl going in, and what the game does to it (cWPA)</small></h3>
      <div class="nfl-week">${list.map(card).join('')}</div>
      <p class="st-note">The percentage is the team's chance of winning the Super Bowl going into the round. Before kickoff: what a win or a loss would change it by. After: the change it got. Swing: the most either team's chance turns on the game.</p>`;
    return `<h3 class="ptable-sub st-sub">Week ${Wk.week} <small>each team's playoff chance going in, and what the game did to it (pWPA)</small></h3>
      <div class="nfl-week">${list.map(card).join('')}</div>
      <p class="st-note">The percentage is the team's chance of making the playoffs going into the week (the season from the records before this week, ${P0.RUNS.toLocaleString()} times). Before kickoff: what a win or a loss would change it by. After: the change it got, its pWPA for the week (hover for the before and after, and the Super Bowl). During a game, the live chance of winning (from the ratings, the score and the time left) mixes the two. Every other game this week stays uncertain, so a team's number moves only with its own game. Swing: the most either team's chance turns on the game.</p>`;
  }

  function html(sportSeg) {
    ensure();
    const X = projected();
    const seg = VIEWS.map(([v, label]) => `<button type="button" data-nflview="${v}" class="${v === view ? 'on' : ''}" aria-pressed="${v === view}">${label}</button>`).join('');
    let body;
    if (state.error && !state.confs) body = `<p class="st-note">${esc(state.error)}</p>`;
    else if (!state.confs) body = '<p class="st-note">Loading the standings…</p>';
    else body = `${weekHTML()}${bodyHTML()}${bracketHTML()}${SB.nflStat?.live?.html?.() || ''}`;
    return `<div class="players-head st-head">
        <div><h2>Standings</h2><p>NFL · ${state.at && state.confs ? `updated ${new Date(state.at).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}` : 'loading'}</p></div>
        ${sportSeg}
        <div class="seg" role="group" aria-label="Group by">${seg}</div>
      </div>
      ${!X && state.confs ? `<p class="st-note">${games.error ? esc(games.error) : 'Reading the season…'}</p>` : ''}
      ${body}
      ${X ? `<p class="players-note st-note">Click any column to sort (again to flip; # returns to the table's order). <b>Rating</b>: points better than an average team on a neutral field, from every margin this season (capped at ${CAP}), with the home edge fit alongside (${X.M.hfa.toFixed(1)} points). A game's chance comes from the rating gap, its spread fit out of sample (from week 4 on, each week predicted from the weeks before: ${X.M.right} of ${X.M.n} winners, ${Math.round((100 * X.M.right) / Math.max(1, X.M.n))}%). <b>Proj</b>, <b>Playoffs</b>, <b>Div</b>, <b>Bye</b> and <b>SB</b>: ${X.post ? `the real seeds and results, and every way the ${X.games} playoff games left can go (a game being played keeps its score).` : `the ${X.games} games left played out ${SB.proj.RUNS.toLocaleString()} times (a game being played keeps its score), then the playoffs from each run's seeds. Ties in the standings go to record, head-to-head, division record (within a division), conference record, then a coin flip; the NFL's real tiebreakers go further (strength of victory, common games…), so a close race can come out differently.`}</p>` : ''}`;
  }
  function click(e) {
    const v = e.target.closest('[data-nflview]');
    if (v) {
      view = v.dataset.nflview;
      sortKey = null;
      return true;
    }
    const b = e.target.closest('[data-nflbr]');
    if (b) {
      bracketMode = b.dataset.nflbr;
      return true;
    }
    const s = e.target.closest('[data-nflsort]');
    if (s) {
      const k = s.dataset.nflsort;
      if (['rank', 't', 'divrec', 'confrec', 'strk'].includes(k)) sortKey = null;
      else if (k === sortKey) sortDir = -sortDir;
      else [sortKey, sortDir] = [k, SORTS[k]?.[1] ? 1 : -1];
      return true;
    }
    return false;
  }
  function ensure() {
    if (!state.loading && Date.now() - state.at > FRESH_MS) loadStandings();
    loadGames();
    SB.nflStat?.live?.ensure?.(); // the week's picks (js/nflstat.js, N05)
  }

  SB.nflStandings = { html, click, projected, weekly, ensure };
})();
