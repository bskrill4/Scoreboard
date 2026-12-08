// Standings › College football (since Nov 28): the College Football Playoff
// picture.
//  - The field: 12 teams as the bracket would stand. The five highest-ranked
//    conference champions are in, then the highest-ranked teams left, seeded
//    straight by the committee's ranking (top 4 get byes; 5-12 play on the
//    higher seed's campus). This is the format from 2025 on; the committee's
//    Top 25 (the AP poll before its first ranking) is ESPN's rankings feed.
//    Two ways to pick the champions: Current (each conference's leader today,
//    ESPN's conference standings with its tiebreakers) and Projected (the most
//    likely champion in the simulation below).
//  - Conference races: the rest of the conference season (this week's games
//    and the title games) played out 1,000 times, for each team's chance of
//    reaching its title game and of winning the conference.
//  - The Top 25: record, rating, its game this week and the chance to win it,
//    and (since Nov 29) its chances of the playoff and the national title: in
//    each run the field is rebuilt from that run's champions (today's rankings)
//    and the bracket's chances computed exactly.
//  - Title weekend (since Dec 6): a title game played after the ranking came
//    out moves its winner up and its loser down before the field is seeded
//    (seedOrder; fit on 2015-2025, TESTS.md C02).
//  - The playoff (since Dec 6): once every title game is played the field is
//    set; the bracket is played out exactly with the playoff games played so
//    far, and each one left gets stakes (its swing in the title chances).
//  - Week by week through the postseason (since Dec 8): once the field is set
//    the page shows a week at a time (Tuesday to Monday): the week's playoff
//    games (round, seeds, title chance with a win or a loss) apart from its
//    bowls (the chance to win the game; nothing else rides on them), then the
//    bracket and the Top 25 with each team's bowl or playoff game. The title-game
//    picks and the conference races drop out.
//  - Title games (since Nov 29): pick a winner and everything re-runs with it
//    (picks kept in memory; the projection without them stays apart for the
//    stakes, js/stakes.js).
//
// Ratings: points better than an average FBS team on a neutral field, from
// every FBS game's margin this season (capped at 28, so a 60-point rout counts
// as a 4-touchdown one), solved by least squares with the home edge fit
// alongside; FCS opponents count as one team. A game's win chance is logistic
// in the rating gap, its spread fit out of sample: from week 5 on, each week's
// games predicted from ratings solved on the weeks before it only. In the simulation, a game being played now keeps
// its score and plays out the time left.
// Title games: the slots ESPN has filled are used as they are; an open slot
// goes to the best conference record left in that run (divisions: each
// division's best); a two-way tie goes to head-to-head, anything else to a
// coin flip. The real tiebreakers (common opponents, ratings) aren't modeled.
// Kept in memory only.
(function () {
  const SB = (window.SB = window.SB || {});

  const SITE = 'https://site.api.espn.com/apis/site/v2/sports/football/college-football';
  const STANDINGS_URL = 'https://site.web.api.espn.com/apis/v2/sports/football/college-football/standings?group=80';
  const WEEKS = 15; // regular season, conference title games included
  const FRESH_MS = 10 * 60e3;
  const LIVE_MS = 2 * 60e3;
  const CAP = 28;
  const RIDGE = 2; // games' worth of pull toward average for each team's rating
  const FIELD = 12;
  const AUTO = 5; // conference champions guaranteed a place
  const esc = (s) => SB.ui.esc(String(s ?? ''));
  const getJSON = (url) => fetch(url).then((r) => (r.ok ? r.json() : Promise.reject(new Error(`${r.status} ${url}`))));

  const state = { confs: null, teams: new Map(), ranks: null, at: 0, loading: false, error: null };
  const games = { weeks: new Map(), post: [], at: 0, loading: false, error: null, season: null };
  let memo = { key: null, out: null };
  let mode = 'current';

  // ---------- ESPN ----------
  function entry(e, conf, division) {
    const by = {};
    for (const s of e.stats || []) by[s.type] = s;
    const rec = (t) => {
      const m = /^(\d+)-(\d+)/.exec(by[t]?.displayValue || '');
      return m ? [+m[1], +m[2]] : [0, 0];
    };
    const logos = e.team.logos || [];
    const [w, l] = rec('total');
    const [cw, cl] = rec('vsconf');
    return {
      id: String(e.team.id),
      abbr: e.team.abbreviation,
      name: e.team.displayName,
      short: e.team.shortDisplayName || e.team.location || e.team.abbreviation,
      color: e.team.color ? `#${e.team.color}` : '',
      logo: (logos.find((x) => x.rel?.includes('dark')) || logos[0])?.href || '',
      conf,
      division,
      w, l, cw, cl,
      seed: Number(by.playoffseed?.value ?? by.playoffseed?.displayValue) || 99,
    };
  }
  async function loadStandings() {
    if (state.loading) return;
    state.loading = true;
    try {
      const [j, ranks] = await Promise.all([getJSON(STANDINGS_URL), SB.api.rankings('ncaaf')]);
      const confs = [];
      const teams = new Map();
      for (const c of j.children || []) {
        const name = c.name;
        const short = c.shortName || name.replace(/ Conference$/, '');
        const indep = /independent/i.test(name);
        const divisions = (c.children || [{ name: '', standings: c.standings }]).map((d) => ({
          name: d.name || '',
          teams: (d.standings?.entries || []).map((e) => entry(e, short, d.name || '')),
        }));
        const conf = { name, short, indep, divisions, teams: divisions.flatMap((d) => d.teams) };
        for (const t of conf.teams) teams.set(t.id, t);
        confs.push(conf);
      }
      Object.assign(state, { confs, teams, ranks, at: Date.now(), error: null });
    } catch (e) {
      state.error = 'Couldn’t reach ESPN for the college football standings. It’ll try again shortly.';
      state.at = Date.now() - FRESH_MS + 60e3;
    }
    state.loading = false;
    SB.standings?.redraw?.();
  }
  function parseWeek(j) {
    return (j.events || []).map((e) => {
      const c = e.competitions?.[0] || {};
      const side = (h) => c.competitors?.find((x) => x.homeAway === h) || {};
      const H = side('home');
      const A = side('away');
      const st = e.status?.type || {};
      const g = {
        id: e.id,
        home: String(H.team?.id ?? ''),
        away: String(A.team?.id ?? ''),
        hs: Number(H.score) || 0,
        as: Number(A.score) || 0,
        neutral: !!c.neutralSite,
        state: st.state,
        title: (c.notes || []).map((n) => n.headline || '').find((h) => /championship/i.test(h)) || '',
        start: Date.parse(e.date),
      };
      if (st.state === 'in') {
        const per = e.status.period || 1;
        g.left = per > 4 ? 0 : ((4 - per) * 900 + (Number(e.status.clock) || 0)) / 3600;
      }
      return g;
    });
  }
  // The postseason's games (since Dec 8, bowls too): parseWeek's, with ESPN's
  // note (the bowl's name), whether it's a playoff game (cfp) and its round.
  function parsePost(j) {
    const ev = new Map((j.events || []).map((e) => [e.id, e]));
    return parseWeek(j).map(({ title, ...g }) => {
      const note = (ev.get(g.id)?.competitions?.[0]?.notes || []).map((n) => n.headline || '').join(' ') || ev.get(g.id)?.name || 'Bowl';
      const cfp = /college football playoff/i.test(note);
      const round = !cfp ? '' : /first round/i.test(note) ? 'First round' : /quarterfinal/i.test(note) ? 'Quarterfinal' : /semifinal/i.test(note) ? 'Semifinal' : /national championship/i.test(note) ? 'National championship' : 'Playoff';
      // The bowl hosting a playoff game ("... at the Vrbo Fiesta Bowl").
      const bowl = cfp ? (/ at the (.+)$/i.exec(note)?.[1] || '') : note;
      return { ...g, note, cfp, round, bowl };
    });
  }
  async function loadGames() {
    if (games.loading) return;
    const first = !games.weeks.size;
    if (!first && Date.now() - games.at < LIVE_MS) return;
    games.loading = true;
    try {
      const year = SB.api.currentSeason ? SB.api.currentSeason('ncaaf') : new Date().getFullYear();
      // The first time, every week; after that, only weeks with games still to finish.
      const todo = first ? Array.from({ length: WEEKS }, (_, i) => i + 1) : [...games.weeks].filter(([, list]) => list.some((g) => g.state !== 'post')).map(([w]) => w);
      // The postseason (since Dec 6): ESPN lists every bowl and playoff game in one
      // call; only the playoff's games are kept (a bowl's stakes are nil). Kept apart
      // from the weeks: the national championship's note would read as a title game.
      const postTodo = first || !games.post.length || games.post.some((g) => g.state !== 'post');
      const [got, post] = await Promise.all([
        Promise.all(todo.map((w) => getJSON(`${SITE}/scoreboard?dates=${year}&seasontype=2&week=${w}&groups=80&limit=400`).then(parseWeek))),
        postTodo ? getJSON(`${SITE}/scoreboard?dates=${year}&seasontype=3&groups=80&limit=400`).then(parsePost).catch(() => null) : null,
      ]);
      todo.forEach((w, i) => games.weeks.set(w, got[i].map((g) => ({ ...g, week: w }))));
      if (post) games.post = post;
      Object.assign(games, { at: Date.now(), error: null, season: year });
    } catch (e) {
      games.error = 'Couldn’t load the season’s games.';
      games.at = Date.now() - LIVE_MS + 30e3;
    }
    games.loading = false;
    SB.standings?.redraw?.();
  }

  // ---------- ratings ----------
  // Least squares on capped margins: { r: Map(id -> rating), hfa }.
  function solve(done, T, key) {
    const r = new Map([['FCS', -20]]);
    for (const id of T.keys()) r.set(id, 0);
    let hfa = 2.5;
    const margin = (g) => Math.max(-CAP, Math.min(CAP, g.hs - g.as));
    for (let it = 0; it < 120; it++) {
      const sum = new Map();
      const cnt = new Map();
      let hs = 0;
      let hn = 0;
      for (const g of done) {
        const h = key(g.home);
        const a = key(g.away);
        const edge = g.neutral ? 0 : hfa;
        const m = margin(g);
        sum.set(h, (sum.get(h) || 0) + m - edge + r.get(a));
        cnt.set(h, (cnt.get(h) || 0) + 1);
        sum.set(a, (sum.get(a) || 0) - m + edge + r.get(h));
        cnt.set(a, (cnt.get(a) || 0) + 1);
        if (!g.neutral) (hs += m - (r.get(h) - r.get(a))), hn++;
      }
      for (const id of r.keys()) r.set(id, (sum.get(id) || 0) / ((cnt.get(id) || 0) + (id === 'FCS' ? 0 : RIDGE)));
      // Center on the average FBS team.
      const ids = [...T.keys()];
      const mean = ids.reduce((s, id) => s + r.get(id), 0) / (ids.length || 1);
      for (const id of r.keys()) r.set(id, r.get(id) - mean);
      if (hn) hfa = hs / hn;
    }
    return { r, hfa };
  }
  function rate(all) {
    const T = state.teams;
    const key = (id) => (T.has(id) ? id : 'FCS');
    const done = all.filter((g) => g.state === 'post' && g.home && g.away && (T.has(g.home) || T.has(g.away)));
    const { r, hfa } = solve(done, T, key);
    // The win chance's spread, fit out of sample: from week 5 on, each week's
    // games predicted from ratings solved on the weeks before it only.
    const pts = [];
    const weeks = [...new Set(done.map((g) => g.week))].sort((a, b) => a - b);
    for (const w of weeks.filter((x) => x >= 5)) {
      const S = solve(done.filter((g) => g.week < w), T, key);
      for (const g of done) if (g.week === w && g.hs !== g.as) pts.push([S.r.get(key(g.home)) - S.r.get(key(g.away)) + (g.neutral ? 0 : S.hfa), g.hs > g.as]);
    }
    let best = [10, -Infinity];
    for (let s = 4; s <= 24; s += 0.25) {
      let ll = 0;
      for (const [gap, won] of pts) {
        const p = 1 / (1 + Math.exp(-gap / s));
        ll += Math.log(won ? p : 1 - p);
      }
      if (ll > best[1]) best = [s, ll];
    }
    const right = pts.filter(([gap, won]) => gap > 0 === won).length;
    return { r, hfa, scale: best[0], key, right, n: pts.length, ll: pts.length ? -best[1] / pts.length : NaN };
  }
  const winP = (M, home, away, neutral) => 1 / (1 + Math.exp(-((M.r.get(M.key(home)) ?? 0) - (M.r.get(M.key(away)) ?? 0) + (neutral ? 0 : M.hfa)) / M.scale));

  // ---------- the conference races ----------
  function simulate(picks = new Map()) {
    const P = SB.proj;
    const all = [...games.weeks.values()].flat();
    const M = rate(all);
    const T = state.teams;
    const sigma = (M.scale * Math.PI) / Math.sqrt(3); // the logistic's spread as a normal's
    const gauss = (rand) => Math.sqrt(-2 * Math.log(rand() || 1e-12)) * Math.cos(2 * Math.PI * rand());
    // Conference games still to play (title games apart).
    const left = all.filter((g) => g.state !== 'post' && !g.title && T.has(g.home) && T.has(g.away) && T.get(g.home).conf === T.get(g.away).conf);
    const titles = new Map(); // conference -> { fixed: [ids], neutral, done, picked, game }
    for (const g of all.filter((x) => x.title)) {
      const conf = T.get(g.home)?.conf || T.get(g.away)?.conf || state.confs.find((c) => g.title.toLowerCase().includes(c.short.toLowerCase().replace(/ conference$/, '')) || (c.short === 'Mid-American' && /\bMAC\b/.test(g.title)))?.short;
      if (!conf) continue;
      const fixed = [g.home, g.away].filter((id) => T.has(id));
      const real = g.state === 'post' ? (g.hs > g.as ? g.home : g.away) : null;
      // A pick (since Nov 29) settles a title game that hasn't been played.
      const picked = !real && fixed.length === 2 && fixed.includes(picks.get(conf)) ? picks.get(conf) : null;
      titles.set(conf, { fixed, neutral: g.neutral, done: real || picked, picked, game: g });
    }
    const rand = P.rng(P.hash(`${SB.days.today()}|ncaaf`));
    const ids = [...T.keys()];
    const n = ids.length;
    const ix = new Map(ids.map((id, i) => [id, i]));
    const cw = new Map();
    const cl = new Map();
    const reach = new Map();
    const champ = new Map();
    const inc = (m, id) => m.set(id, (m.get(id) || 0) + 1);
    const tb = new Map();
    // Head-to-head this season (conference games played), and this run's.
    const h2h = new Map();
    for (const g of all) if (g.state === 'post' && !g.title && g.hs !== g.as) {
      const w = g.hs > g.as ? g.home : g.away;
      h2h.set(`${g.home}|${g.away}`, w).set(`${g.away}|${g.home}`, w);
    }
    const runH2h = new Map();
    const confs = state.confs.filter((c) => !c.indep);
    const marginOf = (g, r = rand) => {
      const f = g.state === 'in' ? g.left : 1;
      const mean = (M.r.get(g.home) - M.r.get(g.away) + (g.neutral ? 0 : M.hfa)) * f;
      return (g.state === 'in' ? g.hs - g.as : 0) + mean + gauss(r) * sigma * Math.sqrt(f);
    };
    // The playoff (since Nov 29), once each run: the field from that run's
    // champions (the five best-ranked in, then the best-ranked teams left; the
    // rankings as they are today, moved by that run's title games played after
    // them (since Dec 6, seedOrder)), then the bracket, each game from the
    // ratings (first round on the higher seed's campus).
    const ranked = ids.filter((id) => rankOf(id) != null);
    const rating = (id) => M.r.get(id);
    const res = { po: new Float64Array(n), ti: new Float64Array(n) };
    const cfpIn = new Float64Array(n);
    const natl = new Float64Array(n);
    // The bracket's chances, exactly (P.knockout): first round on the higher
    // seed's campus, the rest neutral.
    const ix2 = (id) => ix.get(id);
    const neutral = (a, b) => winP(M, ids[a], ids[b], true);
    const atHome = (a, b) => winP(M, ids[a], ids[b], false);
    // The seeds (team indices, 1 to 12) from the champions and the title results
    // [{ w, l }] that move the rankings; null without a full field.
    function seeded(champs, results) {
      const by = seedOrder(results, rating);
      const auto = champs.slice().sort(by).slice(0, AUTO);
      const inn = new Set(auto);
      for (const id of ranked.slice().sort(by)) if (inn.size < FIELD) inn.add(id);
      return inn.size < FIELD ? null : [...inn].sort(by).map(ix2);
    }
    // The bracket: first round on the higher seed's campus, the rest neutral.
    // pw wraps each game's chance (playoff games already played, or forced).
    const bracket = (s, pw = (f) => f) => {
      const fr = (hi, lo) => [s[hi], s[lo], pw(atHome)];
      return [[[s[3], fr(4, 11)], [s[0], fr(7, 8)]], [[s[2], fr(5, 10)], [s[1], fr(6, 9)]]];
    };
    function finish(champs, results) {
      res.po.fill(0);
      res.ti.fill(0);
      const s = seeded(champs, results);
      if (!s) return res;
      for (const i of s) res.po[i] = 1;
      for (const [i, p] of P.knockout(bracket(s), neutral)) res.ti[i] = p;
      return res;
    }
    // A title game moves the seeds only if it was played after the ranking came out.
    const moves = (g) => !!state.ranks?.date && g.start > state.ranks.date;
    // Stakes: title games set and not settled, each played both ways in every run.
    const slate = [];
    for (const [conf, tg] of titles) if (!tg.done && tg.fixed.length === 2) slate.push({ id: tg.game.id, conf, h: ix.get(tg.game.home), a: ix.get(tg.game.away), home: tg.game.home, away: tg.game.away });
    const st = P.stakes(slate, ['h', 'a'], ['po', 'ti']);
    for (let run = 0; run < P.RUNS; run++) {
      for (const t of T.values()) cw.set(t.id, t.cw), cl.set(t.id, t.cl);
      runH2h.clear();
      for (const g of left) {
        const m = marginOf(g);
        const [w, l] = m > 0 ? [g.home, g.away] : [g.away, g.home];
        cw.set(w, cw.get(w) + 1);
        cl.set(l, cl.get(l) + 1);
        runH2h.set(`${w}|${l}`, w).set(`${l}|${w}`, w);
      }
      for (const t of T.values()) tb.set(t.id, rand());
      const runChamp = new Map(); // conference -> this run's champion
      const runRes = new Map(); // conference -> { w, l }: its title game, if it moves the seeds
      for (const c of confs) {
        // Best conference record; a two-way tie goes to head-to-head (this
        // season's game, or this run's), anything else to a coin flip.
        const net = (t) => cw.get(t.id) - cl.get(t.id);
        const order = (list) => {
          const out = list.slice().sort((a, b) => net(b) - net(a) || tb.get(b.id) - tb.get(a.id));
          for (let i = 0; i + 1 < out.length; i++) {
            const [a, b] = [out[i], out[i + 1]];
            if (net(a) !== net(b) || (out[i + 2] && net(out[i + 2]) === net(a)) || (i > 0 && net(out[i - 1]) === net(a))) continue;
            const w = h2h.get(`${a.id}|${b.id}`) ?? runH2h.get(`${a.id}|${b.id}`);
            if (w === b.id) [out[i], out[i + 1]] = [b, a];
          }
          return out;
        };
        const tg = titles.get(c.short);
        if (!tg) continue;
        if (tg.done) {
          for (const id of tg.fixed) inc(reach, id);
          inc(champ, tg.done);
          runChamp.set(c.short, tg.done);
          if (tg.fixed.length === 2 && moves(tg.game)) runRes.set(c.short, { w: tg.done, l: tg.fixed.find((id) => id !== tg.done) });
          continue;
        }
        const pair = tg.fixed.slice();
        if (pair.length < 2) {
          if (c.divisions.length > 1) {
            for (const d of c.divisions) if (!d.teams.some((t) => pair.includes(t.id))) pair.push(order(d.teams)[0].id);
          } else for (const t of order(c.teams)) if (pair.length < 2 && !pair.includes(t.id)) pair.push(t.id);
        }
        if (pair.length < 2) continue;
        // The better conference record hosts unless it's at a neutral site.
        const [a, b] = order(pair.map((id) => T.get(id)));
        for (const id of pair) inc(reach, id);
        const m = marginOf({ home: a.id, away: b.id, neutral: tg.neutral, state: 'pre' });
        inc(champ, m > 0 ? a.id : b.id);
        runChamp.set(c.short, m > 0 ? a.id : b.id);
        if (moves(tg.game)) runRes.set(c.short, m > 0 ? { w: a.id, l: b.id } : { w: b.id, l: a.id });
      }
      const champs = [...runChamp.values()];
      const results = [...runRes.values()];
      const base = finish(champs, results);
      for (let i = 0; i < n; i++) (cfpIn[i] += base.po[i]), (natl[i] += base.ti[i]);
      slate.forEach((g, j) => {
        const won = runChamp.get(g.conf);
        st.add(j, won === g.home ? 'h' : 'a', base, true);
      });
      slate.forEach((g, j) => {
        const won = runChamp.get(g.conf);
        const other = won === g.home ? g.away : g.home;
        const flipped = [...runRes].map(([conf, r]) => (conf === g.conf ? { w: r.l, l: r.w } : r));
        st.add(j, won === g.home ? 'a' : 'h', finish(champs.map((id) => (id === won ? other : id)), flipped));
      });
    }
    const out = { M, titles, teams: {}, left: left.length, stakes: st.result() };
    // The playoff itself (since Dec 6): once every title game is played the field
    // is set, so the bracket is played out exactly, with the playoff games already
    // played as they went. Each playoff game left is priced both ways: what a win
    // over a loss does to each team's chance of the national title (cWPA's stakes).
    const cfp = games.post.filter((g) => g.cfp && T.has(g.home) && T.has(g.away));
    const setField = !slate.length && [...titles.values()].every((tg) => tg.done && !tg.picked);
    const field0 = setField ? seeded([...titles.values()].map((tg) => tg.done), [...titles.values()].filter((tg) => tg.fixed.length === 2 && moves(tg.game)).map((tg) => ({ w: tg.done, l: tg.fixed.find((id) => id !== tg.done) }))) : null;
    const pairKey = (a, b) => (a < b ? `${a}|${b}` : `${b}|${a}`);
    const played = new Map(cfp.filter((g) => g.state === 'post' && g.hs !== g.as).map((g) => [pairKey(g.home, g.away), g.hs > g.as ? g.home : g.away]));
    // The title chances with each game's result where it's known (or forced).
    const titleIf = (force) => {
      const pw = (f) => (a, b) => {
        const k = pairKey(ids[a], ids[b]);
        const w = force && force.k === k ? force.w : played.get(k);
        return w ? (w === ids[a] ? 1 : 0) : f(a, b);
      };
      return P.knockout(bracket(field0, pw), pw(neutral));
    };
    if (field0) {
      const now = titleIf(null);
      for (let i = 0; i < n; i++) (cfpIn[i] = 0), (natl[i] = 0);
      for (const i of field0) cfpIn[i] = P.RUNS;
      for (const [i, p] of now) natl[i] = p * P.RUNS;
      for (const g of cfp) {
        if (g.state === 'post') continue;
        const [h, a] = [ix.get(g.home), ix.get(g.away)];
        if (!field0.includes(h) || !field0.includes(a)) continue;
        const k = pairKey(g.home, g.away);
        const H = titleIf({ k, w: g.home });
        const A = titleIf({ k, w: g.away });
        const p = winP(M, g.home, g.away, g.neutral);
        out.stakes[g.id] = {
          id: g.id,
          outs: ['h', 'a'],
          levels: ['po', 'ti'],
          cond: { h: { po: [1, 1], ti: [H.get(h) || 0, H.get(a) || 0] }, a: { po: [1, 1], ti: [A.get(h) || 0, A.get(a) || 0] } },
          prior: { h: p, a: 1 - p },
          playoff: true,
        };
      }
    }
    out.playoff = { set: !!field0, seeds: field0 ? field0.map((i) => ids[i]) : null, played };
    for (const t of T.values()) {
      const i = ix.get(t.id);
      out.teams[t.id] = { reach: (reach.get(t.id) || 0) / P.RUNS, champ: (champ.get(t.id) || 0) / P.RUNS, cfp: cfpIn[i] / P.RUNS, title: natl[i] / P.RUNS };
    }
    return out;
  }
  // Picks for the title games (since Nov 29): conference -> the winner picked.
  // In memory only; the projection without picks is kept apart for the stakes.
  const picks = new Map();
  let pickMemo = { key: null, out: null };
  function projected() {
    if (!state.confs || !games.weeks.size) return null;
    const key = `${state.at}|${games.at}`;
    if (memo.key !== key) memo = { key, out: simulate() };
    return memo.out;
  }
  // The projection with the picks in (the page shows this one).
  function shown() {
    const X = projected();
    if (!X || !picks.size) return X;
    const key = `${state.at}|${games.at}|${[...picks].sort().join(',')}`;
    if (pickMemo.key !== key) pickMemo = { key, out: simulate(picks) };
    return pickMemo.out;
  }

  // ---------- the field ----------
  const rankOf = (id) => state.ranks?.ranks?.get(id) ?? null;
  // Title weekend (since Dec 6, TESTS.md C02): the committee re-ranks after the
  // title games, so a title game played after the ranking came out moves its two
  // teams before the field is seeded: the winner up 2.5 places, the loser down
  // 1.5, and 2 more each way when the winner was ranked below the loser. Fit on
  // the committee's last two rankings of 2015-2025; out of sample it cut the seed
  // error from 1.25 places a team to 0.74 and the byes missed from 9 to 5.
  // An unranked team stays unranked (behind every ranked one).
  const RERANK = { win: 2.5, lose: 1.5, upset: 2 };
  // Ids in seed order: the moved rankings, then rank, then rating (unranked).
  function seedOrder(results, rating) {
    const score = new Map();
    for (const { w, l } of results) {
      const [rw, rl] = [rankOf(w), rankOf(l)];
      const upset = rw != null && rl != null && rw > rl ? RERANK.upset : 0;
      if (rw != null) score.set(w, rw - RERANK.win - upset);
      if (rl != null) score.set(l, rl + RERANK.lose + upset);
    }
    const sc = (id) => score.get(id) ?? rankOf(id) ?? 100;
    return (a, b) => sc(a) - sc(b) || (rankOf(a) ?? 100) - (rankOf(b) ?? 100) || (rating(b) ?? 0) - (rating(a) ?? 0);
  }
  // The title results that move the seeds in the bracket shown: the games played
  // (Projected: each title game's likelier winner) after the ranking came out.
  function shownResults(X, how) {
    const out = [];
    for (const [, tg] of X.titles) {
      if (tg.fixed.length < 2 || !state.ranks?.date || !(tg.game.start > state.ranks.date)) continue;
      const w = tg.done || (how === 'projected' ? tg.fixed.slice().sort((a, b) => X.teams[b].champ - X.teams[a].champ)[0] : null);
      if (w) out.push({ w, l: tg.fixed.find((id) => id !== w) });
    }
    return out;
  }
  function field(X, how) {
    const order = seedOrder(shownResults(X, how), (id) => X.M.r.get(id));
    const byRank = () => (a, b) => order(a.id, b.id);
    const champs = state.confs
      .filter((c) => !c.indep)
      .map((c) => {
        if (how === 'projected') return c.teams.slice().sort((a, b) => X.teams[b.id].champ - X.teams[a.id].champ)[0];
        const done = X.titles.get(c.short)?.done;
        if (done) return state.teams.get(done);
        return c.teams.slice().sort((a, b) => a.seed - b.seed || b.cw - b.cl - (a.cw - a.cl) || (X.M.r.get(b.id) ?? 0) - (X.M.r.get(a.id) ?? 0))[0];
      })
      .filter(Boolean);
    const auto = champs.slice().sort(byRank(X)).slice(0, AUTO);
    const ids = new Set(auto.map((t) => t.id));
    const rest = [...state.teams.values()].filter((t) => !ids.has(t.id) && rankOf(t.id) != null).sort(byRank(X));
    for (const t of rest) if (ids.size < FIELD) ids.add(t.id);
    const teams = [...ids].map((id) => state.teams.get(id)).sort(byRank(X));
    return { teams, champs: new Set(champs.map((t) => t.id)), auto: new Set(auto.map((t) => t.id)), byRank };
  }
  function bracketHTML(X) {
    const F = field(X, mode);
    if (F.teams.length < FIELD) return '<p class="st-note">The field appears once the rankings are in.</p>';
    const seedOf = new Map(F.teams.map((t, i) => [t.id, i + 1]));
    const pct0 = (x) => `${Math.round(x * 100)}%`;
    const line = (t, p, won) => `<div class="br-team${won ? ' won' : ''}"${SB.drawers ? SB.drawers.team('ncaaf', t) : ''}><i>${seedOf.get(t.id)}</i>${t.logo ? `<img src="${esc(t.logo)}" alt="" loading="lazy">` : ''}<b>${esc(t.abbr)}</b><span>${t.w}-${t.l}${F.champs.has(t.id) ? ' ★' : ''}</span><em>${pct0(p)}</em></div>`;
    // hi hosts in the first round; neutral after.
    // A playoff game already played (since Dec 6) shows its winner.
    const game = (hi, lo, neutral, note = '') => {
      const done = X.playoff?.played?.get(hi.id < lo.id ? `${hi.id}|${lo.id}` : `${lo.id}|${hi.id}`);
      const p = done ? +(done === hi.id) : winP(X.M, hi.id, lo.id, neutral);
      return { html: `<div class="br-match">${line(hi, p, p >= 0.5)}${line(lo, 1 - p, p < 0.5)}${note ? `<small>${esc(note)}</small>` : ''}</div>`, winner: p >= 0.5 ? hi : lo };
    };
    const s = (n) => F.teams[n - 1];
    const fr = [game(s(5), s(12), false, 'At 5'), game(s(8), s(9), false, 'At 8'), game(s(6), s(11), false, 'At 6'), game(s(7), s(10), false, 'At 7')];
    const lowerSeed = (a, b) => (seedOf.get(a.id) < seedOf.get(b.id) ? [a, b] : [b, a]);
    const qf = [game(s(4), fr[0].winner, true), game(s(1), fr[1].winner, true), game(s(3), fr[2].winner, true), game(s(2), fr[3].winner, true)];
    const sf = [game(...lowerSeed(qf[0].winner, qf[1].winner), true), game(...lowerSeed(qf[2].winner, qf[3].winner), true)];
    const fin = game(...lowerSeed(sf[0].winner, sf[1].winner), true);
    const col = (title, items) => `<div class="br-col"><h4>${title}</h4><div class="br-list">${items.map((x) => x.html).join('')}</div></div>`;
    const seg = `<div class="seg st-brmode" role="group" aria-label="Conference champions">${[
      ['current', 'Current leaders'],
      ['projected', 'Projected champions'],
    ]
      .map(([k, label]) => `<button type="button" data-cfbmode="${k}" class="${mode === k ? 'on' : ''}" aria-pressed="${mode === k}">${label}</button>`)
      .join('')}</div>`;
    const out = [...state.teams.values()].filter((t) => rankOf(t.id) != null && !seedOf.has(t.id)).sort(F.byRank()).slice(0, 4);
    const src = state.ranks?.seeds ? 'the committee’s bracket' : state.ranks?.source === 'CFP' ? 'the committee’s rankings' : 'the AP poll (the committee hasn’t ranked yet)';
    const moved = shownResults(X, mode).length;
    if (X.playoff?.set) return `<div class="st-brhead"><h3 class="ptable-sub st-sub">The bracket <small>the committee’s seeds; a game played shows its winner, one to come its favorite</small></h3></div>
      <div class="bracket cfb-bracket"><section class="br-conf"><div class="br-grid">
        ${col('First round', fr)}${col('Quarterfinals', qf)}${col('Semifinals', sf)}${col('Final', [fin])}
      </div></section></div>`;
    return `<div class="st-brhead"><h3 class="ptable-sub st-sub">The playoff field <small>${mode === 'projected' ? 'with each conference’s most likely champion' : 'if the season ended today'}${picks.size ? ` · with your ${picks.size === 1 ? 'pick' : `${picks.size} picks`}` : ''}</small></h3>${seg}</div>
      <div class="bracket cfb-bracket"><section class="br-conf"><div class="br-grid">
        ${col('First round', fr)}${col('Quarterfinals', qf)}${col('Semifinals', sf)}${col('Final', [fin])}
      </div></section></div>
      <p class="st-note">★ conference champion (${mode === 'projected' ? 'projected' : 'today’s leader'}). Seeds by ${src}; the five best-ranked champions are in (a champion outside the Top 25 placed by our rating: our guess at the committee’s order), then the best-ranked teams left. ${out.length ? `First ones out: ${out.map((t) => `${rankOf(t.id)} ${esc(t.short)}`).join(', ')}. ` : ''}${moved ? `Title games played after the ranking move the seeds as the committee tends to: the winner up 2.5 places, the loser down 1.5, 2 more each way for an upset (${moved === 1 ? 'one game' : `${moved} games`} here). ` : ''}Each game's chance is from the ratings below; first-round games are on the higher seed's campus, the rest neutral, and the favorite moves on (a game played shows its winner). The committee re-ranks every week, so a loss in the regular season moves a team more than this shows.</p>`;
  }

  // ---------- drawing ----------
  const sign1 = (x) => (Number.isFinite(x) ? `${x > 0 ? '+' : x < 0 ? '−' : ''}${Math.abs(x).toFixed(1)}` : '–');
  const teamCell = (t) => `<span class="st-team">${t.logo ? `<img src="${esc(t.logo)}" alt="" loading="lazy">` : ''}<b>${esc(t.short)}</b></span>`;
  // This week's game for a team (the latest unfinished, or the latest played this week).
  function weekGame(id) {
    const now = Date.now();
    let best = null;
    // Once the field is set (since Dec 8): the team's bowl or playoff game, the
    // next one to play (or the last one played).
    if (projected()?.playoff?.set) {
      const mine = games.post.filter((g) => g.home === id || g.away === id).sort((a, b) => a.start - b.start);
      return mine.find((g) => g.state !== 'post') || mine[mine.length - 1] || null;
    }
    for (const list of games.weeks.values())
      for (const g of list) {
        if (g.home !== id && g.away !== id) continue;
        if (g.start < now - 4 * 864e5 || g.start > now + 6 * 864e5) continue;
        if (!best || g.start < best.start) best = g;
      }
    return best;
  }
  function gameCell(X, t) {
    const g = weekGame(t.id);
    if (!g) return '<td class="cfb-next"><small>—</small></td>';
    const home = g.home === t.id;
    const opp = state.teams.get(home ? g.away : g.home);
    // A postseason spot ESPN hasn't filled (a bye's quarterfinal) is TBD, not an FCS team.
    const tbd = !opp && g.bowl != null && !/^\d+$/.test(home ? g.away : g.home);
    const oppName = opp ? `${rankOf(opp.id) ? `${rankOf(opp.id)} ` : ''}${opp.short}` : tbd ? 'TBD' : 'FCS';
    const when = g.bowl != null && g.state === 'pre' ? ` · ${new Date(g.start).toLocaleDateString([], { month: 'short', day: 'numeric' })}` : '';
    const vs = `${g.neutral ? 'vs' : home ? 'vs' : 'at'} ${esc(oppName)}${g.bowl != null ? `<i class="cfb-what${g.cfp ? ' cfp' : ''}" title="${esc(g.note)}">${esc(g.cfp ? g.round : 'Bowl')}</i>` : ''}${when}`;
    if (g.state === 'post') {
      const [me, them] = home ? [g.hs, g.as] : [g.as, g.hs];
      return `<td class="cfb-next"><b class="${me > them ? 'pos' : 'neg'}">${me > them ? 'W' : 'L'} ${me}-${them}</b> <small>${vs}</small></td>`;
    }
    if (tbd) return `<td class="cfb-next"><small>${vs}</small></td>`;
    const p = winP(X.M, g.home, g.away, g.neutral);
    const mine = home ? p : 1 - p;
    const live = g.state === 'in' ? `<b>${home ? g.hs : g.as}-${home ? g.as : g.hs}</b> ` : '';
    return `<td class="cfb-next">${live}<small>${vs}${g.state === 'in' ? ' · live' : ''}</small> <em title="Chance to win before kickoff, from the ratings">${Math.round(mine * 100)}%</em></td>`;
  }
  function top25HTML(X) {
    const list = [...state.teams.values()].filter((t) => rankOf(t.id) != null).sort((a, b) => rankOf(a.id) - rankOf(b.id));
    if (!list.length) return '';
    const P = SB.proj;
    const rows = list
      .map((t) => {
        const x = X.teams[t.id];
        return `<tr${SB.drawers ? SB.drawers.team('ncaaf', t) : ''} tabindex="0"><td class="rk">${rankOf(t.id)}</td><td>${teamCell(t)}</td><td class="num">${t.w}-${t.l}</td><td>${esc(t.conf)}</td><td class="num">${t.cw}-${t.cl}</td>
          <td class="num">${sign1(X.M.r.get(t.id))}</td>
          <td class="num st-odds" style="--p:${x.reach.toFixed(3)}">${x.reach || X.titles.has(t.conf) ? P.pct(x.reach) : '–'}</td>
          <td class="num st-odds${x.champ >= 0.5 ? ' pos' : ''}" style="--p:${x.champ.toFixed(3)}">${X.titles.has(t.conf) ? P.pct(x.champ) : '–'}</td>
          <td class="num st-odds${x.cfp >= 0.5 ? ' pos' : ''}" style="--p:${x.cfp.toFixed(3)}">${P.pct(x.cfp)}</td>
          <td class="num st-odds" style="--p:${Math.min(1, x.title * 3).toFixed(3)}">${P.pct(x.title)}</td>
          ${gameCell(X, t)}</tr>`;
      })
      .join('');
    const name = state.ranks?.source === 'CFP' ? 'CFP rankings' : 'AP poll';
    return `<h3 class="ptable-sub st-sub">${esc(state.ranks?.name || name)}</h3>
      <div class="ptable-wrap"><table class="ptable st-table cfb-table"><thead><tr>
        <th>#</th><th>Team</th><th class="num">W-L</th><th>Conf</th><th class="num" title="Conference record">Conf W-L</th>
        <th class="num" title="Points better than an average FBS team on a neutral field">Rating</th>
        <th class="num" title="Chance of playing in the conference title game">Title game</th>
        <th class="num" title="Chance of winning the conference">Champion</th>
        <th class="num" title="Chance of making the playoff: the field rebuilt from each run's conference champions, with today's rankings">Playoff</th>
        <th class="num" title="Chance of winning the national title: the playoff played out in each run">Title</th>
        <th title="${X.playoff?.set ? 'Its bowl or playoff game (the next one; once played, the result), and the chance to win it before kickoff' : 'This week’s game, and the chance to win it before kickoff'}">${X.playoff?.set ? 'Postseason' : 'This week'}</th>
      </tr></thead><tbody>${rows}</tbody></table></div>`;
  }
  // The title games, to pick (since Nov 29). Each side: its chance to win, and
  // its chance of the playoff if it wins and if it loses (the stakes).
  function picksHTML(X) {
    const P = SB.proj;
    const base = projected();
    const list = [...X.titles.entries()].filter(([, tg]) => tg.fixed.length === 2).sort((a, b) => a[1].game.start - b[1].game.start);
    if (!list.length) return '';
    const card = ([conf, tg]) => {
      const g = tg.game;
      const real = g.state === 'post';
      const S = X.stakes[g.id] || base?.stakes[g.id];
      const side = (id, k) => {
        const t = state.teams.get(id);
        const pw = winP(X.M, g.home, g.away, g.neutral);
        const p = k === 0 ? pw : 1 - pw;
        const won = real ? (g.hs > g.as ? g.home : g.away) === id : tg.picked === id;
        const [win, lose] = S ? [S.cond[k === 0 ? 'h' : 'a'].po[k], S.cond[k === 0 ? 'a' : 'h'].po[k]] : [NaN, NaN];
        const stake = S ? `<small title="Chance of making the playoff if ${esc(t.short)} wins this game, and if it loses">Playoff ${P.pct(win)} · ${P.pct(lose)}</small>` : '';
        const score = real ? `<em>${k === 0 ? g.hs : g.as}</em>` : `<em>${Math.round(p * 100)}%</em>`;
        return `<button type="button" class="cfb-side${won ? ' on' : ''}${real && !won ? ' out' : ''}" data-cfbpick="${esc(conf)}|${esc(id)}"${real ? ' disabled' : ''} aria-pressed="${won}">
          ${t.logo ? `<img src="${esc(t.logo)}" alt="" loading="lazy">` : ''}<b>${rankOf(id) ? `<small>${rankOf(id)}</small> ` : ''}${esc(t.short)}</b>${score}${stake}</button>`;
      };
      const day = new Date(g.start).toLocaleDateString([], { weekday: 'short', month: 'short', day: 'numeric' });
      return `<section class="cfb-pick"><h4>${esc(conf)} <small>${real ? 'final' : tg.picked ? 'picked' : esc(day)}</small></h4>${side(g.home, 0)}${side(g.away, 1)}</section>`;
    };
    return `<div class="st-brhead"><h3 class="ptable-sub st-sub">Title games <small>pick the winners to see the field change</small></h3>${picks.size ? '<button type="button" class="cfb-clear" data-cfbclear>Clear picks</button>' : ''}</div>
      <div class="cfb-picks">${list.map(card).join('')}</div>
      <p class="st-note">Click a team to make it the champion (again to undo); the bracket, the races and the playoff odds below re-run with it. Under each team: its chance before kickoff, then its chance of making the playoff if it wins and if it loses. The rankings stay as they are today, so only the automatic bids move; the committee's next ranking can move teams more.</p>`;
  }
  function racesHTML(X) {
    const P = SB.proj;
    const confs = state.confs.filter((c) => !c.indep && X.titles.has(c.short));
    const card = (c) => {
      const list = c.teams
        .slice()
        .sort((a, b) => X.teams[b.id].champ - X.teams[a.id].champ || X.teams[b.id].reach - X.teams[a.id].reach || a.seed - b.seed)
        .filter((t, i) => i < 3 || X.teams[t.id].reach >= 0.005)
        .slice(0, 6);
      const tg = X.titles.get(c.short);
      return `<section class="cfb-race"><h4>${esc(c.short)}${tg?.done ? ' <small>decided</small>' : tg?.fixed.length === 2 ? ' <small>title game set</small>' : ''}</h4>
        <table class="ptable st-table"><thead><tr><th>Team</th><th class="num">Conf</th><th class="num" title="Chance of playing in the title game">Game</th><th class="num" title="Chance of winning the conference">Champ</th></tr></thead><tbody>
        ${list
          .map((t) => {
            const x = X.teams[t.id];
            return `<tr${SB.drawers ? SB.drawers.team('ncaaf', t) : ''} tabindex="0"><td>${rankOf(t.id) ? `<small class="rk">${rankOf(t.id)}</small> ` : ''}${teamCell(t)}</td><td class="num">${t.cw}-${t.cl}</td><td class="num st-odds" style="--p:${x.reach.toFixed(3)}">${P.pct(x.reach)}</td><td class="num st-odds${x.champ >= 0.5 ? ' pos' : ''}" style="--p:${x.champ.toFixed(3)}">${P.pct(x.champ)}</td></tr>`;
          })
          .join('')}</tbody></table></section>`;
    };
    return `<h3 class="ptable-sub st-sub">Conference races <small>${P.RUNS.toLocaleString()} runs of the ${X.left} conference games left and the title games</small></h3><div class="cfb-races">${confs.map(card).join('')}</div>`;
  }
  // ---------- the postseason, week by week (since Dec 8) ----------
  // Weeks run Tuesday to Monday (college football's), in local time.
  let postWeek = null; // the week shown (its Tuesday, ms); null: this week
  const tuesday = (t) => {
    const d = new Date(t);
    d.setHours(0, 0, 0, 0);
    d.setDate(d.getDate() - ((d.getDay() + 5) % 7));
    return +d;
  };
  function postWeeks() {
    const weeks = new Map();
    for (const g of games.post.slice().sort((a, b) => a.start - b.start)) {
      const k = tuesday(g.start);
      if (!weeks.has(k)) weeks.set(k, []);
      weeks.get(k).push(g);
    }
    return weeks;
  }
  // This week: the one with today in it, or the next one with games (bowl season
  // starts mid-December), or past the last, the last.
  function thisPostWeek(keys) {
    const now = tuesday(Date.now());
    return keys.find((k) => k >= now) ?? keys[keys.length - 1];
  }
  function postWeekHTML(X) {
    const weeks = postWeeks();
    const keys = [...weeks.keys()];
    if (!keys.length) return '';
    const cur = thisPostWeek(keys);
    const k = keys.includes(postWeek) ? postWeek : cur;
    const i = keys.indexOf(k);
    const list = weeks.get(k);
    const P = SB.proj;
    const day = (t, opts = { weekday: 'short', month: 'short', day: 'numeric' }) => new Date(t).toLocaleDateString([], opts);
    const end = new Date(k);
    end.setDate(end.getDate() + 6);
    const seedOf = new Map((X.playoff.seeds || []).map((id, n) => [id, n + 1]));
    const team = (id) => state.teams.get(id);
    const label = (id) => {
      const t = team(id);
      if (!t) return '<b>TBD</b>';
      return `${t.logo ? `<img src="${esc(t.logo)}" alt="" loading="lazy">` : ''}<b>${rankOf(id) && !seedOf.has(id) ? `<small>${rankOf(id)}</small> ` : ''}${esc(t.short)}</b>`;
    };
    // A game's two sides: before it, each team's chance; during, the score; after, the result.
    const sides = (g, extra = () => '') =>
      [g.away, g.home]
        .map((id) => {
          const home = id === g.home;
          const known = team(g.home) && team(g.away);
          const p = known ? winP(X.M, g.home, g.away, g.neutral) : NaN;
          const mine = home ? p : 1 - p;
          const won = g.state === 'post' && (home ? g.hs > g.as : g.as > g.hs);
          const right = g.state === 'pre' ? (known ? `${Math.round(mine * 100)}%` : '') : home ? g.hs : g.as;
          return `<div class="br-team${won || (g.state === 'pre' && mine > 0.5) ? ' won' : ''}"${team(id) && SB.drawers ? SB.drawers.team('ncaaf', team(id)) : ''}><i>${seedOf.get(id) || ''}</i>${label(id)}<span>${team(id) ? `${team(id).w}-${team(id).l}` : ''}</span><em>${right}</em></div>${extra(id, home)}`;
        })
        .join('');
    const status = (g) => (g.state === 'post' ? 'final' : g.state === 'in' ? 'live' : `${day(g.start)} · ${new Date(g.start).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}`);
    // Playoff games: their round and bowl, and what each team's title chance is if it wins and if it loses.
    const cfp = list.filter((g) => g.cfp);
    const cfpCard = (g) => {
      const S = X.stakes[g.id];
      const stake = (id, home) => {
        if (!S || g.state === 'post') return '';
        const k2 = home ? 0 : 1;
        const [win, lose] = [S.cond[home ? 'h' : 'a'].ti[k2], S.cond[home ? 'a' : 'h'].ti[k2]];
        return `<small class="cfb-stake" title="Chance of winning the national title if ${esc(team(id)?.short || '')} wins this game, and if it loses">Title ${P.pct(win)} with a win · ${lose > 0 ? `${P.pct(lose)} with a loss` : 'out with a loss'}</small>`;
      };
      return `<section class="br-match cfb-pmatch"><h4>${esc(g.round)}${g.bowl ? ` <small>${esc(g.bowl)}</small>` : ''}</h4>${sides(g, stake)}<small>${esc(status(g))}${g.round === 'First round' ? ' · on the higher seed’s campus' : ''}</small></section>`;
    };
    // Bowls: nothing riding on them beyond the game.
    const bowls = list.filter((g) => !g.cfp);
    const bowlCard = (g) => `<section class="br-match cfb-bmatch"><h4>${esc(g.bowl)}</h4>${sides(g)}<small>${esc(status(g))}</small></section>`;
    const nav = (d, text, aria) => `<button type="button" data-cfbweek="${d}" aria-label="${aria}"${keys[i + d] == null ? ' disabled' : ''}>${text}</button>`;
    return `<div class="st-brhead"><h3 class="ptable-sub st-sub">${k !== cur ? 'Week' : k === tuesday(Date.now()) ? 'This week' : 'Next up'} <small>${day(k, { month: 'short', day: 'numeric' })}–${day(+end, { month: 'short', day: 'numeric' })} · postseason week ${i + 1} of ${keys.length} · ${[cfp.length && `${cfp.length} playoff game${cfp.length === 1 ? '' : 's'}`, bowls.length && `${bowls.length} bowl${bowls.length === 1 ? '' : 's'}`].filter(Boolean).join(', ')}</small></h3>
        <div class="seg cfb-weeknav" role="group" aria-label="Postseason week">${nav(-1, '‹', 'Previous week')}${k !== cur ? '<button type="button" data-cfbweek="0">This week</button>' : ''}${nav(1, '›', 'Next week')}</div></div>
      ${cfp.length ? `<h4 class="cfb-grp cfp">College Football Playoff</h4><div class="cfb-pgames">${cfp.map(cfpCard).join('')}</div>` : ''}
      ${bowls.length ? `<h4 class="cfb-grp">Bowls</h4><div class="cfb-pgames">${bowls.map(bowlCard).join('')}</div>` : ''}
      <p class="st-note">Playoff games (seeds beside the teams) decide the national title: under each team, its chance of the title if it wins and if it loses, from the bracket played out with the ratings. Bowls are exhibitions: the chance is to win the game, and nothing else rides on it (the board gives them no stakes). Rankings beside bowl teams are the committee’s seeds 1–12, then the AP poll. TBD: ESPN hasn’t filled the spot yet.</p>`;
  }

  function html(sportSeg) {
    if (!state.loading && Date.now() - state.at > FRESH_MS) loadStandings();
    loadGames();
    const X = shown();
    let body;
    if (state.error && !state.confs) body = `<p class="st-note">${esc(state.error)}</p>`;
    else if (!X) body = `<p class="st-note">${games.error ? esc(games.error) : 'Reading the season…'}</p>`;
    // Once every title game is played (since Dec 8) the page runs week by week
    // through the postseason: the week's playoff games and bowls, the bracket, the
    // Top 25. The title-game picks and the conference races are done.
    else if (X.playoff?.set) body = `${postWeekHTML(X)}${bracketHTML(X)}${top25HTML(X)}`;
    else body = `${picksHTML(X)}${bracketHTML(X)}${top25HTML(X)}${racesHTML(X)}`;
    return `<div class="players-head st-head">
        <div><h2>Standings</h2><p>College football${state.ranks?.name ? ` · ${esc(state.ranks.name)}` : ''}</p></div>
        ${sportSeg}
      </div>
      ${body}
      ${X ? `<p class="players-note st-note"><b>Rating</b>: points better than an average FBS team on a neutral field, from every game's margin this season (capped at ${CAP}), with the home edge fit alongside (${X.M.hfa.toFixed(1)} points this season); FCS opponents count as one team. A game's chance comes from the rating gap, its spread fit out of sample (from week 5 on, each week's games predicted from the weeks before: ${X.M.right} of ${X.M.n} winners, ${Math.round((100 * X.M.right) / Math.max(1, X.M.n))}%). <b>Title game</b> and <b>Champion</b>: the conference games left and the title games played out ${SB.proj.RUNS.toLocaleString()} times; a game being played now keeps its score. Title game spots ESPN has filled are kept; an open spot goes to the best conference record in that run; a two-way tie goes to head-to-head, anything else to a coin flip (the real tiebreakers go further). <b>Playoff</b> and <b>Title</b>: in each run the field is rebuilt from that run's champions (the rankings as they are today) and the playoff is played out. It knows nothing about injuries or quarterbacks.</p>` : ''}`;
  }
  function click(e) {
    const pk = e.target.closest('[data-cfbpick]');
    if (pk && !pk.disabled) {
      const [conf, id] = pk.dataset.cfbpick.split('|');
      if (picks.get(conf) === id) picks.delete(conf);
      else picks.set(conf, id);
      return true;
    }
    if (e.target.closest('[data-cfbclear]')) {
      picks.clear();
      return true;
    }
    const wk = e.target.closest('[data-cfbweek]');
    if (wk && !wk.disabled) {
      const keys = [...postWeeks().keys()];
      const d = +wk.dataset.cfbweek;
      const at = keys.indexOf(keys.includes(postWeek) ? postWeek : thisPostWeek(keys));
      postWeek = d === 0 ? null : keys[at + d] ?? postWeek;
      return true;
    }
    const m = e.target.closest('[data-cfbmode]');
    if (m) {
      mode = m.dataset.cfbmode;
      return true;
    }
    return false;
  }

  // Load without the page open, for the stakes (js/stakes.js).
  function ensure() {
    if (!state.loading && Date.now() - state.at > FRESH_MS) loadStandings();
    loadGames();
  }

  SB.cfbStandings = { html, click, projected, ensure };
})();
