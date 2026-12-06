// Backtests for the Standings projections (since Nov 29): the Premier League
// (js/standings-epl.js) and the NHL (js/standings-nhl.js). Set up, not run yet
// (TESTS.md, "Projection backtests"). The NBA's projection is the pick model's,
// which has its own backtest (SB.bones.backtest); college football and the
// Champions League are left for later (one rating-based, the other with eight
// matches a club).
//
// How a backtest works: a finished season (ESPN's monthly scoreboards) is cut
// at a date. The table as of that morning is rebuilt from the results before
// it, the matches after it become the fixtures left, and the projection's own
// simulate() runs on them as it would have that morning. Then it's graded
// against how the season really ended:
//  - points: mean absolute error of projected points against final points,
//    beside the naive guess (points a game so far × games in a season);
//  - each yes/no (the title, the Champions League places, relegation; the
//    playoffs, the division, the Cup): Brier score (mean squared error of the
//    chance, lower is better) and log-loss (chances clipped to 0.5%-99.5%),
//    beside the naive guess (1 if the team holds the spot that morning, else 0;
//    the Cup: 1/32 each);
//  - calibration: every chance in ten bands, against how often it happened.
// Variants: run() takes { variants: { name: opts } }, each passed to
// simulate() (shrink, homeEdge/homeIce, or ratings(rows, opts) to replace the
// goal ratings; opts.played is the snapshot's finished games, with each side's
// stats). The grades come back per variant, with the paired difference from
// the first and a bootstrap range (teams resampled within each date).
//   SB.projTest.run('eng.1', { season: 2025, at: ['2025-11-01', '2026-01-01', '2026-03-01'] })
//   SB.projTest.run('nhl', { season: 2026, at: ['2025-12-01', '2026-02-01'],
//     variants: { goals: {}, shots: { ratings: SB.projTest.fromStat('nhl', 'sog') } } })
// ESPN's seasons: soccer by its starting year (2025 = 2025-26), the NHL by its
// ending year (2026 = 2025-26). Nothing is saved; reports come back and are
// printed to the console.
(function () {
  const SB = (window.SB = window.SB || {});
  const getJSON = (url) => fetch(url).then((r) => (r.ok ? r.json() : Promise.reject(new Error(`${r.status} ${url}`))));
  const SITE = 'https://site.api.espn.com/apis/site/v2/sports';
  const ymd = (s) => String(s).replace(/-/g, '').slice(0, 8);
  const months = (y0, m0, y1, m1) => {
    const out = [];
    for (let y = y0, m = m0; y < y1 || (y === y1 && m <= m1); m === 12 ? ((m = 1), y++) : m++) out.push(`${y}${String(m).padStart(2, '0')}`);
    return out;
  };

  // ---------- loading a season ----------
  // { games: [{ id, day, home, away, hs, as, ot, stats: { home: {}, away: {} } }], teams: Map(id -> { id, abbr, name }), post? }
  const cache = new Map();
  function statsOf(c) {
    const out = {};
    for (const s of c.statistics || []) out[s.name] = Number(s.displayValue);
    return out;
  }
  function parse(e) {
    const c = e.competitions?.[0]?.competitors || [];
    const H = c.find((x) => x.homeAway === 'home');
    const A = c.find((x) => x.homeAway === 'away');
    const st = e.status?.type || {};
    if (!H || !A) return null;
    return {
      id: e.id,
      day: SB.days.dayOf(Date.parse(e.date)),
      slug: e.season?.slug || '',
      done: st.state === 'post' && st.completed !== false,
      home: String(H.team.id),
      away: String(A.team.id),
      hs: Number(H.score) || 0,
      as: Number(A.score) || 0,
      ot: /\/(OT|SO)|\bOT\b|\bSO\b/.test(st.shortDetail || ''),
      so: /SO/.test(st.shortDetail || ''),
      stats: { home: statsOf(H), away: statsOf(A) },
      names: [H.team, A.team],
    };
  }
  async function season(league, year) {
    const key = `${league}|${year}`;
    if (cache.has(key)) return cache.get(key);
    const p = (async () => {
      const list = league === 'nhl' ? months(year - 1, 10, year, 6) : months(year, 8, year + 1, 5);
      const path = league === 'nhl' ? 'hockey/nhl' : `soccer/${league}`;
      const boards = await Promise.all(list.map((m) => getJSON(`${SITE}/${path}/scoreboard?dates=${m}&limit=500`).catch(() => ({ events: [] }))));
      const seen = new Set();
      const all = [];
      const teams = new Map();
      for (const b of boards)
        for (const e of b.events || []) {
          if (seen.has(e.id)) continue;
          seen.add(e.id);
          const g = parse(e);
          if (!g) continue;
          for (const t of g.names) if (!teams.has(String(t.id))) teams.set(String(t.id), { id: String(t.id), abbr: t.abbreviation, name: t.displayName });
          delete g.names;
          all.push(g);
        }
      all.sort((a, b) => a.day - b.day);
      const out = { league, year, teams };
      if (league === 'nhl') {
        out.games = all.filter((g) => g.slug === 'regular-season');
        const post = all.filter((g) => g.slug === 'post-season' && g.done);
        // The Cup: the winner of the season's last playoff game.
        const last = post[post.length - 1];
        out.cup = last ? (last.hs > last.as ? last.home : last.away) : null;
        // Conferences and divisions: that season's standings.
        const j = await getJSON(`https://site.web.api.espn.com/apis/v2/sports/hockey/nhl/standings?level=3&season=${year}`);
        out.structure = (j.children || []).map((c) => ({
          name: c.name,
          short: /east/i.test(c.name) ? 'East' : 'West',
          divisions: (c.children || []).map((d) => ({ name: d.name.replace(/ Division$/, ''), ids: (d.standings?.entries || []).map((x) => String(x.team.id)) })),
        }));
      } else out.games = all;
      return out;
    })();
    cache.set(key, p);
    p.catch(() => cache.delete(key));
    return p;
  }

  // ---------- the table as of a morning ----------
  function soccerTable(S, day, games = S.games) {
    const T = new Map();
    const row = (id) => {
      if (!T.has(id)) {
        const t = S.teams.get(id) || { abbr: id, name: id };
        T.set(id, { id, rank: 0, team: t.name, short: t.name, p: 0, w: 0, d: 0, l: 0, gf: 0, ga: 0, gd: 0, pts: 0 });
      }
      return T.get(id);
    };
    for (const g of games) {
      row(g.home);
      row(g.away);
      if (!g.done || g.day >= day) continue;
      for (const [me, them, f, a] of [[g.home, g.away, g.hs, g.as], [g.away, g.home, g.as, g.hs]]) {
        const r = row(me);
        r.p++;
        r.gf += f;
        r.ga += a;
        r.gd += f - a;
        if (f > a) (r.w++, (r.pts += 3));
        else if (f === a) (r.d++, r.pts++);
        else r.l++;
      }
    }
    const rows = [...T.values()].sort((a, b) => b.pts - a.pts || b.gd - a.gd || b.gf - a.gf);
    rows.forEach((r, i) => (r.rank = i + 1));
    return { rows };
  }
  function nhlConfs(S, day) {
    const T = new Map();
    for (const c of S.structure)
      for (const d of c.divisions)
        for (const id of d.ids) {
          const t = S.teams.get(id) || { abbr: id, name: id };
          T.set(id, { id, abbr: t.abbr, name: t.name, short: t.abbr, conf: c.short, division: d.name, gp: 0, w: 0, l: 0, otl: 0, pts: 0, rw: 0, gf: 0, ga: 0 });
        }
    for (const g of S.games) {
      if (!g.done || g.day >= day || !T.has(g.home) || !T.has(g.away)) continue;
      const [w, l] = g.hs > g.as ? [g.home, g.away] : [g.away, g.home];
      const W = T.get(w);
      const L = T.get(l);
      W.gp++;
      L.gp++;
      W.w++;
      W.pts += 2;
      if (g.ot) (L.otl++, L.pts++);
      else (L.l++, W.rw++);
      const [hs, as] = g.so ? [Math.min(g.hs, g.as), Math.min(g.hs, g.as)] : [g.hs, g.as]; // a shootout's extra goal isn't a goal
      T.get(g.home).gf += hs;
      T.get(g.home).ga += as;
      T.get(g.away).gf += as;
      T.get(g.away).ga += hs;
    }
    return S.structure.map((c) => ({ name: c.name, short: c.short, divisions: c.divisions.map((d) => ({ name: d.name, teams: d.ids.map((id) => T.get(id)) })), teams: c.divisions.flatMap((d) => d.ids.map((id) => T.get(id))) }));
  }
  // The NHL's playoff teams and division winners from a table (the same rule as the projection).
  function nhlOutcome(confs) {
    const po = new Set();
    const div = new Set();
    const ahead = (a, b) => b.pts - a.pts || a.gp - b.gp || b.rw - a.rw;
    for (const c of confs) {
      const order = c.teams.slice().sort(ahead);
      const byDiv = new Map();
      for (const t of order) {
        const k = byDiv.get(t.division) || 0;
        if (k === 0) div.add(t.id);
        if (k < 3) po.add(t.id);
        byDiv.set(t.division, k + 1);
      }
      let wc = 0;
      for (const t of order) if (!po.has(t.id) && wc < 2) po.add(t.id), wc++;
    }
    return { po, div };
  }

  // ---------- grading ----------
  const clip = (p) => Math.min(0.995, Math.max(0.005, p));
  // items: [{ p, naive, y }] -> { n, brier, naiveBrier, logLoss, naiveLogLoss }
  function grade(items) {
    const n = items.length || 1;
    const sum = (f) => items.reduce((s, x) => s + f(x), 0) / n;
    return {
      n: items.length,
      brier: sum((x) => (x.p - x.y) ** 2),
      naiveBrier: sum((x) => (x.naive - x.y) ** 2),
      logLoss: -sum((x) => Math.log(x.y ? clip(x.p) : 1 - clip(x.p))),
      naiveLogLoss: -sum((x) => Math.log(x.y ? clip(x.naive) : 1 - clip(x.naive))),
    };
  }
  function calibration(items) {
    const bands = Array.from({ length: 10 }, (_, i) => ({ band: `${i * 10}-${i * 10 + 10}%`, n: 0, p: 0, y: 0 }));
    for (const x of items) {
      const b = bands[Math.min(9, Math.floor(x.p * 10))];
      b.n++;
      b.p += x.p;
      b.y += x.y;
    }
    return bands.filter((b) => b.n).map((b) => ({ band: b.band, n: b.n, predicted: b.p / b.n, happened: b.y / b.n }));
  }
  // Paired bootstrap of a variant's Brier against the first variant's, teams
  // resampled within each date: { diff, lo, hi } (90% range; below 0 = better).
  function bootstrap(a, b, B = 1000) {
    const rand = SB.proj.rng(SB.proj.hash('projtest'));
    const d = a.map((x, i) => (b[i].p - b[i].y) ** 2 - (x.p - x.y) ** 2);
    const groups = new Map();
    a.forEach((x, i) => groups.set(x.group, [...(groups.get(x.group) || []), i]));
    const stats = [];
    for (let k = 0; k < B; k++) {
      let s = 0;
      let n = 0;
      for (const idx of groups.values())
        for (let j = 0; j < idx.length; j++) {
          s += d[idx[Math.floor(rand() * idx.length)]];
          n++;
        }
      stats.push(s / n);
    }
    stats.sort((x, y) => x - y);
    return { diff: d.reduce((s, x) => s + x, 0) / d.length, lo: stats[Math.floor(B * 0.05)], hi: stats[Math.floor(B * 0.95)] };
  }

  // ---------- one league ----------
  const ADAPTERS = {
    // The Premier League: places = the Champions League places that season (4; 5 in 2024-25).
    'eng.1': {
      games: 38,
      levels: ['title', 'top', 'rel'],
      snapshot(S, day, opts) {
        const table = soccerTable(S, day);
        const left = S.games.filter((g) => g.day >= day).map((g) => ({ id: g.id, day: g.day, home: g.home, away: g.away }));
        const played = S.games.filter((g) => g.done && g.day < day);
        return { table, left, played };
      },
      run(snap, opts) {
        return SB.eplProj.simulate(snap.table, snap.left, { places: opts.places, ...opts, played: snap.played });
      },
      outcomes(S, opts) {
        const fin = soccerTable(S, '99999999').rows;
        const places = opts.places ?? 4;
        return new Map(fin.map((r, i) => [r.id, { pts: r.pts, title: i === 0 ? 1 : 0, top: i < places ? 1 : 0, rel: i >= fin.length - 3 ? 1 : 0 }]));
      },
      items(snap, X, final, opts) {
        const places = opts.places ?? 4;
        const rows = snap.table.rows;
        return rows.map((r, i) => {
          const t = X.teams[r.id];
          const f = final.get(r.id);
          return {
            id: r.id,
            pts: [t.pts, r.p ? (r.pts / r.p) * this.games : 0, f.pts],
            title: [t.title, i === 0 ? 1 : 0, f.title],
            top: [t.top, i < places ? 1 : 0, f.top],
            rel: [t.rel, i >= rows.length - 3 ? 1 : 0, f.rel],
          };
        });
      },
    },
    nhl: {
      games: 82,
      levels: ['playoffs', 'div', 'cup'],
      snapshot(S, day) {
        const confs = nhlConfs(S, day);
        const left = S.games.filter((g) => g.day >= day).map((g) => ({ id: g.id, day: g.day, home: g.home, away: g.away }));
        const played = S.games.filter((g) => g.done && g.day < day);
        return { confs, left, played };
      },
      run(snap, opts) {
        return SB.nhlStandings.simulate(snap.confs, snap.left, { ...opts, played: snap.played });
      },
      outcomes(S) {
        const fin = nhlConfs(S, '99999999');
        const { po, div } = nhlOutcome(fin);
        return new Map(fin.flatMap((c) => c.teams).map((t) => [t.id, { pts: t.pts, playoffs: po.has(t.id) ? 1 : 0, div: div.has(t.id) ? 1 : 0, cup: S.cup == null ? null : S.cup === t.id ? 1 : 0 }]));
      },
      items(snap, X, final) {
        const now = nhlOutcome(snap.confs);
        return snap.confs.flatMap((c) => c.teams).map((t) => {
          const x = X.teams[t.id];
          const f = final.get(t.id);
          return {
            id: t.id,
            pts: [x.pts, t.gp ? (t.pts / t.gp) * this.games : 0, f.pts],
            playoffs: [x.playoffs, now.po.has(t.id) ? 1 : 0, f.playoffs],
            div: [x.div, now.div.has(t.id) ? 1 : 0, f.div],
            cup: f.cup == null ? null : [x.cup, 1 / 32, f.cup],
          };
        });
      },
    },
  };

  // opts: { season, at: [dates], places (soccer), variants: { name: simulate opts } }
  async function run(league, opts = {}) {
    const A = ADAPTERS[league];
    if (!A) throw new Error(`No backtest for ${league} yet (${Object.keys(ADAPTERS).join(', ')})`);
    const S = await season(league, opts.season);
    const final = A.outcomes(S, opts);
    const variants = Object.entries(opts.variants || { base: {} });
    const report = { league, season: opts.season, at: opts.at, variants: {} };
    const byVariant = {};
    for (const [name, v] of variants) {
      const rows = [];
      for (const at of opts.at || []) {
        const day = ymd(at);
        const snap = A.snapshot(S, day, opts);
        const X = A.run(snap, { places: opts.places, ...v, day });
        for (const it of A.items(snap, X, final, opts)) rows.push({ ...it, day });
      }
      byVariant[name] = rows;
      const out = { points: null, levels: {} };
      const pts = rows.map((r) => r.pts);
      out.points = { mae: pts.reduce((s, [p, , y]) => s + Math.abs(p - y), 0) / (pts.length || 1), naiveMae: pts.reduce((s, [, nv, y]) => s + Math.abs(nv - y), 0) / (pts.length || 1) };
      for (const l of A.levels) {
        const items = rows.filter((r) => r[l]).map((r) => ({ p: r[l][0], naive: r[l][1], y: r[l][2], group: r.day }));
        out.levels[l] = { ...grade(items), calibration: calibration(items) };
      }
      report.variants[name] = out;
    }
    // Each variant against the first, level by level.
    const [first] = variants;
    if (variants.length > 1)
      for (const [name] of variants.slice(1)) {
        report.variants[name].vsFirst = {};
        for (const l of A.levels) {
          const a = byVariant[first[0]].filter((r) => r[l]).map((r) => ({ p: r[l][0], y: r[l][2], group: r.day }));
          const b = byVariant[name].filter((r) => r[l]).map((r) => ({ p: r[l][0], y: r[l][2], group: r.day }));
          report.variants[name].vsFirst[l] = bootstrap(a, b);
        }
      }
    print(report);
    return report;
  }
  function print(R) {
    console.group(`Projection backtest: ${R.league} ${R.season}, as of ${(R.at || []).join(', ')}`);
    for (const [name, v] of Object.entries(R.variants)) {
      console.log(`${name}: points MAE ${v.points.mae.toFixed(2)} (naive ${v.points.naiveMae.toFixed(2)})`);
      console.table(Object.fromEntries(Object.entries(v.levels).map(([l, g]) => [l, { n: g.n, brier: +g.brier.toFixed(4), naiveBrier: +g.naiveBrier.toFixed(4), logLoss: +g.logLoss.toFixed(4), naiveLogLoss: +g.naiveLogLoss.toFixed(4), ...(v.vsFirst ? { vsFirst: +v.vsFirst[l].diff.toFixed(4), lo: +v.vsFirst[l].lo.toFixed(4), hi: +v.vsFirst[l].hi.toFixed(4) } : {}) }])));
    }
    console.groupEnd();
  }

  // A ratings variant from a per-game stat instead of goals (the shots test):
  // each team's stat for and against a game, turned into goals at the league's
  // own rate (goals per unit of the stat), then shrunk like the goal ratings.
  //   soccer: 'shotsOnTarget' or 'totalShots'; NHL: 'sog' (shots on goal: the
  //   opponent's saves plus the team's goals).
  function fromStat(league, key, { shrink } = {}) {
    const statOf = (g, side) => {
      const me = g.stats[side];
      const them = g.stats[side === 'home' ? 'away' : 'home'];
      if (key === 'sog') return (them.saves ?? NaN) + (side === 'home' ? g.hs : g.as);
      return me[key];
    };
    return (teams, opts) => {
      const played = opts.played || [];
      const T = new Map();
      let goals = 0;
      let units = 0;
      for (const g of played) {
        const h = statOf(g, 'home');
        const a = statOf(g, 'away');
        if (!Number.isFinite(h) || !Number.isFinite(a)) continue;
        goals += g.hs + g.as;
        units += h + a;
        for (const [id, f, ag] of [[g.home, h, a], [g.away, a, h]]) {
          const t = T.get(id) || { id, gp: 0, gf: 0, ga: 0 };
          t.gp++;
          t.gf += f;
          t.ga += ag;
          T.set(id, t);
        }
      }
      const rate = units ? goals / units : 0;
      const list = teams.map((t) => {
        const x = T.get(String(t.id)) || { gp: 0, gf: 0, ga: 0 };
        return { id: t.id, gp: x.gp, gf: x.gf * rate, ga: x.ga * rate };
      });
      return SB.proj.goalRatings(list, { shrink: shrink ?? opts.shrink ?? (league === 'nhl' ? SB.nhlStandings.SHRINK : SB.eplProj.SHRINK) });
    };
  }

  SB.projTest = { run, season, fromStat, grade, calibration, bootstrap, ADAPTERS };
})();
