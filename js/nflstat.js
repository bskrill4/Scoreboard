// NFL predictive stat (since Nov 30, TESTS.md N01–N02): a football-only model built
// through backtests, apart from BONES (which stays the universal big-moments stat).
//
// Step 1, expected points (EP): every snap's down, distance and field position,
// against the next score in the same half from the offense's side (a touchdown 7,
// a field goal 3, a safety −2, the other team's scores negative, nothing 0). Fit
// as a smooth surface (per down: piecewise-linear in yards to the end zone, plus
// the distance to gain) on one season, so each play gets an EPA: the expected
// points after it minus before it (a score counts its points; a change of
// possession flips the sign of what follows).
//
// Step 2, team ratings: offense and defense EPA on scrimmage plays (runs, passes,
// sacks, scrambles; no kneels or spikes), as a game's net EPA (home offense's EPA
// minus away offense's), solved like the margin ratings (SB.proj.marginRatings):
// points better than an average team, ridge pull toward average, the home edge fit
// alongside. Backtested week by week, each week predicted from the weeks before,
// against the margin ratings and the closing spread.
//
// Step 3, the quarterback (N04): the margin rating, moved by how today's starter
// compares with the starters of the team's earlier games: each passer's EPA a
// dropback (passes, sacks, scrambles; last season's at half weight), shrunk by 200
// dropbacks toward a backup's level (league average − 0.2), times 35 dropbacks.
//
// Console: await SB.nflStat.run({ variants }) (this season and last, with the season
// before each for QB history), or SB.nflStat.gaps(games, ep, opts).
// Kept in memory only.
(function () {
  const SB = (window.SB = window.SB || {});
  const SITE = 'https://site.api.espn.com/apis/site/v2/sports/football/nfl';
  const getJSON = (url) => SB.api.getJSON(url); // gives up after 15 seconds
  const WEEKS = 18;
  // The playoffs (since Jan 2, N21) go on as weeks 19-22: wild card, divisional,
  // conference championships, Super Bowl. ESPN counts them in season type 3 as weeks
  // 1, 2, 3 and 5 (4 is the Pro Bowl).
  const ROUNDS = { 19: 'Wild card', 20: 'Divisional round', 21: 'Conference championships', 22: 'Super Bowl' };
  const POST_WEEK = { 19: 1, 20: 2, 21: 3, 22: 5 };
  const LAST = 22;
  const weekURL = (year, W) => `${SITE}/scoreboard?dates=${year}&seasontype=${W > WEEKS ? 3 : 2}&week=${W > WEEKS ? POST_WEEK[W] : W}&limit=100`;
  // The week on ESPN's scoreboard, ours (19-22 in the playoffs), or null in the off-season.
  const weekOf = (j) => {
    const w = j?.week?.number;
    return j?.season?.type === 2 ? w || null : j?.season?.type === 3 ? ({ 1: 19, 2: 20, 3: 21, 4: 22, 5: 22 })[w] || null : null;
  };
  // ESPN lists a playoff game before its teams are known (TBD, a negative id).
  const known = (e) => (e.competitions?.[0]?.competitors || []).filter((c) => Number(c.team?.id) > 0 && c.team?.abbreviation !== 'TBD').length === 2;
  const POOL = 6; // summaries fetched at once

  // ---------- plays ----------
  const ADMIN = /timeout|two-minute|end period|end of (half|game|regulation)|coin toss/i;
  const SPECIAL = /kickoff|punt|field goal|extra point|two-point|blocked/i;
  const SCRIMMAGE = /rush|pass|sack|interception|fumble|scramble/i;
  const NOT_A_SNAP = /kneels|spiked/i;
  // The passer on a dropback: "T.Lawrence pass …", "C.Ward sacked …", "J.Allen scrambles …"
  // (anywhere in the text: plays can open with "W.Milum reported in as eligible.").
  const PASSER = /([A-Z][A-Za-z'’-]*\.\s?[A-Z][A-Za-z'’.-]+(?:\s(?:Jr|Sr|II|III|IV)\.?)?)\s+(?:pass|sacked|scrambles)\b/;
  // The target of a pass (N11, Dec 3): "pass short right to P.Nacua …", "pass incomplete
  // deep left to …", "pass … intended for …" (a throwaway names none).
  // A second initial ("A.J. Brown") and a two-word last name ("A.St. Brown", also
  // written "A.St.Brown") are read whole (N12).
  const TARGET = /pass (?:incomplete )?(?:(?:short|deep) )?(?:(?:left|right|middle) )?(?:to|intended for) ([A-Z][A-Za-z'’-]*\.\s?(?:[A-Z]\.\s?)?(?:St\.\s?|(?:Van|De|Du|Le)\s)?[A-Z][A-Za-z'’.-]+(?:\s(?:Jr|Sr|II|III|IV)\.?)?)/;
  // The ball carrier on a run (N15, Dec 4): "K.Walker left tackle …", "J.Hurts up the middle …",
  // "L.Jackson right end pushed ob …" (scrambles and kneels are read elsewhere).
  const RUSHER = /([A-Z][A-Za-z'’-]*\.\s?[A-Z][A-Za-z'’.-]+(?:\s(?:Jr|Sr|II|III|IV)\.?)?)\s+(?:up the middle|(?:left|right) (?:end|tackle|guard)|rushe[sd]|for (?:-?\d+ yards?|no gain))/;
  // A caught target's yards (N12): "… to P.Nacua to LAR 40 for 12 yards", "for no gain".
  const caughtYards = (t) => {
    if (!TARGET.test(t) || /incomplete|intercepted/i.test(t)) return null;
    if (/for no gain/i.test(t)) return 0;
    const m = /for (-?\d+) yards?/i.exec(t);
    return m ? Number(m[1]) : null;
  };
  // One spelling for a passer, whichever feed: first initial, a dot, last name
  // ("J.J. McCarthy", "J.McCarthy" -> "J.McCarthy"; "M. Penix Jr." -> "M.Penix").
  const norm = (n) => {
    if (!n) return null;
    // A sentence's last word keeps its period ("…incomplete short right to A.St. Brown.").
    const s = n.replace(/\.+$/, '').replace(/\s+(?:Jr|Sr|II|III|IV)\.?$/, '').trim();
    // ("St." with or without the space; Van/De/Du/Le only as their own word, so DeVito stays one.)
    const particle = /(?:^|[.\s])(?:(St\.)\s*|(Van|De|Du|Le)\s+)([A-Z][A-Za-z'’-]+)$/.exec(s);
    if (particle) return `${s[0]}.${particle[1] || particle[2]} ${particle[3]}`;
    const last = s.split(/[.\s]+/).filter(Boolean).pop();
    return last ? `${s[0]}.${last}` : null;
  };

  // A compact play: [offense, down, dist, ytg, period, secLeftInHalf, kind, homeScore, awayScore, wpHome,
  // pass, turnover, passer, special (1 punt, 2 field goal attempt, 0 else; Dec 2, N10), target (N11),
  // receiving yards on a caught target (N12; null if not caught), ball carrier on a run (N15)]
  // kind: 1 run/pass (counts for ratings), 2 other snap with a down (penalty, punt,
  // field goal, kneel: an EP state only).
  function compact(sum) {
    const wp = new Map((sum.winprobability || []).map((w) => [String(w.playId), w.homeWinPercentage]));
    // Yards to the end zone from "SEA 49" (the offense's own 49: 51 to go). ESPN's
    // yardsToEndzone is right on scrimmage snaps but, on punts and field goals,
    // counts from the home team's goal line whoever has the ball.
    const abbr = new Map((sum.header?.competitions?.[0]?.competitors || []).map((c) => [String(c.team?.id), c.team?.abbreviation]));
    const ytgOf = (s, off) => {
      const m = /^([A-Z]+)?\s*(\d+)$/.exec((s.possessionText || '').trim());
      if (!m) return s.yardsToEndzone;
      const n = Number(m[2]);
      if (!m[1]) return n; // midfield
      return m[1] === abbr.get(off) ? 100 - n : n;
    };
    const out = [];
    for (const d of sum.drives?.previous || []) {
      for (const p of d.plays || []) {
        const type = p.type?.text || '';
        const s = p.start || {};
        if (ADMIN.test(type) || !(s.down >= 1 && s.down <= 4) || !(s.yardsToEndzone > 0)) {
          // Not a state, but its score may matter (a kickoff return touchdown).
          if (/touchdown|safety/i.test(type) && p.scoringPlay) out.push([String(s.team?.id ?? d.team?.id ?? ''), 0, 0, 0, p.period?.number || 0, 0, 0, p.homeScore, p.awayScore, null]);
          continue;
        }
        const per = p.period?.number || 1;
        const [mm, ss] = String(p.clock?.displayValue || '0:00').split(':').map(Number);
        const clk = (mm || 0) * 60 + (ss || 0);
        const left = per === 1 || per === 3 ? clk + 900 : clk; // seconds left in the half (OT: in the period)
        const run = SCRIMMAGE.test(type) && !SPECIAL.test(type) && !NOT_A_SNAP.test(p.text || '');
        const off = String(s.team?.id ?? d.team?.id ?? '');
        out.push([off, s.down, s.distance || 10, ytgOf(s, off), per, left, run ? 1 : 2, p.homeScore, p.awayScore, wp.has(String(p.id)) ? wp.get(String(p.id)) : null, /pass|sack|interception|scramble/i.test(type) ? 1 : 0, p.isTurnover ? 1 : 0, run ? norm(PASSER.exec(p.text || '')?.[1]) : null, /punt/i.test(type) ? 1 : /field goal/i.test(type) ? 2 : 0, run ? norm(TARGET.exec(p.text || '')?.[1]) : null, run ? caughtYards(p.text || '') : null, run && !/pass|sack|interception|scramble/i.test(type) ? norm(RUSHER.exec(p.text || '')?.[1]) : null]);
      }
    }
    return out;
  }
  const half = (per) => (per <= 2 ? 1 : per <= 4 ? 2 : per);

  // ---------- a season ----------
  const seasons = new Map();
  // The regular season; loadPost: the playoffs, kept apart so the season's rankings
  // and backtests stay the regular season's.
  const loadSeason = (year, onProgress) => loadWeeks(year, 1, WEEKS, year, onProgress);
  const loadPost = (year, onProgress) => loadWeeks(year, WEEKS + 1, LAST, `${year} playoffs`, onProgress);
  function loadWeeks(year, from, to, key, onProgress) {
    if (seasons.has(key)) return seasons.get(key);
    const p = (async () => {
      const weeks = await Promise.all(Array.from({ length: to - from + 1 }, (_, i) => getJSON(weekURL(year, from + i)).catch(() => null)));
      const games = [];
      weeks.forEach((j, i) => {
        for (const e of j?.events || []) {
          if (e.status?.type?.state !== 'post' || !known(e)) continue;
          const c = e.competitions?.[0] || {};
          const side = (h) => c.competitors?.find((x) => x.homeAway === h) || {};
          games.push({ id: e.id, week: from + i, t: Date.parse(e.date), home: String(side('home').team?.id), away: String(side('away').team?.id), abbrH: side('home').team?.abbreviation, abbrA: side('away').team?.abbreviation, hs: Number(side('home').score) || 0, as: Number(side('away').score) || 0, neutral: !!c.neutralSite });
        }
      });
      let done = 0;
      const queue = games.slice();
      const worker = async () => {
        while (queue.length) {
          const g = queue.shift();
          try {
            const s = await getJSON(`${SITE}/summary?event=${g.id}`);
            g.plays = compact(s);
            const pc = (s.pickcenter || []).find((x) => Number.isFinite(x.spread)) || null;
            if (pc) {
              g.spread = pc.spread; // the home side's line (negative: home favored); the last ESPN lists, i.e. the close
              g.mlH = pc.homeTeamOdds?.moneyLine ?? null;
              g.mlA = pc.awayTeamOdds?.moneyLine ?? null;
            }
          } catch (e) {}
          done++;
          if (onProgress) onProgress(done, games.length);
        }
      };
      await Promise.all(Array.from({ length: POOL }, worker));
      return games.filter((g) => g.plays?.length);
    })();
    seasons.set(key, p);
    return p;
  }

  // ---------- step 1: expected points ----------
  // Each row's score, from the home side: ESPN's row carries the score after the
  // play, so a row's change from the row before is that play's points. A touchdown
  // (6, or 7–8 with its try) counts 7; a try that shows up a row later (ESPN often
  // books it on the kickoff, which isn't a row here) is part of that touchdown.
  function events(g) {
    if (g._ev) return g._ev;
    const P = g.plays;
    const ev = new Array(P.length).fill(0);
    let lastTD = -9;
    for (let i = 1; i < P.length; i++) {
      const d = P[i][7] - P[i - 1][7] - (P[i][8] - P[i - 1][8]);
      if (!d) continue;
      if (Math.abs(d) >= 6) {
        ev[i] = d > 0 ? 7 : -7;
        lastTD = i;
      } else if (Math.abs(d) <= 2 && i - lastTD <= 1) continue; // the try
      else ev[i] = d;
    }
    // The very first row can't be a score.
    return (g._ev = ev);
  }
  const side = (g, off, v) => (off === g.home ? v : -v);
  // The next score in the half from each state (the play itself included), from
  // the offense's side.
  function nextScores(g) {
    const P = g.plays;
    const ev = events(g);
    const res = new Array(P.length).fill(0);
    for (let i = 0; i < P.length; i++) {
      if (P[i][6] === 0) continue;
      for (let j = i; j < P.length; j++) {
        if (half(P[j][4]) !== half(P[i][4])) break;
        if (ev[j]) {
          res[i] = side(g, P[i][0], ev[j]);
          break;
        }
      }
    }
    return res;
  }

  // Features for the EP surface: per down, a piecewise-linear basis in yards to
  // the end zone (knots every 10), the log of the distance to gain, a goal-to-go flag.
  const KNOTS = [0, 10, 20, 30, 40, 50, 60, 70, 80, 90, 100];
  function features(down, dist, ytg) {
    const x = [];
    for (let d = 1; d <= 4; d++) {
      const on = down === d ? 1 : 0;
      for (let k = 0; k < KNOTS.length - 1; k++) {
        const a = KNOTS[k];
        const b = KNOTS[k + 1];
        x.push(on * (ytg <= a ? 0 : ytg >= b ? 1 : (ytg - a) / (b - a)));
      }
      x.push(on, on * Math.log(Math.max(1, Math.min(30, dist))), on * (dist >= ytg ? 1 : 0));
    }
    return x;
  }
  // Least squares with a small ridge, by the normal equations.
  function lsq(X, y, ridge = 1) {
    const m = X[0].length;
    const A = Array.from({ length: m }, () => new Array(m + 1).fill(0));
    X.forEach((x, i) => {
      for (let a = 0; a < m; a++) {
        if (!x[a]) continue;
        A[a][m] += x[a] * y[i];
        for (let b = 0; b < m; b++) A[a][b] += x[a] * x[b];
      }
    });
    for (let a = 0; a < m; a++) A[a][a] += ridge;
    for (let c = 0; c < m; c++) {
      let piv = c;
      for (let r = c + 1; r < m; r++) if (Math.abs(A[r][c]) > Math.abs(A[piv][c])) piv = r;
      [A[c], A[piv]] = [A[piv], A[c]];
      for (let r = 0; r < m; r++) {
        if (r === c || !A[r][c]) continue;
        const q = A[r][c] / A[c][c];
        for (let k = c; k <= m; k++) A[r][k] -= q * A[c][k];
      }
    }
    return A.map((row, i) => row[m] / row[i]);
  }
  // Fit on a season's games. Snaps with under 2 minutes left in a half are left
  // out of the fit (the clock, not the field, decides them).
  function fitEP(games) {
    const X = [];
    const y = [];
    for (const g of games) {
      const ns = nextScores(g);
      g.plays.forEach((p, i) => {
        if (!p[6] || p[5] < 120) return;
        X.push(features(p[1], p[2], p[3]));
        y.push(ns[i]);
      });
    }
    const w = lsq(X, y);
    const ep = (down, dist, ytg) => features(down, dist, ytg).reduce((s, v, i) => s + v * w[i], 0);
    return { w, ep, n: y.length };
  }

  // EPA of each run/pass snap: { off, epa, wp (the offense's win chance before) } per game.
  function epaOf(g, ep) {
    const P = g.plays;
    const ev = events(g);
    const out = [];
    for (let i = 0; i < P.length; i++) {
      const p = P[i];
      if (p[6] !== 1) continue;
      const before = ep(p[1], p[2], p[3]);
      // After: the play's own points, or the next snap's expected points (its
      // offense's, so a change of possession flips the sign), or 0 at the half's end.
      let after = 0;
      const nx = P[i + 1];
      if (ev[i]) after = side(g, p[0], ev[i]);
      else if (nx && nx[6] && half(nx[4]) === half(p[4])) after = nx[0] === p[0] ? ep(nx[1], nx[2], nx[3]) : -ep(nx[1], nx[2], nx[3]);
      const wpH = p[9];
      out.push({ off: p[0], epa: after - before, wp: wpH == null ? null : p[0] === g.home ? wpH : 1 - wpH, left: p[5], per: p[4], pass: p[10] || (p[12] ? 1 : 0), to: p[11], qb: p[12], tgt: p[14] || null, yds: p[15] ?? null, rush: p[16] || null });
    }
    return out;
  }

  // ---------- step 2: ratings and the backtest ----------
  // Each offense's EPA in a game, by opts (test settings):
  //   wpBand: drop snaps with the offense's win chance outside [band, 1 − band]
  //   clip: cap each snap's EPA at ±clip (turnovers and long scores swing least)
  //   toWeight: a turnover snap's EPA times this
  //   runWeight: a run's EPA times this (passing is the steadier signal)
  function sideEPA(g, ep, opts) {
    if (!g._epa || g._ep !== ep) {
      g._epa = epaOf(g, ep);
      g._ep = ep;
    }
    const keep = (r) => !opts.wpBand || r.wp == null || (r.wp >= opts.wpBand && r.wp <= 1 - opts.wpBand);
    let h = 0;
    let a = 0;
    for (const r of g._epa) {
      if (!keep(r)) continue;
      let v = r.epa;
      if (opts.clip) v = Math.max(-opts.clip, Math.min(opts.clip, v));
      if (r.to && opts.toWeight != null) v *= opts.toWeight;
      if (!r.pass && opts.runWeight != null) v *= opts.runWeight;
      if (r.off === g.home) h += v;
      else a += v;
    }
    return { h, a };
  }
  // A game's net EPA from the home side.
  function netEPA(g, ep, opts) {
    const { h, a } = sideEPA(g, ep, opts);
    return h - a;
  }
  // Offense and defense ratings apart (opts.defWeight: how much the defense's
  // counts in a team's rating; defenses repeat less from week to week). A team's
  // gap is its offense minus what its defense allows, the defense's part weighted.
  function solveOD(games, ids, ep, opts) {
    const O = new Map(ids.map((id) => [id, 0]));
    const D = new Map(ids.map((id) => [id, 0])); // EPA a defense allows above average (lower is better)
    const ridge = opts.ridge ?? 3;
    let hfa = 0.75; // per side
    let mu = 0;
    const obs = [];
    for (const g of games) {
      const { h, a } = sideEPA(g, ep, opts);
      obs.push([g.home, g.away, h, g.neutral ? 0 : 1], [g.away, g.home, a, g.neutral ? 0 : -1]);
    }
    mu = obs.reduce((s, o) => s + o[2], 0) / (obs.length || 1);
    for (let it = 0; it < 60; it++) {
      const so = new Map();
      const sd = new Map();
      const c = new Map();
      let hs = 0;
      let hn = 0;
      for (const [o, d, v, home] of obs) {
        const res = v - mu - home * hfa;
        so.set(o, (so.get(o) || 0) + res - D.get(d));
        sd.set(d, (sd.get(d) || 0) + res - O.get(o));
        c.set(o, (c.get(o) || 0) + 1);
        c.set(d, (c.get(d) || 0) + 1);
        if (home) (hs += home * (v - mu - O.get(o) - D.get(d))), hn++;
      }
      for (const id of ids) {
        O.set(id, (so.get(id) || 0) / ((c.get(id) || 0) / 2 + ridge));
        D.set(id, (sd.get(id) || 0) / ((c.get(id) || 0) / 2 + ridge));
      }
      if (hn) hfa = hs / hn;
    }
    const w = opts.defWeight ?? 1;
    const r = new Map(ids.map((id) => [id, O.get(id) - w * D.get(id)]));
    return { r, hfa: 2 * hfa, O, D };
  }
  // Ratings from finished games, the margin solver's way, on any game value.
  // wt (N18, test setting): a weight per game (recency); none = every game 1.
  function solve(games, ids, val, { ridge = 3, wt = null } = {}) {
    const r = new Map(ids.map((id) => [id, 0]));
    let hfa = 1.5;
    for (let it = 0; it < 100; it++) {
      const sum = new Map();
      const cnt = new Map();
      let hs = 0;
      let hn = 0;
      for (const g of games) {
        const m = val(g);
        const edge = g.neutral ? 0 : hfa;
        const w = wt ? wt(g) : 1;
        sum.set(g.home, (sum.get(g.home) || 0) + w * (m - edge + r.get(g.away)));
        cnt.set(g.home, (cnt.get(g.home) || 0) + w);
        sum.set(g.away, (sum.get(g.away) || 0) + w * (-m + edge + r.get(g.home)));
        cnt.set(g.away, (cnt.get(g.away) || 0) + w);
        if (!g.neutral) (hs += w * (m - (r.get(g.home) - r.get(g.away)))), (hn += w);
      }
      for (const id of ids) r.set(id, (sum.get(id) || 0) / ((cnt.get(id) || 0) + ridge));
      const mean = ids.reduce((s, id) => s + r.get(id), 0) / (ids.length || 1);
      for (const id of ids) r.set(id, r.get(id) - mean);
      if (hn) hfa = hs / hn;
    }
    return { r, hfa };
  }
  // N07: each team's planned starter, the passer who started its first game of the season.
  function plannedOf(games) {
    const first = new Map();
    for (const g of games.slice().sort((a, b) => a.t - b.t)) {
      const q = qbOf(g, epLive); // epLive is defined further down; this runs after load
      if (q.home && !first.has(g.home)) first.set(g.home, q.home);
      if (q.away && !first.has(g.away)) first.set(g.away, q.away);
    }
    return new Set(first.values());
  }
  // ---------- N04: the quarterback layer ----------
  // Per game: each side's starter (the passer with the most dropbacks) and every
  // passer's dropbacks (passes, sacks, scrambles) and EPA on them.
  // tune.qbRuns (N15, test setting): a quarterback's own runs (a ball carrier who also
  // dropped back for that offense in the game: designed runs, sneaks, read-option keepers)
  // count as his plays too.
  const tune = { qbRuns: false };
  function qbOf(g, ep) {
    if (g._qb && g._qbEp === ep && g._qbRuns === tune.qbRuns) return g._qb;
    if (!g._epa || g._ep !== ep) {
      g._epa = epaOf(g, ep);
      g._ep = ep;
    }
    const per = new Map();
    const passers = new Set(g._epa.filter((r) => r.qb).map((r) => `${r.qb}|${r.off}`));
    for (const r of g._epa) {
      const name = r.qb || (tune.qbRuns && r.rush && passers.has(`${r.rush}|${r.off}`) ? r.rush : null);
      if (!name) continue;
      const k = `${name}|${r.off}`;
      const x = per.get(k) || { name, team: r.off, e: 0, n: 0, eG: 0, nG: 0, runs: 0 };
      if (!r.qb) x.runs++;
      x.e += r.epa;
      x.n++;
      // Garbage time (N07): the offense's win chance under 10% or over 90%.
      if (r.wp != null && (r.wp < GARBAGE || r.wp > 1 - GARBAGE)) (x.eG += r.epa), x.nG++;
      per.set(k, x);
    }
    const lead = (team) => [...per.values()].filter((x) => x.team === team).sort((a, b) => b.n - a.n)[0]?.name || null;
    g._qb = { per: [...per.values()], home: lead(g.home), away: lead(g.away) };
    g._qbEp = ep;
    g._qbRuns = tune.qbRuns;
    return g._qb;
  }
  const GARBAGE = 0.1;
  const PLANNED_SHIFT = -0.1; // N07: a planned starter's prior, against the league's average
  // QB history: name -> { e, n } (EPA and dropbacks), from games (weight w).
  // gw (N07, test setting): garbage-time dropbacks count gw of a dropback.
  // def (N19, test setting): defense id -> EPA a dropback it allowed above the league
  // (defTable); each passer's dropbacks are credited net of the defense he faced.
  function addQB(hist, g, ep, w = 1, clip = 0, gw = 1, def = null) {
    for (const x of qbOf(g, ep).per) {
      const h = hist.get(x.name) || { e: 0, n: 0 };
      const dAdj = def ? (def.get(x.team === g.home ? g.away : g.home) || 0) : 0;
      const e0 = x.e - x.eG + gw * x.eG - dAdj * (x.n - x.nG + gw * x.nG);
      const n0 = x.n - x.nG + gw * x.nG;
      const e = clip ? Math.max(-clip * n0, Math.min(clip * n0, e0)) : e0;
      h.e += w * e;
      h.n += w * n0;
      hist.set(x.name, h);
    }
  }
  // N19 (test): each defense's EPA a dropback allowed above the league, shrunk by `shrink` dropbacks.
  function defTable(games, ep, shrink = 300) {
    const t = new Map();
    let E = 0;
    let N = 0;
    for (const g of games)
      for (const x of qbOf(g, ep).per) {
        const d = x.team === g.home ? g.away : g.home;
        const a = t.get(d) || { e: 0, n: 0 };
        a.e += x.e;
        a.n += x.n;
        t.set(d, a);
        E += x.e;
        N += x.n;
      }
    const lg = N ? E / N : 0;
    return new Map([...t].map(([d, a]) => [d, (a.e - a.n * lg) / (a.n + shrink)]));
  }
  // A team's adjustment for today's starter: his value (EPA a dropback, shrunk by
  // n0 dropbacks toward the league's average + shift, a backup's level) minus the
  // average value of the starters in the team's earlier games this season; times
  // db dropbacks a game and k (fit), in points.
  function qbAdjust(hist, past, team, today, o) {
    let E = 0;
    let Nn = 0;
    for (const h of hist.values()) (E += h.e), (Nn += h.n);
    // −0.2 (N04): QBs with under 300 dropbacks in a season played 0.09–0.22 a
    // dropback below the league in 2024–26.
    const base = (Nn ? E / Nn : 0) + (o.shift ?? -0.2);
    // N07 (adopted Dec 1): a team's planned starter (who started its first game:
    // o.planned, or the first of each team's starters in `past`) is pulled toward
    // league − 0.1 instead of a backup's level; planned starters new to starting
    // played −0.13 (2025–26). plannedShift: false turns it off (tests).
    const shiftP = o.plannedShift === false ? null : o.plannedShift ?? PLANNED_SHIFT;
    const planned = o.planned || new Set([...past.values()].map((l) => l[0]));
    const basePlanned = shiftP == null ? base : (Nn ? E / Nn : 0) + shiftP;
    const n0 = o.n0 ?? 200;
    const value = (name) => {
      const h = name && hist.get(name);
      const b = planned.has(name) ? basePlanned : base;
      return h ? (h.e + n0 * b) / (h.n + n0) : b;
    };
    const was = past.get(team) || [];
    if (!was.length || !today) return 0;
    const usual = was.reduce((s, q) => s + value(q), 0) / was.length;
    return value(today) - usual;
  }

  const CAP = 24;
  const MODELS = {
    margin: () => (g) => Math.max(-CAP, Math.min(CAP, g.hs - g.as)),
    epa: (ep, o) => (g) => netEPA(g, ep, o),
  };
  // Each week from `from` on predicted from the weeks before it (same season).
  // Returns per-game gaps (points, home side) for each model, plus the spread.
  function gaps(games, ep, opts = {}) {
    const from = opts.from ?? 4;
    const ids = [...new Set(games.flatMap((g) => [g.home, g.away]))];
    const variants = opts.variants || { margin: { model: 'margin' }, epa: { model: 'epa' } };
    const rows = [];
    const weeks = [...new Set(games.map((g) => g.week))].sort((a, b) => a - b).filter((w) => w >= from);
    // N04: QB history from the season before (opts.prior, at opts.priorWeight).
    const qbVariants = Object.values(variants).filter((v) => v.model === 'qb');
    const priorOf = new Map(); // garbage weight -> last season's history
    let priorDef = null;
    const priorHist = (gw = 1, qbDef = 0) => {
      const key = `${gw}|${qbDef}`;
      if (!priorOf.has(key)) {
        const h = new Map();
        if (qbDef && !priorDef) priorDef = defTable(opts.prior || [], ep, qbDef);
        for (const g of opts.prior || []) addQB(h, g, ep, opts.priorWeight ?? 0.5, 0, gw, qbDef ? priorDef : null);
        priorOf.set(key, h);
      }
      return priorOf.get(key);
    };
    for (const w of weeks) {
      const past = games.filter((g) => g.week < w);
      const sol = {};
      let qbCtx = null;
      if (qbVariants.length) {
        const starters = new Map(); // team -> starters in its earlier games
        for (const g of past) {
          const q = qbOf(g, ep);
          for (const [t, n] of [[g.home, q.home], [g.away, q.away]]) if (n) (starters.get(t) || starters.set(t, []).get(t)).push(n);
        }
        // N07: each team's planned starter, the one who started its first game.
        const planned = new Set([...starters.values()].map((l) => l[0]));
        qbCtx = { starters, planned, hist: new Map() };
      }
      for (const [name, v] of Object.entries(variants)) {
        if (v.blend) continue;
        if (v.model === 'qb') {
          // N18 (tests): half-lives in weeks for the team margin (half) and this season's QB dropbacks (qbHalf).
          // N19 (tests): qbDef = dropbacks net of the defense faced (its shrink, in dropbacks).
          const age = (g, h) => (h ? Math.pow(0.5, (w - g.week) / h) : 1);
          const hist = new Map([...priorHist(v.gw ?? 1, v.qbDef || 0)].map(([k, h]) => [k, { ...h }]));
          const def = v.qbDef ? defTable(past, ep, v.qbDef) : null;
          for (const g of past) addQB(hist, g, ep, age(g, v.qbHalf), v.clip || 0, v.gw ?? 1, def);
          sol[name] = { ...solve(past, ids, MODELS.margin(), { ridge: v.ridge ?? 3, wt: v.half ? (g) => age(g, v.half) : null }), qb: { hist, v } };
          continue;
        }
        if (v.model === 'od') {
          sol[name] = solveOD(past, ids, ep, v);
          continue;
        }
        const val = MODELS[v.model](ep, v);
        sol[name] = solve(past, ids, val, { ridge: v.ridge ?? 3 });
      }
      for (const g of games) {
        if (g.week !== w || g.hs === g.as) continue;
        const row = { id: g.id, week: w, win: g.hs > g.as ? 1 : 0, spread: g.spread, gap: {} };
        for (const [name, v] of Object.entries(variants)) {
          if (v.blend) continue;
          const S = sol[name];
          row.gap[name] = (S.r.get(g.home) ?? 0) - (S.r.get(g.away) ?? 0) + (g.neutral ? 0 : S.hfa);
          if (S.qb) {
            const q = qbOf(g, ep);
            const vo = { ...v, planned: qbCtx.planned };
            const aH = qbAdjust(S.qb.hist, qbCtx.starters, g.home, q.home, vo);
            const aA = qbAdjust(S.qb.hist, qbCtx.starters, g.away, q.away, vo);
            // N19 (test): qbCap caps each team's QB move, in points.
            const cap = (x) => (v.qbCap ? Math.max(-v.qbCap, Math.min(v.qbCap, x)) : x);
            row.gap[name] += cap((v.k ?? 1) * (v.db ?? 35) * aH) - cap((v.k ?? 1) * (v.db ?? 35) * aA);
            row.qbMove = Math.max(row.qbMove || 0, Math.abs(aH), Math.abs(aA));
          }
        }
        for (const [name, v] of Object.entries(variants)) if (v.blend) row.gap[name] = Object.entries(v.blend).reduce((s, [k, wt]) => s + wt * row.gap[k], 0);
        if (Number.isFinite(g.spread)) row.gap.spread = -g.spread;
        rows.push(row);
      }
    }
    return rows;
  }
  // Log-loss of a logistic in gap/scale, the scale fit on `fitRows` (another season, or the same).
  const ll = (rows, key, scale) => rows.reduce((s, r) => s + Math.log(r.win ? 1 / (1 + Math.exp(-r.gap[key] / scale)) : 1 - 1 / (1 + Math.exp(-r.gap[key] / scale))), 0) / rows.length;
  function fitScale(rows, key) {
    let best = [7, -Infinity];
    for (let sc = 2; sc <= 30; sc += 0.25) {
      const v = ll(rows, key, sc);
      if (v > best[1]) best = [sc, v];
    }
    return best[0];
  }
  function score(rows, key, scale) {
    const rs = rows.filter((r) => Number.isFinite(r.gap[key]));
    let right = 0;
    let brier = 0;
    for (const r of rs) {
      const p = 1 / (1 + Math.exp(-r.gap[key] / scale));
      right += p > 0.5 === (r.win === 1) ? 1 : 0;
      brier += (p - r.win) ** 2;
    }
    return { n: rs.length, ll: ll(rs, key, scale), brier: brier / rs.length, right, scale };
  }
  // Paired difference in log-loss per game (a − b), with a 90% bootstrap range.
  function paired(rows, a, sa, b, sb, B = 2000) {
    const rs = rows.filter((r) => Number.isFinite(r.gap[a]) && Number.isFinite(r.gap[b]));
    const l = (r, k, s) => {
      const p = 1 / (1 + Math.exp(-r.gap[k] / s));
      return Math.log(r.win ? p : 1 - p);
    };
    const d = rs.map((r) => l(r, a, sa) - l(r, b, sb));
    const mean = d.reduce((x, y) => x + y, 0) / d.length;
    const bs = [];
    for (let i = 0; i < B; i++) {
      let s = 0;
      for (let j = 0; j < d.length; j++) s += d[(Math.random() * d.length) | 0];
      bs.push(s / d.length);
    }
    bs.sort((x, y) => x - y);
    return { n: d.length, mean, lo: bs[Math.floor(B * 0.05)], hi: bs[Math.floor(B * 0.95)] };
  }

  // The whole first test: EP fit on last season (and, for last season, on this
  // one: each season graded with an EP surface it didn't build), both baselines
  // and the EPA variants, scales fit on the other season.
  async function run(opts = {}) {
    const year = opts.year ?? SB.api.currentSeason('nfl');
    const [cur, last] = await Promise.all([loadSeason(year, opts.onProgress), loadSeason(year - 1, opts.onProgress)]);
    const epLast = fitEP(last);
    const epCur = fitEP(cur);
    const variants = opts.variants || {
      margin: { model: 'margin' },
      epa: { model: 'epa' },
      epaClean: { model: 'epa', wpBand: 0.1 },
      blend: { blend: { margin: 0.5, epaClean: 0.5 } },
    };
    // The QB layer (N04) carries passers' history from the season before each one.
    const qb = Object.values(variants).some((v) => v.model === 'qb');
    const before = qb ? await loadSeason(year - 2, opts.onProgress) : [];
    const R = {
      cur: gaps(cur, epLast.ep, { variants, prior: last, priorWeight: opts.priorWeight }),
      last: gaps(last, epCur.ep, { variants, prior: before, priorWeight: opts.priorWeight }),
    };
    const keys = [...Object.keys(variants), 'spread'];
    const report = { year, games: { cur: cur.length, last: last.length }, epSnaps: { last: epLast.n, cur: epCur.n }, seasons: {} };
    for (const [s, other] of [['cur', 'last'], ['last', 'cur']]) {
      const out = {};
      for (const k of keys) {
        const sc = fitScale(R[other], k);
        out[k] = score(R[s], k, sc);
        if (k !== 'margin') out[k].vsMargin = paired(R[s], k, sc, 'margin', fitScale(R[other], 'margin'));
      }
      report.seasons[s] = out;
    }
    return { report, rows: R, ep: { last: epLast, cur: epCur }, games: { cur, last } };
  }

  // ---------- N06: the QB layer weeks ahead (the season projection) ----------
  // The standings' season simulation plays every game left with one rating per
  // team. N04 graded the QB layer one week ahead knowing who started; the
  // projection has to name a starter for every game left, weeks before it. Here
  // each week W is a cut: ratings from the weeks before W, and every game from W
  // to the season's end predicted from them, the starter taken as the team's
  // latest one before W (what the projection can know, short of the depth chart).
  // Variants: margin; qb (that starter, ×1); qbHalf (×0.5); oracle (the starter
  // who did play: N04's setting, for reference). Graded by horizon (weeks ahead),
  // each variant's logistic scale fit on the other season; the paired difference
  // from margin bootstrapped by game (a game is predicted from several cuts).
  function ahead(games, ep, opts = {}) {
    const from = opts.from ?? 4;
    const ids = [...new Set(games.flatMap((g) => [g.home, g.away]))];
    const priorHist = new Map();
    for (const g of opts.prior || []) addQB(priorHist, g, ep, 0.5);
    const last = Math.max(...games.map((g) => g.week));
    const rows = [];
    for (let W = from; W <= last; W++) {
      const past = games.filter((g) => g.week < W);
      if (!past.length) continue;
      const M = solve(past, ids, MODELS.margin());
      const hist = new Map([...priorHist].map(([k, h]) => [k, { ...h }]));
      const starters = new Map();
      for (const g of past) {
        addQB(hist, g, ep);
        const q = qbOf(g, ep);
        for (const [t, n] of [[g.home, q.home], [g.away, q.away]]) if (n) (starters.get(t) || starters.set(t, []).get(t)).push(n);
      }
      const latest = (t) => (starters.get(t) || []).slice(-1)[0] || null;
      const adj = new Map(ids.map((t) => [t, 35 * qbAdjust(hist, starters, t, latest(t), {})]));
      const usualAdj = new Map(ids.map((t) => [t, 35 * qbAdjust(hist, starters, t, usualOf(starters.get(t)), {})]));
      for (const g of games) {
        if (g.week < W || g.hs === g.as) continue;
        const base = (M.r.get(g.home) ?? 0) - (M.r.get(g.away) ?? 0) + (g.neutral ? 0 : M.hfa);
        const qb = adj.get(g.home) - adj.get(g.away);
        const q = qbOf(g, ep);
        const oracle = 35 * (qbAdjust(hist, starters, g.home, q.home, {}) - qbAdjust(hist, starters, g.away, q.away, {}));
        const usual = usualAdj.get(g.home) - usualAdj.get(g.away);
        const h = g.week - W + 1;
        // What the projection can know: the next game's starter (the depth chart; here, who started), then latest or usual.
        rows.push({ id: g.id, W, h, win: g.hs > g.as ? 1 : 0, gap: { margin: base, qb: base + qb, qbHalf: base + qb / 2, usual: base + usual, oracle: base + oracle, nextLatest: base + (h === 1 ? oracle : qb), nextUsual: base + (h === 1 ? oracle : usual) } });
      }
    }
    return rows;
  }
  // A team's usual starter: the most starts so far (ties: the latest).
  function usualOf(list) {
    if (!list?.length) return null;
    const c = new Map();
    for (const n of list) c.set(n, (c.get(n) || 0) + 1);
    let best = null;
    for (const n of list) if (!best || c.get(n) >= c.get(best)) best = n;
    return best;
  }
  // Paired log-loss difference (a − b), bootstrapped by game.
  function pairedByGame(rows, a, sa, b, sb, B = 2000) {
    const l = (r, k, s) => {
      const p = 1 / (1 + Math.exp(-r.gap[k] / s));
      return Math.log(r.win ? p : 1 - p);
    };
    const by = new Map();
    for (const r of rows) {
      const x = by.get(r.id) || [0, 0];
      x[0] += l(r, a, sa) - l(r, b, sb);
      x[1]++;
      by.set(r.id, x);
    }
    const G = [...by.values()];
    const mean = (pick) => {
      let s = 0;
      let n = 0;
      for (let i = 0; i < G.length; i++) {
        const x = G[pick(i)];
        s += x[0];
        n += x[1];
      }
      return s / n;
    };
    const bs = [];
    for (let i = 0; i < B; i++) bs.push(mean(() => (Math.random() * G.length) | 0));
    bs.sort((x, y) => x - y);
    return { n: rows.length, games: G.length, mean: mean((i) => i), lo: bs[Math.floor(B * 0.05)], hi: bs[Math.floor(B * 0.95)] };
  }
  async function runAhead(opts = {}) {
    const year = opts.year ?? SB.api.currentSeason('nfl');
    const [cur, last, before] = await Promise.all([loadSeason(year, opts.onProgress), loadSeason(year - 1, opts.onProgress), loadSeason(year - 2, opts.onProgress)]);
    const epLast = fitEP(last);
    const epCur = fitEP(cur);
    const R = { cur: ahead(cur, epLast.ep, { prior: last }), last: ahead(last, epCur.ep, { prior: before }) };
    const keys = ['margin', 'qb', 'qbHalf', 'usual', 'nextLatest', 'nextUsual', 'oracle'];
    const bands = opts.bands || [[1, 1], [2, 4], [5, 9], [10, 99]];
    const report = {};
    for (const [s, other] of [['cur', 'last'], ['last', 'cur']]) {
      const out = {};
      for (const [lo, hi] of [[1, 99], ...bands]) {
        const rs = R[s].filter((r) => r.h >= lo && r.h <= hi);
        if (!rs.length) continue;
        // Scales fit on the other season, same horizons (far games are less sure).
        const os = R[other].filter((r) => r.h >= lo && r.h <= hi);
        const sc = Object.fromEntries(keys.map((k) => [k, fitScale(os.length ? os : R[other], k)]));
        const band = { rows: rs.length, scales: sc };
        for (const k of keys) {
          band[k] = score(rs, k, sc[k]);
          if (k !== 'margin') band[k].vsMargin = pairedByGame(rs, k, sc[k], 'margin', sc.margin);
        }
        out[`${lo}-${hi}`] = band;
      }
      report[s] = out;
    }
    return { report, rows: R };
  }

  // ---------- N05: live picks ----------
  // The live model is N04's: this season's margin ratings, moved by each team's
  // starting quarterback. Two pieces are fixed from the finished 2025 season so the
  // page reads only this season: the expected-points surface (fitEP on its 34,085
  // snaps, N01) and each passer's 2025 dropbacks on it (counted at half weight).
  const EP_2025 = [1.4472, -0.4, -0.5385, -0.9118, -0.2286, -0.9959, -0.5937, -0.3856, -0.5507, -1.3466, 6.1251, -1.1152, 0.5458, -0.5475, -0.3015, -0.7577, -0.6315, -0.8702, -0.4596, -0.8224, -0.3206, -0.8509, -0.6526, 6.2311, -0.5358, 0.1367, -1.0324, -0.3241, -0.4961, -0.9815, -1.0884, -0.2327, -0.856, 0.0088, -1.8278, 0.1897, 5.891, -0.4716, -0.1219, -0.523, -0.4945, -0.4174, -1.5397, -0.5367, -0.9674, -0.4456, -0.323, -0.4389, -2.0162, 4.1445, -0.2532, 0.029];
  // Passer -> [EPA, dropbacks] in 2025 (20+ dropbacks).
  const QB_2025 = { 'D.Prescott': [130.1, 665], 'J.Hurts': [46.4, 534], 'P.Mahomes': [114.2, 611], 'J.Herbert': [56.2, 620], 'M.Penix': [9.5, 313], 'B.Mayfield': [41, 627], 'J.Burrow': [35.9, 284], 'J.Flacco': [-35.8, 441], 'D.Jones': [92.4, 433], 'T.Tagovailoa': [-6.6, 433], 'G.Smith': [-65.4, 527], 'D.Maye': [208.1, 610], 'K.Murray': [13.7, 194], 'S.Rattler': [-10.2, 298], 'J.Fields': [-17.6, 264], 'A.Rodgers': [17.8, 542], 'J.Daniels': [17, 252], 'R.Wilson': [-13.1, 145], 'T.Lawrence': [55.5, 646], 'B.Young': [-2.5, 544], 'C.Ward': [-102.4, 626], 'B.Nix': [83.5, 681], 'S.Darnold': [63.8, 524], 'B.Purdy': [75.1, 317], 'J.Love': [116.3, 487], 'J.Goff': [113.8, 623], 'C.Stroud': [57.2, 481], 'M.Stafford': [163.3, 634], 'J.Allen': [105.7, 560], 'L.Jackson': [24.3, 368], 'J.McCarthy': [-40.4, 287], 'C.Williams': [58.1, 642], 'J.Browning': [-41.7, 140], 'M.Jones': [41.5, 313], 'M.Trubisky': [25.4, 37], 'T.Taylor': [-14.3, 170], 'M.Rudolph': [-2.3, 55], 'D.Gabriel': [-33.5, 222], 'C.Wentz': [7.2, 203], 'M.Brosmer': [-52.4, 87], 'M.Mariota': [14.3, 261], 'K.Cousins': [7.1, 285], 'T.Shough': [2, 377], 'J.Milton': [-5.7, 28], 'J.Dart': [20.2, 423], 'A.Dalton': [-7.5, 48], 'C.Rush': [-25.1, 57], 'D.Mills': [-10.3, 175], 'J.Brissett': [-5.1, 559], 'T.Lance': [-33.2, 66], 'T.Huntley': [14.3, 84], 'Q.Ewers': [-5.1, 94], 'K.Pickett': [-26.4, 55], 'R.Leonard': [-14.9, 70], 'J.Winston': [18.4, 71], 'M.Willis': [34.6, 47], 'S.Sanders': [-78.9, 253], 'B.Cook': [-79.1, 179], 'T.McKee': [-6.2, 50], 'P.Rivers': [-8.7, 97], 'J.Johnson': [10.3, 62], 'C.Oladokun': [-29.6, 66], 'C.Tune': [-19.6, 22], 'B.Allen': [-29, 31], "A.O'Connell": [-7, 24] };
  // The win chance's logistic scale for margin + QB, fit on both seasons' week-by-week
  // predictions pooled (N04's rows; margin alone fits 8).
  const SCALE = 7.75;
  const epLive = (down, dist, ytg) => features(down, dist, ytg).reduce((s, v, i) => s + v * EP_2025[i], 0);
  const CORE = 'https://sports.core.api.espn.com/v2/sports/football/leagues/nfl';
  const PICKS_KEY = 'sb.nflPicks';
  const OUT = /^(out|doubtful|injured reserve|suspension|physically unable)/i;
  const store = {
    get() {
      try {
        return JSON.parse(localStorage.getItem(PICKS_KEY) || '{}') || {};
      } catch (e) {
        return {};
      }
    },
    set(v) {
      try {
        localStorage.setItem(PICKS_KEY, JSON.stringify(v));
      } catch (e) {}
    },
  };
  const names = new Map(); // athlete id -> "T.Lawrence"
  async function nameOf(ref) {
    const id = /athletes\/(\d+)/.exec(ref)?.[1];
    if (!id) return null;
    if (!names.has(id)) {
      const a = await getJSON(ref.replace(/^http:/, 'https:')).catch(() => null);
      names.set(id, a ? { id, name: norm(a.shortName || a.displayName || ''), pos: a.position?.abbreviation } : null);
    }
    return names.get(id);
  }
  // Today's starter: the depth chart's first quarterback the injury report doesn't
  // rule out (out, doubtful, IR). Questionable plays.
  async function starter(team, year, out) {
    const dc = await getJSON(`${CORE}/seasons/${year}/teams/${team}/depthcharts`).catch(() => null);
    const qbs = (dc?.items || []).find((i) => i.positions?.qb)?.positions.qb.athletes || [];
    for (let i = 0; i < Math.min(qbs.length, 4); i++) {
      const a = await nameOf(qbs[i].athlete?.$ref || '');
      if (!a || out.has(a.id)) continue;
      return { ...a, depth: i + 1 };
    }
    return null;
  }
  const LONG = /^(injured reserve|physically unable|suspension)/i;
  const noVig = (h, a) => {
    const imp = (ml) => (ml == null || !Number.isFinite(ml) ? null : ml < 0 ? -ml / (100 - ml) : 100 / (100 + ml));
    const [x, y] = [imp(h), imp(a)];
    return x == null || y == null ? null : x / (x + y);
  };

  const live = { weeks: new Map(), at: 0, retryAt: 0, busy: null, error: null, seasonAt: 0 };
  // Predict a week: { week, games: [{ id, t, home, away, state, hs, as, qbH, qbA, pHome, market, spread }] }.
  async function predictWeek(year, W) {
    if (Date.now() - live.seasonAt > 6 * 36e5) {
      seasons.delete(year); // finals since the last read
      seasons.delete(`${year} playoffs`);
      live.seasonAt = Date.now();
    }
    // In the playoffs the earlier rounds count too, like any other week (N21).
    const games = W > WEEKS ? [...(await loadSeason(year)), ...(await loadPost(year))] : await loadSeason(year);
    live.games = games;
    const past = games.filter((g) => g.week < W);
    const ids = [...new Set(games.flatMap((g) => [g.home, g.away]))];
    const M = solve(past, ids, MODELS.margin());
    const hist = new Map(Object.entries(QB_2025).map(([k, [e, n]]) => [norm(k), { e: e * 0.5, n: n * 0.5 }]));
    const starters = new Map();
    for (const g of past) {
      addQB(hist, g, epLive);
      const q = qbOf(g, epLive);
      for (const [t, n] of [[g.home, q.home], [g.away, q.away]]) if (n) (starters.get(t) || starters.set(t, []).get(t)).push(n);
    }
    const j = await getJSON(weekURL(year, W));
    const out = [];
    for (const e of j.events || []) {
      if (!known(e)) continue;
      const c = e.competitions?.[0] || {};
      const side = (h) => c.competitors?.find((x) => x.homeAway === h) || {};
      const H = side('home');
      const A = side('away');
      const g = { id: e.id, week: W, t: Date.parse(e.date), home: String(H.team?.id), away: String(A.team?.id), abbrH: H.team?.abbreviation, abbrA: A.team?.abbreviation, state: e.status?.type?.state, hs: Number(H.score) || 0, as: Number(A.score) || 0, neutral: !!c.neutralSite };
      const o = c.odds?.[0];
      if (o) {
        g.spread = Number.isFinite(o.spread) ? o.spread : null;
        g.market = noVig(o.homeTeamOdds?.moneyLine, o.awayTeamOdds?.moneyLine);
        g.mlH = o.homeTeamOdds?.moneyLine ?? null;
        g.mlA = o.awayTeamOdds?.moneyLine ?? null;
      }
      if (g.state === 'pre') {
        // The game's injury report, then each side's starter.
        const sum = await getJSON(`${SITE}/summary?event=${e.id}`).catch(() => null);
        const ruled = new Set();
        const long = []; // N06: out for longer (IR, PUP, suspended), by name
        for (const t of sum?.injuries || [])
          for (const x of t.injuries || []) {
            if (OUT.test(x.status || '')) ruled.add(String(x.athlete?.id));
            if (LONG.test(x.status || '')) long.push(norm(x.athlete?.shortName || x.athlete?.displayName || ''));
          }
        g.longOut = long.filter(Boolean);
        // The moneylines (the scoreboard lists only the spread).
        const pc = (sum?.pickcenter || []).find((x) => x.homeTeamOdds?.moneyLine != null);
        if (pc) {
          g.market = noVig(pc.homeTeamOdds.moneyLine, pc.awayTeamOdds?.moneyLine);
          g.mlH = pc.homeTeamOdds.moneyLine;
          g.mlA = pc.awayTeamOdds?.moneyLine ?? null;
          if (Number.isFinite(pc.spread)) g.spread = pc.spread;
        }
        const [qH, qA] = await Promise.all([starter(g.home, year, ruled), starter(g.away, year, ruled)]);
        const last = (team) => (starters.get(team) || []).slice(-1)[0] || null;
        g.qbH = qH?.name || null;
        g.qbA = qA?.name || null;
        g.newH = !!(g.qbH && last(g.home) && g.qbH !== last(g.home));
        g.newA = !!(g.qbA && last(g.away) && g.qbA !== last(g.away));
        const o2 = {};
        const aH = qbAdjust(hist, starters, g.home, g.qbH, o2);
        const aA = qbAdjust(hist, starters, g.away, g.qbA, o2);
        g.qbPts = 35 * (aH - aA);
        g.marginGap = (M.r.get(g.home) ?? 0) - (M.r.get(g.away) ?? 0) + (g.neutral ? 0 : M.hfa);
        g.pHome = 1 / (1 + Math.exp(-(g.marginGap + g.qbPts) / SCALE));
        g.injAt = Date.now();
      }
      out.push(g);
    }
    return { week: W, games: out, at: Date.now() };
  }
  // ---------- N09: our own live win probability (Dec 2) ----------
  // ESPN's feed carries a win probability on every play; the NFL stat has two
  // pieces ESPN's doesn't share: the expected points of the ball (N01) and a
  // pre-game line with the quarterbacks (N04/N07). The model: the final margin
  // (home side) expected as lead + a × the ball's expected points + b × the
  // pre-game line × the share of the game left; its spread σ × √(share left + c).
  // Home win chance: Φ(mean / spread). Four numbers, fit on one season's snaps and
  // graded on the other's against ESPN's chance at the same moment (the row
  // before the snap: ESPN's number is after its play), bootstrapped by game.
  const WP_DEFAULT = { a: 1, b: 1, s: 13.5, c: 0.01 };
  function wpOf(st, prm = WP_LIVE) {
    // st: { lead, ep (home side), left (seconds left in the game; OT: in the period), gap }
    const tau = Math.max(0, st.left) / 3600;
    // k (seconds): the ball's expected points fade as its half runs out (1 − e^(−left in half / k)).
    const fade = prm.k && st.leftHalf != null ? 1 - Math.exp(-Math.max(0, st.leftHalf) / prm.k) : 1;
    const mean = st.lead + prm.a * fade * (st.ep || 0) + prm.b * (st.gap || 0) * tau;
    const sd = prm.s * Math.sqrt(tau + prm.c);
    return SB.proj.normCdf(mean / sd);
  }
  // Every snap with a down, as a state before it: [gameIdx, lead, ep, left, espnWP, period].
  function wpRows(games, ep) {
    const rows = [];
    games.forEach((g, gi) => {
      let hs = 0;
      let as = 0;
      let wpPrev = 0.5;
      for (const p of g.plays) {
        if (p[1] >= 1 && p[1] <= 4 && p[3] > 0) {
          const per = p[4];
          const left = per <= 2 ? p[5] + 1800 : per <= 4 ? p[5] : p[5];
          const e = ep(p[1], p[2], p[3]);
          rows.push([gi, hs - as, p[0] === g.home ? e : -e, left, wpPrev, per, p[5]]);
        }
        if (Number.isFinite(p[7])) hs = p[7];
        if (Number.isFinite(p[8])) as = p[8];
        if (p[9] != null) wpPrev = p[9];
      }
    });
    return rows;
  }
  function wpLL(rows, games, gapOf, prm) {
    let s = 0;
    let n = 0;
    for (const r of rows) {
      const g = games[r[0]];
      if (g.hs === g.as) continue;
      const p = Math.min(1 - 1e-6, Math.max(1e-6, wpOf({ lead: r[1], ep: r[2], left: r[3], leftHalf: r[6], gap: gapOf(g) }, prm)));
      s += Math.log(g.hs > g.as ? p : 1 - p);
      n++;
    }
    return s / n;
  }
  // Coordinate search with shrinking steps (four smooth numbers).
  function fitWP(rows, games, gapOf, keys = ['a', 'b', 's', 'c'], start = WP_DEFAULT) {
    const prm = { ...start };
    const step = { a: 0.3, b: 0.3, s: 3, c: 0.02, k: 40 };
    let best = wpLL(rows, games, gapOf, prm);
    for (let it = 0; it < 40; it++) {
      let moved = false;
      for (const k of keys)
        for (const dir of [1, -1]) {
          const t = { ...prm, [k]: prm[k] + dir * step[k] };
          if (t.s <= 1 || t.c < 0.001 || (t.k != null && t.k < 1)) continue;
          const v = wpLL(rows, games, gapOf, t);
          if (v > best) (best = v), Object.assign(prm, t), (moved = true);
        }
      if (!moved) for (const k of keys) step[k] /= 2;
    }
    return { prm, ll: best };
  }
  async function runWP(opts = {}) {
    const year = opts.year ?? SB.api.currentSeason('nfl');
    const [cur, last, before] = await Promise.all([loadSeason(year), loadSeason(year - 1), loadSeason(year - 2)]);
    const eps = { cur: fitEP(last).ep, last: fitEP(cur).ep }; // each season's EP from the other
    // Pre-game lines: margin + QB (N04/N07), each week from the weeks before (week 4 on).
    const lines = {};
    for (const [s, games, prior] of [['cur', cur, last], ['last', last, before]]) {
      const m = new Map();
      for (const r of gaps(games, eps[s], { variants: { qb: { model: 'qb' } }, prior })) m.set(r.id, { qb: r.gap.qb, spread: r.gap.spread });
      lines[s] = m;
    }
    const S = {};
    for (const s of ['cur', 'last']) {
      const games = (s === 'cur' ? cur : last).filter((g) => lines[s].has(g.id));
      S[s] = { games, rows: wpRows(games, eps[s]) };
    }
    const gapFns = {
      fade: (s) => (g) => lines[s].get(g.id)?.qb ?? 0,
      ours: (s) => (g) => lines[s].get(g.id)?.qb ?? 0,
      spread: (s) => (g) => lines[s].get(g.id)?.spread ?? 0,
      none: () => () => 0,
    };
    const report = {};
    for (const [s, other] of [['cur', 'last'], ['last', 'cur']]) {
      const out = { snaps: S[s].rows.length, games: S[s].games.length };
      const fits = {};
      for (const [k, fn] of Object.entries(gapFns)) fits[k] = fitWP(S[other].rows, S[other].games, fn(other), k === 'none' ? ['a', 's', 'c'] : k === 'fade' ? ['a', 'b', 's', 'c', 'k'] : undefined, k === 'fade' ? { ...WP_DEFAULT, k: 120 } : WP_DEFAULT).prm;
      out.params = fits;
      // Per snap log-loss: ours (each prior), ESPN's; paired by game against ESPN.
      const games = S[s].games;
      const per = (fn, prm) => S[s].rows.map((r) => {
        const g = games[r[0]];
        const p = prm ? wpOf({ lead: r[1], ep: r[2], left: r[3], leftHalf: r[6], gap: fn(g) }, prm) : r[4];
        const q = Math.min(1 - 1e-6, Math.max(1e-6, p));
        return g.hs === g.as ? null : Math.log(g.hs > g.as ? q : 1 - q);
      });
      const espn = per(null, null);
      const by = (vals) => {
        const m = new Map();
        S[s].rows.forEach((r, i) => {
          if (vals[i] == null) return;
          const x = m.get(r[0]) || [0, 0];
          x[0] += vals[i];
          x[1]++;
          m.set(r[0], x);
        });
        return m;
      };
      const boot = (d) => {
        const G = [...by(d).values()];
        const mean = (pick) => {
          let a = 0;
          let n = 0;
          for (let i = 0; i < G.length; i++) {
            const x = G[pick(i)];
            a += x[0];
            n += x[1];
          }
          return a / n;
        };
        const bs = [];
        for (let i = 0; i < 2000; i++) bs.push(mean(() => (Math.random() * G.length) | 0));
        bs.sort((x, y) => x - y);
        return { mean: mean((i) => i), lo: bs[100], hi: bs[1900] };
      };
      const avg = (v, f = () => true) => {
        let a = 0;
        let n = 0;
        v.forEach((x, i) => x != null && f(S[s].rows[i]) && ((a += x), n++));
        return a / n;
      };
      out.espn = avg(espn);
      for (const [k, fn] of Object.entries(gapFns)) {
        const v = per(fn(s), fits[k]);
        out[k] = { ll: avg(v), vsEspn: boot(v.map((x, i) => (x == null ? null : x - espn[i]))) };
        out[k].lastFive = +(avg(v, (r) => r[6] < 300) - avg(espn, (r) => r[6] < 300)).toFixed(4); // each half's last 5 minutes
        out[k].byQuarter = [1, 2, 3, 4, 5].map((q) => +(avg(v, (r) => (q < 5 ? r[5] === q : r[5] >= 5)) - avg(espn, (r) => (q < 5 ? r[5] === q : r[5] >= 5))).toFixed(4));
      }
      report[s] = out;
    }
    return report;
  }
  // The live numbers (N09, adopted): fit on both seasons' snaps pooled (50,790,
  // week 4 on), the 2025 EP surface and the margin + QB line the picks use.
  const WP_LIVE = { a: 0.865, b: 1.6, s: 19.54, c: 0.0053 };

  // The last kick (N20, Dec 22). Down 1-3 with the ball and seconds left, only a
  // field goal is likely to matter, and the ball's expected points (a whole drive's
  // worth) gave the trailing team 50% where it won 32%. So the chance is the kick's
  // from here (N10's make chance; half of it when it only ties), never under 4% (a
  // long heave), fully from 10 seconds down and not at all from 20 up.
  const HEAVE = 0.04;
  function lastKick(p, st) {
    // p: the home side's chance; st: { lead (home side), left, offHome, ytg }
    const behind = st.offHome ? -st.lead : st.lead;
    if (!(behind >= 1 && behind <= 3) || !(st.ytg > 0) || st.left >= 20) return p;
    const kick = st.ytg + 17;
    const make = kick > 70 ? 0 : 1 / (1 + Math.exp(-(FOURTH.fg[0] + FOURTH.fg[1] * kick)));
    const off = Math.max(HEAVE, behind === 3 ? make / 2 : make);
    const w = st.left <= 10 ? 1 : (20 - st.left) / 10;
    return w * (st.offHome ? off : 1 - off) + (1 - w) * p;
  }

  // Live (js/engine-nfl.js): a game's win chance function, or null when there's no
  // pre-game line for it (the picks' chance before kickoff, locked or not; N09 says
  // the model without one is worse than ESPN's early on, so ESPN's stays then).
  // The function takes { lead, down, dist, ytg, pos, off, left } (home side lead;
  // the ball after the play; seconds left; snap: a
  // regulation snap is still to come) and gives the home side's chance.
  function wpFn(eventId, home, abbrs) {
    const id = String(eventId);
    const locked = store.get()[id];
    const pred = [...live.weeks.values()].flatMap((w) => w.games).find((x) => x.id === id);
    const p = locked?.pHome ?? pred?.pHome;
    if (p == null || !(p > 0 && p < 1)) return null;
    const gap = SCALE * Math.log(p / (1 - p));
    return (st) => {
      let ep = 0;
      let ball = null; // yards to the end zone, with a down to play
      if (st.down >= 1 && st.down <= 4 && st.ytg > 0 && st.off) {
        const m = /^([A-Z]+)?\s*(\d+)$/.exec(String(st.pos || '').trim());
        const ytg = !m ? st.ytg : !m[1] ? Number(m[2]) : m[1] === abbrs[st.off] ? 100 - Number(m[2]) : Number(m[2]);
        const e = epLive(st.down, st.dist || 10, ytg);
        ep = st.off === String(home) ? e : -e;
        ball = ytg;
      }
      const p = wpOf({ lead: st.lead, ep, left: st.left, gap });
      return ball && st.snap ? lastKick(p, { lead: st.lead, left: st.left, offHome: st.off === String(home), ytg: ball }) : p;
    };
  }

  // ---------- N11 / I08: the pre-game watch index's closeness, from the pick ----------
  // Before kickoff the index's tension is a guess at a close game: today, similar
  // records (js/watch.js). The NFL stat's pick says it directly (a 50% game is the
  // likeliest close one). Graded on how close each game turned out: its average
  // leverage (1 − |2 × ESPN's win chance − 1| over every snap: the time it spent in
  // doubt) and whether it ended within 8. Records as of the morning of each game,
  // scored the index's way (wins + a prior of recordPrior wins and losses); the pick
  // from the weeks before (week 4 on). Correlations, and their difference
  // bootstrapped by game.
  async function runPre(opts = {}) {
    const year = opts.year ?? SB.api.currentSeason('nfl');
    const prior = opts.recordPrior ?? 3;
    const [cur, last, before] = await Promise.all([loadSeason(year), loadSeason(year - 1), loadSeason(year - 2)]);
    const out = {};
    for (const [s, games, prev] of [['cur', cur, last], ['last', last, before]]) {
      const lines = new Map(gaps(games, epLive, { variants: { qb: { model: 'qb' } }, prior: prev }).map((r) => [r.id, r.gap.qb]));
      const rec = new Map();
      const rows = [];
      for (const g of games.slice().sort((a, b) => a.t - b.t)) {
        const r = (t) => rec.get(t) || { w: 0, l: 0, t: 0 };
        const str = (x) => (x.w + x.t / 2 + prior) / (x.w + x.l + x.t + 2 * prior);
        const line = lines.get(g.id);
        if (line != null) {
          let lev = 0;
          let n = 0;
          for (const p of g.plays) if (p[9] != null) (lev += 1 - Math.abs(2 * p[9] - 1)), n++;
          const pH = 1 / (1 + Math.exp(-line / SCALE));
          rows.push({ id: g.id, lev: n ? lev / n : null, close: Math.abs(g.hs - g.as) <= 8 ? 1 : 0, recGap: Math.abs(str(r(g.home)) - str(r(g.away))), pickGap: Math.abs(pH - 0.5) });
        }
        const [hw, aw] = g.hs > g.as ? ['w', 'l'] : g.hs < g.as ? ['l', 'w'] : ['t', 't'];
        const H = { ...r(g.home) };
        const A = { ...r(g.away) };
        H[hw]++;
        A[aw]++;
        rec.set(g.home, H);
        rec.set(g.away, A);
      }
      const R = rows.filter((x) => x.lev != null);
      const corr = (xs, ys) => {
        const n = xs.length;
        const mx = xs.reduce((a, b) => a + b, 0) / n;
        const my = ys.reduce((a, b) => a + b, 0) / n;
        let sxy = 0;
        let sxx = 0;
        let syy = 0;
        for (let i = 0; i < n; i++) (sxy += (xs[i] - mx) * (ys[i] - my)), (sxx += (xs[i] - mx) ** 2), (syy += (ys[i] - my) ** 2);
        return sxy / Math.sqrt(sxx * syy);
      };
      const res = { games: R.length };
      for (const target of ['lev', 'close']) {
        // Closer guesses should go with closer games: correlate −gap with the target.
        const c = (rs, k) => corr(rs.map((x) => -x[k]), rs.map((x) => x[target]));
        const bs = [];
        for (let b = 0; b < 2000; b++) {
          const rs = R.map(() => R[(Math.random() * R.length) | 0]);
          bs.push(c(rs, 'pickGap') - c(rs, 'recGap'));
        }
        bs.sort((x, y) => x - y);
        res[target] = { records: +c(R, 'recGap').toFixed(3), pick: +c(R, 'pickGap').toFixed(3), diff: +(c(R, 'pickGap') - c(R, 'recGap')).toFixed(3), lo: +bs[100].toFixed(3), hi: +bs[1900].toFixed(3) };
      }
      out[s] = res;
    }
    return out;
  }

  // ---------- N10: fourth downs (Dec 2) ----------
  // Each fourth down's three choices priced in expected points (the offense's),
  // on the EP surface (N01: the next score in the half, so a score ends the count):
  //   go: converts with chance conv(distance) → 1st & 10 at the line to gain
  //       (or a touchdown, 7, when the line to gain is the goal line); fails → the
  //       other side's ball at the spot (minus its expected points);
  //   field goal: makes with chance fg(kick length = yards to go + 17) → 3; misses →
  //       the other side's ball at the spot of the kick (the 20 if inside it);
  //   punt: the other side's expected points where punts from there end up, a line
  //       in the yards to go (punts from inside the 35 hardly happen; it's extrapolated).
  // conv and fg are logistic (conv in log distance), fit with the punt line on
  // every fourth down of a season (fit4th). Expected points, not win chance: late
  // in close games the clock and score matter more than this knows.
  function logit2(xs, ys) {
    let a = 0;
    let b = 0;
    for (let it = 0; it < 50; it++) {
      let g0 = 0;
      let g1 = 0;
      let h00 = 0;
      let h01 = 0;
      let h11 = 0;
      for (let i = 0; i < xs.length; i++) {
        const p = 1 / (1 + Math.exp(-(a + b * xs[i])));
        const w = p * (1 - p);
        g0 += ys[i] - p;
        g1 += (ys[i] - p) * xs[i];
        h00 += w;
        h01 += w * xs[i];
        h11 += w * xs[i] * xs[i];
      }
      const det = h00 * h11 - h01 * h01;
      if (!det) break;
      a += (h11 * g0 - h01 * g1) / det;
      b += (h00 * g1 - h01 * g0) / det;
    }
    return [a, b];
  }
  function fit4th(games, ep) {
    const go = { x: [], y: [] };
    const fg = { x: [], y: [] };
    const punt = [];
    const counts = { go: 0, fg: 0, punt: 0 };
    for (const g of games) {
      const P = g.plays;
      for (let i = 0; i < P.length; i++) {
        const p = P[i];
        if (p[1] !== 4 || !(p[3] > 0)) continue;
        const prev = P[i - 1];
        const [h0, a0] = prev ? [prev[7], prev[8]] : [0, 0];
        const mine = (p[0] === g.home ? p[7] - h0 : p[8] - a0) || 0;
        const theirs = (p[0] === g.home ? p[8] - a0 : p[7] - h0) || 0;
        const nx = P[i + 1];
        const sameHalf = nx && half(nx[4]) === half(p[4]);
        if (p[13] === 2) {
          fg.x.push(p[3] + 17);
          fg.y.push(mine === 3 ? 1 : 0);
          counts.fg++;
        } else if (p[13] === 1) {
          if (mine || theirs || !sameHalf || nx[0] === p[0] || !(nx[1] >= 1)) continue;
          punt.push([p[3], -ep(nx[1], nx[2], nx[3])]);
          counts.punt++;
        } else if (p[6] === 1) {
          const ok = mine >= 6 || (!theirs && sameHalf && nx[0] === p[0]);
          go.x.push(Math.log(Math.max(1, p[2])));
          go.y.push(ok ? 1 : 0);
          counts.go++;
        }
      }
    }
    // The punt line: least squares of the result on the yards to go.
    let sx = 0;
    let sy = 0;
    let sxx = 0;
    let sxy = 0;
    for (const [x, y] of punt) (sx += x), (sy += y), (sxx += x * x), (sxy += x * y);
    const n = punt.length;
    const pb = (n * sxy - sx * sy) / (n * sxx - sx * sx);
    return { conv: logit2(go.x, go.y), fg: logit2(fg.x, fg.y), punt: [(sy - pb * sx) / n, pb], counts };
  }
  // A fourth down's choices: { go, fg, punt, conv, make, best } in the offense's
  // expected points. st: { dist, ytg }.
  function fourth(st, prm = FOURTH, ep = epLive) {
    const { dist, ytg } = st;
    const sig = (z) => 1 / (1 + Math.exp(-z));
    const conv = sig(prm.conv[0] + prm.conv[1] * Math.log(Math.max(1, dist)));
    const gain = ytg - dist;
    const success = gain <= 0 ? 7 : ep(1, Math.min(10, gain), gain);
    const go = conv * success - (1 - conv) * ep(1, 10, 100 - ytg);
    const kick = ytg + 17;
    const make = kick > 70 ? 0 : sig(prm.fg[0] + prm.fg[1] * kick);
    const miss = ytg + 7 <= 20 ? 80 : 100 - (ytg + 7);
    const fg = make * 3 - (1 - make) * ep(1, 10, miss);
    const punt = ytg <= 40 ? null : prm.punt[0] + prm.punt[1] * ytg; // no punting from the 40 in (it'd be into the end zone)
    const opts = [['go', go], ['fg', make > 0.05 ? fg : null], ['punt', punt]].filter((x) => x[1] != null);
    const best = opts.sort((a, b) => b[1] - a[1])[0][0];
    return { go, fg: make > 0.05 ? fg : null, punt, conv, make, best };
  }
  // N10's numbers: fit4th on 2025 and this season pooled (1,426 tries, 1,678 field
  // goals, 3,237 punts; each season alone fits within a few points of these).
  const FOURTH = { conv: [0.7225, -0.5959], fg: [5.5748, -0.0896], punt: [1.7697, -0.0434] };

  // ---------- Live expected points, for Focus mode (Nov 30) ----------
  // The game in focus (js/engine-nfl.js rows: off, s/e {down, dist, ytg}, the
  // score after the play, scrimmage): each run or pass snap's EPA on the 2025
  // surface, as N01 counts it. After the snap: its points if it scored (a touchdown
  // 7 for whoever scored it, a safety −2), else the snap's end state (the next
  // snap's start when it has one: ESPN's end yardsToEndzone isn't always filled),
  // from the offense's side (a change of possession flips the sign), else 0 (the
  // half ends). Punts, kicks and kneels get none (their field position in the feed
  // is unreliable, N01). Returns Map(play -> { epa, qb }) plus per-side totals.
  function liveEPA(g, plays) {
    const out = new Map();
    const isRun = (p) => p.scrimmage && p.off && p.s?.down >= 1 && p.s.down <= 4 && p.s.ytg > 0 && SCRIMMAGE.test(p.type || "") && !SPECIAL.test(p.type || '') && !NOT_A_SNAP.test(p.text || '');
    const withDown = (p) => p && !p.admin && p.off && p.s?.down >= 1 && p.s.down <= 4 && p.s.ytg > 0;
    const halfOf = (p) => (p.period <= 2 ? 1 : p.period <= 4 ? 2 : p.period);
    // Yards to the end zone from "SEA 49", as compact() reads it (ESPN's number is
    // off on punts and field goals).
    const abbr = { [String(g.home.id)]: g.home.abbr, [String(g.away.id)]: g.away.abbr };
    const ytg = (q) => {
      const m = /^([A-Z]+)?\s*(\d+)$/.exec(String(q.s.pos || '').trim());
      if (!m) return q.s.ytg;
      const n = Number(m[2]);
      if (!m[1]) return n;
      return m[1] === abbr[q.off] ? 100 - n : n;
    };
    let prevH = 0;
    let prevA = 0;
    for (let i = 0; i < plays.length; i++) {
      const p = plays[i];
      const dh = (p.home ?? prevH) - prevH;
      const da = (p.away ?? prevA) - prevA;
      prevH = p.home ?? prevH;
      prevA = p.away ?? prevA;
      if (!isRun(p)) continue;
      const before = epLive(p.s.down, p.s.dist || 10, ytg(p));
      const offHome = p.off === String(g.home.id);
      const [mine, theirs] = offHome ? [dh, da] : [da, dh];
      let after = null;
      if (mine >= 6) after = 7;
      else if (theirs >= 6) after = -7;
      else if (theirs === 2) after = -2;
      else {
        // The next snap with a down in the same half (skipping timeouts and the like).
        let nx = null;
        for (let j = i + 1; j < plays.length; j++) {
          const q = plays[j];
          if (halfOf(q) !== halfOf(p)) break;
          if (withDown(q)) {
            nx = q;
            break;
          }
          if (q.kickoff) break; // a score we didn't see: leave it
        }
        if (nx) {
          const v = epLive(nx.s.down, nx.s.dist || 10, ytg(nx));
          after = nx.off === p.off ? v : -v;
        } else if (i === plays.length - 1 && !/end of (half|game|regulation)/i.test(p.text || '')) continue; // the latest snap: not settled yet
        else after = 0;
      }
      out.set(p, { epa: after - before, qb: norm(PASSER.exec(p.text || '')?.[1]), pass: /pass|sack|interception|scramble/i.test(`${p.type} ${p.text}`) });
    }
    return out;
  }
  // Every fourth down's call (N10): Map(play -> { choice, r (fourth()), lost, late }).
  // choice: what the offense did (go, fg, punt); lost: the best choice's expected
  // points minus the one made (0 when it was the best). Late: the 4th quarter's last
  // 5 minutes (or overtime) within 8 points, where the clock and score matter more
  // than expected points know: shown, not judged.
  function liveFourth(g, plays) {
    const out = new Map();
    const abbr = { [String(g.home.id)]: g.home.abbr, [String(g.away.id)]: g.away.abbr };
    for (const p of plays) {
      if (p.admin || p.s?.down !== 4 || !(p.s.ytg > 0) || !p.off) continue;
      const t = `${p.type} ${p.text}`;
      if (/penalty/i.test(p.type || '') || /no play/i.test(p.text || '') || /timeout/i.test(t)) continue;
      const choice = /punt/i.test(p.type || '') ? 'punt' : /field goal/i.test(p.type || '') ? 'fg' : p.scrimmage && SCRIMMAGE.test(p.type || '') ? 'go' : null;
      if (!choice) continue;
      const m = /^([A-Z]+)?\s*(\d+)$/.exec(String(p.s.pos || '').trim());
      const ytg = !m ? p.s.ytg : !m[1] ? Number(m[2]) : m[1] === abbr[p.off] ? 100 - Number(m[2]) : Number(m[2]);
      const r = fourth({ dist: p.s.dist || 1, ytg });
      const made = r[choice] ?? null;
      const lost = made == null ? null : Math.max(0, r[r.best] - made);
      const lead = (p.off === String(g.home.id) ? 1 : -1) * ((p.home ?? 0) - (p.away ?? 0));
      const late = p.period >= 5 || (p.period === 4 && (p.elapsed ?? 0) >= 3300 && Math.abs(lead) <= 8);
      out.set(p, { choice, r, lost, late, ytg });
    }
    return out;
  }
  // A passer's value now (EPA a dropback, 2025 at half weight plus this season, the
  // QB layer's shrinkage) and points a game over a backup, from the picks' season.
  function qbNow(name) {
    const games = live.games;
    if (!games || !name) return null;
    if (!qbNow.memo || qbNow.memo.n !== games.length) {
      const hist = new Map(Object.entries(QB_2025).map(([k, [e, n]]) => [norm(k), { e: e * 0.5, n: n * 0.5 }]));
      const season = new Map();
      for (const g of games) {
        addQB(hist, g, epLive);
        addQB(season, g, epLive);
      }
      let E = 0;
      let N = 0;
      for (const h of hist.values()) (E += h.e), (N += h.n);
      qbNow.memo = { n: games.length, hist, season, base: (N ? E / N : 0) - 0.2, basePlanned: (N ? E / N : 0) + PLANNED_SHIFT, planned: plannedOf(games) };
    }
    const { hist, season, base, basePlanned, planned } = qbNow.memo;
    const h = hist.get(name);
    const s = season.get(name);
    const b = planned.has(name) ? basePlanned : base;
    const value = h ? (h.e + 200 * b) / (h.n + 200) : b;
    return { rating: (value - base) * 35, season: s && s.n ? s.e / s.n : null, db: s?.n || 0 };
  }

  // ---------- N06: each team's quarterback, for the season projection ----------
  // The standings' simulation (js/standings-nfl.js) plays every game left with
  // one rating a team: the margin rating plus this, the picks' QB adjustment in
  // points (35 × today's starter's value minus his team's earlier starters').
  // W null (the projection from now): passers' history through every final, the
  // starter the team's next game names (the depth chart and injury report, as the
  // picks read them), else its latest. W a week (the projection from that week's
  // start): history from the weeks before it, the starter its week-W pick named
  // (locked at kickoff), else who started that game, else its latest before.
  // N06's backtest: the named starter helps only in the game he's named for; for
  // the games after it, the team's usual starter (the most starts) was the best
  // guess (about even with margin alone; the latest starter did worse), so
  // pts is for the team's next game and ptsUsual for every game after it; a usual
  // starter on IR, PUP or suspended gives way to the named one. (The depth chart's
  // first QB was tried as "usual": ESPN moves a backup up for a one-week injury
  // too, so it played the Patriots' backup the rest of the season. A benching,
  // like the Raiders', stays a known miss until the starter has the most starts.)
  // Returns Map(team -> { qb, how, pts, usual, ptsUsual }) or null before the picks load.
  const teamMemo = new Map();
  function teamQB(W = null) {
    const games = live.games;
    if (!games) return null;
    const key = `${W}|${live.at}|${games.length}`;
    if (teamMemo.has(key)) return teamMemo.get(key);
    const past = W ? games.filter((g) => g.week < W) : games;
    const hist = new Map(Object.entries(QB_2025).map(([k, [e, n]]) => [norm(k), { e: e * 0.5, n: n * 0.5 }]));
    const starters = new Map();
    for (const g of past.slice().sort((a, b) => a.t - b.t)) {
      addQB(hist, g, epLive);
      const q = qbOf(g, epLive);
      for (const [t, n] of [[g.home, q.home], [g.away, q.away]]) if (n) (starters.get(t) || starters.set(t, []).get(t)).push(n);
    }
    const named = new Map(); // team -> [starter, how]
    const longOut = new Set(); // passers out for longer (IR, PUP, suspended)
    const picks = store.get();
    const wks = [...live.weeks.keys()].sort((a, b) => a - b).filter((w) => (W ? w === W : true));
    for (const w of wks)
      for (const g of live.weeks.get(w).games) {
        if (!W && g.state !== 'pre') continue;
        const p = picks[g.id];
        const played = W && g.state === 'post' ? games.find((x) => x.id === g.id) : null;
        const q = played ? qbOf(played, epLive) : null;
        for (const x of g.longOut || []) longOut.add(x);
        for (const [t, n, k] of [[g.home, g.qbH ?? p?.qbH, 'home'], [g.away, g.qbA ?? p?.qbA, 'away']]) {
          if (named.has(t)) continue;
          if (n) named.set(t, [n, W ? 'the week’s pick' : 'next game’s depth chart']);
          else if (q?.[k]) named.set(t, [q[k], 'started the game']);
        }
      }
    const out = new Map();
    for (const t of new Set([...starters.keys(), ...named.keys()])) {
      const latest = (starters.get(t) || []).slice(-1)[0] || null;
      const [qb, how] = named.get(t) || [latest, 'latest starter'];
      const was = starters.get(t) || [];
      const most = usualOf(was);
      const usual = most && !longOut.has(most) ? most : qb || most;
      // ptsBackup: a backup-level passer (no history: the league − 0.2) in his place.
      out.set(t, { qb, how, pts: 35 * qbAdjust(hist, starters, t, qb, {}), usual, ptsUsual: 35 * qbAdjust(hist, starters, t, usual, {}), ptsBackup: 35 * qbAdjust(hist, starters, t, ' backup', {}) });
    }
    if (teamMemo.size > 8) teamMemo.clear();
    teamMemo.set(key, out);
    return out;
  }

  // Lock: a game's pick is the last one made before kickoff; after it, it stays.
  // Settle: the result at the final. Made after kickoff (first seen late): flagged.
  function record(wk) {
    const picks = store.get();
    let changed = false;
    for (const g of wk.games) {
      const p = picks[g.id];
      if (g.state === 'pre' && g.pHome != null && Date.now() < g.t) {
        picks[g.id] = { week: g.week, t: g.t, home: g.home, away: g.away, abbrH: g.abbrH, abbrA: g.abbrA, side: g.pHome >= 0.5 ? 'home' : 'away', conf: +Math.max(g.pHome, 1 - g.pHome).toFixed(3), pHome: +g.pHome.toFixed(3), qbH: g.qbH, qbA: g.qbA, market: g.market == null ? null : +g.market.toFixed(3), spread: g.spread ?? null, mlH: g.mlH ?? null, mlA: g.mlA ?? null, at: Date.now() };
        changed = true;
      } else if (p && g.state === 'post' && p.won == null && g.hs !== g.as) {
        p.won = (g.hs > g.as) === (p.side === 'home');
        p.final = `${g.as}–${g.hs}`;
        changed = true;
      }
    }
    if (changed) store.set(picks);
  }
  async function refresh() {
    if (live.busy) return live.busy;
    live.busy = (async () => {
      try {
        const year = SB.api.currentSeason('nfl');
        const now = await getJSON(`${SITE}/scoreboard`);
        const cw = weekOf(now);
        if (!cw) {
          // The off-season: there's nothing to pick, and that counts
          // as read (at 0 means "not read yet" to tick() and the logger).
          live.at = Date.now();
          live.error = null;
          return;
        }
        // Last week (to settle its last picks), this week and the next.
        const wks = [cw];
        if (cw > 1) wks.unshift(cw - 1);
        if (cw < LAST) wks.push(cw + 1);
        for (const W of wks) {
          const wk = await predictWeek(year, W);
          live.weeks.set(W, wk);
          record(wk);
        }
        live.at = Date.now();
        live.error = null;
        SB.boneZone?.bets?.trackNfl?.(); // the slate's NFL best bet (js/bonezone.js)
      } catch (e) {
        live.error = 'Couldn’t read this week’s games for the picks.';
        live.retryAt = Date.now() + 60e3;
      } finally {
        live.busy = null;
        SB.standings?.redraw?.();
      }
    })();
    return live.busy;
  }
  // From the app's loop: every 3 hours, every 30 minutes in the 6 hours before a
  // kickoff, every 10 in the last hour (the injury report and depth chart move).
  function tick() {
    if (live.busy || Date.now() < live.retryAt) return;
    const next = Math.min(...[...live.weeks.values()].flatMap((w) => w.games.filter((g) => g.state === 'pre' && g.t > Date.now()).map((g) => g.t)));
    const to = next - Date.now();
    const every = !Number.isFinite(to) ? 3 * 36e5 : to < 36e5 ? 10 * 60e3 : to < 6 * 36e5 ? 30 * 60e3 : 3 * 36e5;
    if (Date.now() - live.at >= every) refresh();
  }

  // ---------- the picks on the NFL standings page ----------
  const pct = (p) => `${Math.round(p * 100)}%`;
  function picksHTML() {
    const esc = (s) => SB.ui.esc(String(s ?? ''));
    const weeks = [...live.weeks.values()].filter((w) => w.games.some((g) => g.state !== 'post')).sort((a, b) => a.week - b.week);
    const picks = store.get();
    const graded = Object.values(picks).filter((p) => p.won != null);
    const right = graded.filter((p) => p.won).length;
    // The market's favorite on the same games: who won against who it favored.
    const winner = (p) => (p.won ? p.side : p.side === 'home' ? 'away' : 'home');
    const favRight = graded.filter((p) => p.market != null && (p.market >= 0.5 ? 'home' : 'away') === winner(p)).length;
    if (!weeks.length)
      return `<h3 class="ptable-sub st-sub">Picks <small>the NFL stat: margin + quarterback</small></h3><p class="st-note">${live.error ? esc(live.error) : live.at ? `No games to pick right now.${graded.length ? ` Record so far: ${right}–${graded.length - right}, the market's favorite ${favRight} of those ${graded.length}.` : ''}` : 'Reading the season, depth charts and injury reports…'}</p>`;
    const row = (g) => {
      const p = picks[g.id];
      const locked = p && Date.now() >= g.t;
      const pH = locked ? p.pHome : g.pHome ?? p?.pHome;
      if (pH == null) return '';
      const side = pH >= 0.5 ? 'home' : 'away';
      const pick = side === 'home' ? g.abbrH : g.abbrA;
      const conf = Math.max(pH, 1 - pH);
      const mkt = g.market != null ? (side === 'home' ? g.market : 1 - g.market) : null;
      const qb = (name, isNew) => (name ? `${esc(name)}${isNew ? ' <small title="Not the team’s last starter">new</small>' : ''}` : '<small>?</small>');
      const qbH = locked ? p.qbH : g.qbH;
      const qbA = locked ? p.qbA : g.qbA;
      const res = g.state === 'post' && p?.won != null ? (p.won ? ' ✓' : ' ✗') : '';
      const when = g.state === 'post' ? `${g.as}–${g.hs}` : g.state === 'in' ? 'live' : new Date(g.t).toLocaleString([], { weekday: 'short', hour: 'numeric', minute: '2-digit' });
      const qbTip = g.qbPts != null ? ` title="Margin ${g.marginGap >= 0 ? '+' : ''}${g.marginGap.toFixed(1)}, quarterbacks ${g.qbPts >= 0 ? '+' : ''}${g.qbPts.toFixed(1)} (home side, points)"` : '';
      return `<tr><td>${esc(g.abbrA)} @ ${esc(g.abbrH)}</td><td>${when}</td><td>${qb(qbA, g.newA)}</td><td>${qb(qbH, g.newH)}</td><td${qbTip}><b>${esc(pick)}</b> ${pct(conf)}${res}${locked ? ' <small>locked</small>' : ''}</td><td>${mkt == null ? '—' : pct(mkt)}</td><td>${g.spread == null ? '—' : `${esc(g.abbrH)} ${g.spread > 0 ? '+' : ''}${g.spread}`}</td></tr>`;
    };
    return weeks
      .map(
        (w) => `<h3 class="ptable-sub st-sub">${ROUNDS[w.week] || `Week ${w.week}`} picks <small>the NFL stat: margin + quarterback (TESTS.md N04)</small></h3>
      <div class="ptable-wrap"><table class="ptable st-table nfl-picks"><thead><tr><th>Game</th><th>When</th><th>Away QB</th><th>Home QB</th><th>Pick</th><th title="The moneylines' chance for the same side, the bookmaker's margin taken out">Market</th><th>Spread</th></tr></thead>
      <tbody>${w.games.slice().sort((a, b) => a.t - b.t).map(row).join('')}</tbody></table></div>`
      )
      .join('')
      .concat(
        `<p class="st-note">Each team's rating is its point margin this season (as in the table below), moved by its quarterback: today's starter (the depth chart's first QB the injury report doesn't rule out) against the starters of its earlier games, each by his expected points a dropback (last season at half weight; a passer with little history counts at a backup's level). Hover a pick for the split. A pick locks at kickoff. Record so far: ${graded.length ? `${right}–${graded.length - right}, the market's favorite ${favRight} of those ${graded.length}` : 'none graded yet'}. ${live.at ? `Read ${new Date(live.at).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}.` : ''}</p>`
      );
  }
  function ensure() {
    if (!live.at && !live.busy && Date.now() >= live.retryAt) refresh();
  }

  // ---------- Rankings › NFL QBs ----------
  // Every passer this season: starts, dropbacks, EPA on them (the 2025 surface, as
  // the live picks use), success rate (EPA above 0), turnovers, his last four
  // starts, last season's EPA a dropback, and the rating the QB layer uses: EPA a
  // dropback with 2025 at half weight, shrunk by 200 dropbacks toward a backup's
  // level, shown as points a game over a backup (× 35 dropbacks).
  async function qbSeason(year) {
    const games = (await loadSeason(year)).slice().sort((a, b) => a.t - b.t);
    const P = new Map();
    const hist = new Map(Object.entries(QB_2025).map(([k, [e, n]]) => [norm(k), { e: e * 0.5, n: n * 0.5 }]));
    for (const g of games) {
      const q = qbOf(g, epLive);
      addQB(hist, g, epLive);
      const byGame = new Map();
      for (const r of g._epa) {
        if (!r.qb) continue;
        const x = P.get(r.qb) || { name: r.qb, team: r.off, gs: 0, db: 0, e: 0, succ: 0, to: 0, starts: [], games: [] };
        x.team = r.off;
        x.teamAbbr = r.off === g.home ? g.abbrH : g.abbrA;
        x.db++;
        x.e += r.epa;
        if (r.epa > 0) x.succ++;
        if (r.to) x.to++;
        P.set(r.qb, x);
        const b = byGame.get(r.qb) || { e: 0, n: 0, team: r.off };
        b.e += r.epa;
        b.n++;
        byGame.set(r.qb, b);
      }
      for (const [team, name] of [[g.home, q.home], [g.away, q.away]]) {
        const x = name && P.get(name);
        if (!x) continue;
        x.gs++;
        const b = byGame.get(name);
        x.starts.push({ t: g.t, week: g.week, e: b.e, n: b.n, opp: team === g.home ? g.abbrA : g.abbrH, abbr: team === g.home ? g.abbrH : g.abbrA });
      }
      // Every game a passer dropped back in (relief included), for the chart and Movers.
      for (const [name, b] of byGame) {
        const x = P.get(name);
        const home = b.team === g.home;
        x.games.push({ t: g.t, week: g.week, e: b.e, n: b.n, start: name === q.home || name === q.away, opp: home ? g.abbrA : g.abbrH });
      }
    }
    let E = 0;
    let N = 0;
    for (const h of hist.values()) (E += h.e), (N += h.n);
    const base = (N ? E / N : 0) - 0.2;
    const planned = plannedOf(games);
    const basePlanned = (N ? E / N : 0) + PLANNED_SHIFT; // N07
    const league = (() => {
      let e = 0;
      let n = 0;
      for (const x of P.values()) (e += x.e), (n += x.db);
      return n ? e / n : 0;
    })();
    const rows = [...P.values()].map((x) => {
      const h = hist.get(x.name);
      const bp = planned.has(x.name) ? basePlanned : base;
      const value = h ? (h.e + 200 * bp) / (h.n + 200) : bp;
      const last4 = x.starts.slice(-4);
      const l4n = last4.reduce((s, y) => s + y.n, 0);
      const prev = QB_2025[x.name] || Object.entries(QB_2025).find(([k]) => norm(k) === x.name)?.[1];
      return {
        ...x,
        abbr: x.teamAbbr,
        epaDb: x.db ? x.e / x.db : 0,
        succRate: x.db ? x.succ / x.db : 0,
        last4: l4n ? last4.reduce((s, y) => s + y.e, 0) / l4n : null,
        prev: prev ? prev[0] / prev[1] : null,
        prevDb: prev ? prev[1] : 0,
        rating: (value - base) * 35,
        planned: planned.has(x.name),
        // The rating as it stood after each of his games (2025 at half weight, then
        // this season to date), for Movers; each game's points over a backup.
        path: (() => {
          let e = prev ? prev[0] * 0.5 : 0;
          let n = prev ? prev[1] * 0.5 : 0;
          const before = (e + 200 * bp) / (n + 200) - base;
          return [before * 35, ...x.games.map((gm) => ((e += gm.e), (n += gm.n), ((e + 200 * bp) / (n + 200) - base) * 35))];
        })(),
        perGame: x.games.map((gm) => ({ t: gm.t, week: gm.week, v: gm.e - base * gm.n, n: gm.n, start: gm.start, opp: gm.opp })),
      };
    });
    const lastWeek = Math.max(0, ...games.map((g) => g.week));
    return { rows, games: games.length, league, base, lastWeek, at: Date.now() };
  }

  // ---------- Rankings › NFL receivers (N12, Dec 3) ----------
  // A receiver's rating is his projected EPA a game from his targets with an average
  // passer: production (his EPA ÷ his team's targets in the games he played) predicted
  // from his target share (pulled toward 8% by 100 team targets) and his efficiency
  // beside his own teammates (EPA a target above theirs, pulled to 0 by 200 targets),
  // fit on 2024 (odd weeks predicting even and back), graded on 2025 and 2026: r .376 /
  // .329 against .369 / .317 for share alone (TESTS.md N12). Times the league's team
  // targets a game.
  const WR_FIT = { a: -0.028, b: 0.483, c: 0.706, ks: 100, s0: 0.08, ke: 200 };
  const wrValue = (n, T, rel) => {
    const sh = (n + WR_FIT.ks * WR_FIT.s0) / (T + WR_FIT.ks);
    const e = rel / (n + WR_FIT.ke);
    return WR_FIT.a + WR_FIT.b * sh + WR_FIT.c * sh * e;
  };
  async function receiverSeason(year) {
    const games = (await loadSeason(year)).slice().sort((a, b) => a.t - b.t);
    const P = new Map(); // `${name}|${team}` -> receiver
    let teamTargets = 0;
    let teamGames = 0;
    for (const g of games) {
      if (!g._epa || g._ep !== epLive) {
        g._epa = epaOf(g, epLive);
        g._ep = epLive;
      }
      const byTeam = new Map();
      for (const r of g._epa) {
        if (!r.tgt) continue;
        if (!byTeam.has(r.off)) byTeam.set(r.off, []);
        byTeam.get(r.off).push(r);
      }
      for (const [team, list] of byTeam) {
        teamTargets += list.length;
        teamGames++;
        const T = list.length;
        const sumE = list.reduce((a, r) => a + r.epa, 0);
        const mine = new Map();
        for (const r of list) {
          const x = mine.get(r.tgt) || { n: 0, e: 0, rec: 0, yds: 0 };
          x.n++;
          x.e += r.epa;
          if (r.yds != null) (x.rec++, (x.yds += r.yds));
          mine.set(r.tgt, x);
        }
        const home = team === g.home;
        for (const [name, x] of mine) {
          const key = `${name}|${team}`;
          const w = P.get(key) || { name, team, abbr: home ? g.abbrH : g.abbrA, g: 0, n: 0, T: 0, e: 0, rel: 0, rec: 0, yds: 0, games: [] };
          const others = T - x.n ? (sumE - x.e) / (T - x.n) : 0;
          const rel = x.e - x.n * others;
          Object.assign(w, { g: w.g + 1, n: w.n + x.n, T: w.T + T, e: w.e + x.e, rel: w.rel + rel, rec: w.rec + x.rec, yds: w.yds + x.yds });
          w.games.push({ t: g.t, week: g.week, n: x.n, T, e: x.e, rel, rec: x.rec, yds: x.yds, opp: home ? g.abbrA : g.abbrH });
          P.set(key, w);
        }
      }
    }
    const perGame = teamGames ? teamTargets / teamGames : 33;
    const rows = [...P.values()].map((w) => {
      let n = 0;
      let T = 0;
      let rel = 0;
      const path = [wrValue(0, 0, 0) * perGame];
      for (const gm of w.games) {
        n += gm.n;
        T += gm.T;
        rel += gm.rel;
        path.push(wrValue(n, T, rel) * perGame);
      }
      const last4 = w.games.slice(-4);
      const l4n = last4.reduce((a, x) => a + x.n, 0);
      const l4T = last4.reduce((a, x) => a + x.T, 0);
      return {
        ...w,
        share: w.T ? w.n / w.T : 0,
        epaTgt: w.n ? w.e / w.n : 0,
        relTgt: w.n ? w.rel / w.n : 0,
        last4: l4T ? l4n / l4T : null,
        rating: wrValue(w.n, w.T, w.rel) * perGame,
        path,
        perGame: w.games.map((gm) => ({ t: gm.t, week: gm.week, v: gm.e, n: gm.n, share: gm.T ? gm.n / gm.T : 0, opp: gm.opp, start: true })),
      };
    });
    // Positions from each team's roster (WR, TE, RB), matched on the play text's spelling.
    const teams = [...new Set(rows.map((r) => r.team))];
    const pos = new Map();
    await Promise.all(
      teams.map((t) =>
        SB.api
          .teamRoster(t, 'nfl')
          .then((list) => list.forEach((a) => pos.set(`${norm(a.shortName || a.displayName || '')}|${t}`, a.position?.abbreviation || '')))
          .catch(() => {})
      )
    );
    for (const r of rows) r.pos = pos.get(`${r.name}|${r.team}`) || '';
    // A misread name (penalty text, "to The …") matches no roster and has a target or two.
    for (let i = rows.length - 1; i >= 0; i--) if (!rows[i].pos && rows[i].n < 5) rows.splice(i, 1);
    const lastWeek = Math.max(0, ...games.map((g) => g.week));
    return { rows, games: games.length, perGame, lastWeek, at: Date.now() };
  }

  SB.nflStat = { tune, ROUNDS, weekURL, weekOf, known, loadSeason, loadPost, compact, nextScores, fitEP, epaOf, netEPA, sideEPA, solve, solveOD, gaps, score, fitScale, paired, run, ahead, runAhead, runWP, fitWP, wpRows, wpOf, lastKick, fit4th, fourth, runPre, qbSeason, receiverSeason, wrValue, live: { refresh, tick, ensure, teamQB, liveEPA, liveFourth, qbNow, wpFn, fourth, ep: epLive, SCALE, at: () => live.at, html: picksHTML, picks: () => store.get(), weeks: live.weeks, predictWeek } };
})();
