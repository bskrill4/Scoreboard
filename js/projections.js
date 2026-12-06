// Shared pieces for the Standings projections (since Nov 28): the Premier
// League (js/standings-epl.js), the NHL (js/standings-nhl.js) and college
// football (js/standings-cfb.js). The NBA's projection (js/standings.js) has its
// own model (the pick model) and keeps its own copies of rng and hash.
//
//  - rng(seed): mulberry32, a small seeded random number generator, so a
//    projection holds still across reloads on the same day.
//  - poisson(rand, mu): one Poisson draw (Knuth's method; fine for the low
//    means of soccer and hockey).
//  - goalRatings(teams, opts): attack and defense from goals for and against
//    a game, each pulled toward the league average by `shrink` games. A team's
//    expected goals against an opponent: league average × its attack × the
//    opponent's defense (× home edge). The classic independent-Poisson model.
//  - pct(x), range(sorted): formatting and the 10th-90th percentile spread.
//  - bestOf(rand, games, pHi, pLo): one best-of series played out (the better
//    seed home in games 1, 2, 5 and 7 of seven); true when the better seed wins.
//    seriesP: the same series' chance, exactly.
//  - knockout(node, pWin): a bracket's chances, exactly (see below).
//  - Stakes (since Nov 29): what one of today's games is worth to each team's
//    season. In every run of a projection, each of today's games is played
//    once per outcome (home win, away win, and a draw where there are draws)
//    with everything else in that run left as drawn, the bracket too (common
//    random numbers), so the difference between outcomes is the game's own and
//    not run-to-run noise. A team's chance of each level (the playoffs, the
//    title) given each outcome comes out of it; js/stakes.js turns those into
//    WPA, pWPA and cWPA.
// Everything is kept in memory only.
(function () {
  const SB = (window.SB = window.SB || {});

  const rng = (seed) => () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const hash = (str) => [...String(str)].reduce((h, c) => (Math.imul(h, 31) + c.charCodeAt(0)) | 0, 7);

  function poisson(rand, mu) {
    const L = Math.exp(-mu);
    let k = 0;
    let p = rand();
    while (p > L) {
      k++;
      p *= rand();
    }
    return k;
  }

  // teams: [{ id, gp, gf, ga }]. Returns { avg, rate: Map(id -> { att, def }) }.
  function goalRatings(teams, { shrink = 6 } = {}) {
    const gp = teams.reduce((s, t) => s + t.gp, 0);
    const avg = gp ? teams.reduce((s, t) => s + t.gf, 0) / gp : 1.4;
    const rate = new Map();
    for (const t of teams) {
      const att = (t.gf + avg * shrink) / ((t.gp + shrink) * avg);
      const def = (t.ga + avg * shrink) / ((t.gp + shrink) * avg);
      rate.set(String(t.id), { att, def });
    }
    return { avg, rate };
  }
  // Expected goals for each side: [home, away]. edge: the home side's multiplier
  // (the away side's is its inverse).
  function expGoals(R, home, away, edge = 1) {
    const h = R.rate.get(String(home)) || { att: 1, def: 1 };
    const a = R.rate.get(String(away)) || { att: 1, def: 1 };
    return [R.avg * h.att * a.def * edge, (R.avg * a.att * h.def) / edge];
  }

  const pct = (x) => (!Number.isFinite(x) ? '–' : x >= 0.995 && x < 1 ? '>99%' : x > 0 && x < 0.005 ? '<1%' : `${Math.round(x * 100)}%`);
  const range = (sorted) => [sorted[Math.floor(sorted.length * 0.1)], sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * 0.9))]];
  // The months from this one through `endMonth` (0-11) of the season's end year.
  function monthsTo(endMonth, now = new Date()) {
    const endYear = now.getMonth() > endMonth + 1 ? now.getFullYear() + 1 : now.getFullYear();
    const out = [];
    for (let d = new Date(now.getFullYear(), now.getMonth(), 1); d <= new Date(endYear, endMonth, 28); d = new Date(d.getFullYear(), d.getMonth() + 1, 1))
      out.push(SB.days.ymd(d).slice(0, 6));
    return out;
  }

  function bestOf(rand, games, pHi, pLo) {
    const need = (games + 1) / 2;
    const home = games === 7 ? [1, 1, 0, 0, 1, 0, 1] : games === 5 ? [1, 1, 0, 0, 1] : [1, 0, 1];
    let a = 0;
    let b = 0;
    for (let g = 0; a < need && b < need; g++) rand() < (home[g] ? pHi : pLo) ? a++ : b++;
    return a === need;
  }

  // Stakes: `slate` is today's games [{ id, h, a }] (h, a: team indices) and
  // `outs` the outcomes played ('h', 'a', and 'd' where draws count). For each
  // run: stakes.play(run, apply) calls apply(j, outcome) for every game and
  // outcome, which finishes the run that way and returns { [level]: Uint8Array
  // (1 if the team got there) }; the totals for the game's two teams are kept.
  function stakes(slate, outs, levels) {
    const acc = slate.map(() => Object.fromEntries(outs.map((o) => [o, { n: 0, drawn: 0, ...Object.fromEntries(levels.map((l) => [l, [0, 0]])) }])));
    return {
      // drawn: this is how the run itself went (counts toward the model's own chance of each outcome).
      add(j, o, res, drawn = false) {
        const g = slate[j];
        const x = acc[j][o];
        x.n++;
        if (drawn) x.drawn++;
        for (const l of levels) {
          x[l][0] += res[l][g.h];
          x[l][1] += res[l][g.a];
        }
      },
      // { id: { id, outs, levels, cond: { h: { po: [home, away], ... }, a, d }, prior: { h, a, d } } }
      // cond: each level's chance for the home and away team given the outcome;
      // prior: how often the projection itself had each outcome.
      result() {
        const out = {};
        slate.forEach((g, j) => {
          const cond = {};
          const prior = {};
          const runs = outs.reduce((s2, o) => s2 + acc[j][o].drawn, 0);
          for (const o of outs) {
            const x = acc[j][o];
            cond[o] = Object.fromEntries(levels.map((l) => [l, x[l].map((v) => (x.n ? v / x.n : NaN))]));
            prior[o] = runs ? x.drawn / runs : NaN;
          }
          out[g.id] = { id: g.id, outs, levels, cond, prior };
        });
        return out;
      },
    };
  }

  // A best-of series' chance, exactly: pHi the better seed's chance at home,
  // pLo away (home in games 1, 2, 5 and 7 of seven).
  function seriesP(games, pHi, pLo) {
    const need = (games + 1) / 2;
    const home = games === 7 ? [1, 1, 0, 0, 1, 0, 1] : games === 5 ? [1, 1, 0, 0, 1] : [1, 0, 1];
    let dist = new Map([[0, 1]]); // key a * 8 + b
    let win = 0;
    for (let g = 0; g < games; g++) {
      const p = home[g] ? pHi : pLo;
      const next = new Map();
      for (const [key, pr] of dist) {
        const a = key >> 3;
        const b = key & 7;
        if (a + 1 === need) win += pr * p;
        else next.set(key + 8, (next.get(key + 8) || 0) + pr * p);
        if (b + 1 < need) next.set(key + 1, (next.get(key + 1) || 0) + pr * (1 - p));
      }
      dist = next;
    }
    return win;
  }
  // A knockout bracket's chances, exactly (since Nov 29): a node is a team
  // (a number), a Map of teams to chances (a slot not settled yet, like a
  // play-in), or [left, right, pWin?]: the match between the two sides'
  // winners, pWin(a, b) the chance a beats b (or the bracket's own). Returns a
  // Map of each team's chance of winning the node. The projections use this for
  // the playoffs instead of playing them out, so each run's title odds carry no
  // bracket luck of their own (the stakes compare runs that differ in one game).
  function knockout(node, pWin) {
    if (typeof node === 'number') return new Map([[node, 1]]);
    if (node instanceof Map) return node;
    const [l, r, own] = node;
    const f = own || pWin;
    const L = knockout(l, pWin);
    const R = knockout(r, pWin);
    const out = new Map();
    for (const [a, pa] of L)
      for (const [b, pb] of R) {
        if (!pa || !pb) continue;
        const p = f(a, b);
        out.set(a, (out.get(a) || 0) + pa * pb * p);
        out.set(b, (out.get(b) || 0) + pa * pb * (1 - p));
      }
    return out;
  }

  // Ratings from scoring margins (since Nov 29, the NFL; college football keeps
  // its own copy with FCS teams): points better than an average team on a
  // neutral field, least squares on margins capped at `cap`, `ridge` games of
  // pull toward average, the home edge fit alongside. The win chance is
  // logistic in the rating gap; its spread is fit out of sample (from week
  // `from` on, each week's games predicted from ratings solved on the weeks
  // before it). games: [{ week, home, away, hs, as, neutral }] (finished).
  // Returns { r: Map(id -> rating), hfa, scale, right, n, winP(home, away, neutral) }.
  function marginRatings(games, ids, { cap = 24, ridge = 3, from = 4 } = {}) {
    const solve = (done) => {
      const r = new Map(ids.map((id) => [id, 0]));
      let hfa = 2;
      const margin = (g) => Math.max(-cap, Math.min(cap, g.hs - g.as));
      for (let it = 0; it < 100; it++) {
        const sum = new Map();
        const cnt = new Map();
        let hs = 0;
        let hn = 0;
        for (const g of done) {
          if (!r.has(g.home) || !r.has(g.away)) continue;
          const edge = g.neutral ? 0 : hfa;
          const m = margin(g);
          sum.set(g.home, (sum.get(g.home) || 0) + m - edge + r.get(g.away));
          cnt.set(g.home, (cnt.get(g.home) || 0) + 1);
          sum.set(g.away, (sum.get(g.away) || 0) - m + edge + r.get(g.home));
          cnt.set(g.away, (cnt.get(g.away) || 0) + 1);
          if (!g.neutral) (hs += m - (r.get(g.home) - r.get(g.away))), hn++;
        }
        for (const id of ids) r.set(id, (sum.get(id) || 0) / ((cnt.get(id) || 0) + ridge));
        const mean = ids.reduce((s, id) => s + r.get(id), 0) / (ids.length || 1);
        for (const id of ids) r.set(id, r.get(id) - mean);
        if (hn) hfa = hs / hn;
      }
      return { r, hfa };
    };
    const { r, hfa } = solve(games);
    const pts = [];
    const weeks = [...new Set(games.map((g) => g.week))].sort((a, b) => a - b);
    for (const w of weeks.filter((x) => x >= from)) {
      const S = solve(games.filter((g) => g.week < w));
      for (const g of games) if (g.week === w && g.hs !== g.as) pts.push([(S.r.get(g.home) ?? 0) - (S.r.get(g.away) ?? 0) + (g.neutral ? 0 : S.hfa), g.hs > g.as]);
    }
    let best = [7, -Infinity];
    for (let sc = 3; sc <= 20; sc += 0.25) {
      let ll = 0;
      for (const [gap, won] of pts) {
        const p = 1 / (1 + Math.exp(-gap / sc));
        ll += Math.log(won ? p : 1 - p);
      }
      if (ll > best[1]) best = [sc, ll];
    }
    const scale = best[0];
    const winP = (home, away, neutral) => 1 / (1 + Math.exp(-((r.get(home) ?? 0) - (r.get(away) ?? 0) + (neutral ? 0 : hfa)) / scale));
    return { r, hfa, scale, winP, right: pts.filter(([gap, won]) => gap > 0 === won).length, n: pts.length };
  }
  // The standard normal's cumulative chance (Abramowitz-Stegun 7.1.26).
  function normCdf(z) {
    const t = 1 / (1 + 0.3275911 * Math.abs(z) / Math.SQRT2);
    const y = 1 - ((((1.061405429 * t - 1.453152027) * t + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-(z * z) / 2);
    return z >= 0 ? 0.5 * (1 + y) : 0.5 * (1 - y);
  }
  const gauss = (rand) => Math.sqrt(-2 * Math.log(rand() || 1e-12)) * Math.cos(2 * Math.PI * rand());

  SB.proj = { rng, hash, poisson, goalRatings, expGoals, pct, range, monthsTo, bestOf, seriesP, knockout, stakes, marginRatings, normCdf, gauss, RUNS: 1000 };
})();
