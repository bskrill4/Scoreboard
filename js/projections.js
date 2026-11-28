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

  SB.proj = { rng, hash, poisson, goalRatings, expGoals, pct, range, monthsTo, RUNS: 1000 };
})();
