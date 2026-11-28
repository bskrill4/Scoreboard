// Focus mode's "What stands out" panel (since Nov 28): only what's too lopsided
// to be ordinary game-to-game variation. Every check compares what happened
// with what the same situations usually give, as a z-score (how many standard
// deviations from the usual), and a line shows only at z ≥ MIN_Z, about one
// game in 40 or rarer on that side. The rarity shown is the one-sided normal
// tail ("1 in N games run this hot"). With ten-odd checks a game, something
// passes by chance now and then: read the rarity, not just the line.
// Nothing is fetched: everything comes from the game's own play-by-play tape.
//
// Basketball (NBA, men's college):
//  - Shot-making: points scored on shots against what those shots are worth on
//    average (js/xpts.js: where, what kind, how deep in the possession). Each
//    shot is a made-or-missed draw at its expected rate, so the spread is
//    Σ value² × q(1 − q). Twos and threes are checked apart too, and the
//    sharpest of the three is the one shown. The same for each player (6+ shots).
//  - Free throws, turnovers (a share of possessions) and offensive rebounds (a
//    share of the team's misses that came down): binomial against league norms.
// Hockey: goals against what the shots on goal usually give (the live model's
// 9.5% a shot on goal, js/engine-nhl.js), each way, so a hot goalie shows up as
// the other team's cold shooting; and the share of shots on goal (even is 50%).
// Football: third downs converted against the league norm, and yards a play,
// the gap between the offenses against the spread of single plays.
// League norms (about, recent seasons): NBA free throws 78%, turnovers 13% of
// possessions, offensive rebounds 25% of misses; men's college 71%, 17%, 29%;
// third downs NFL 39%, college 40%; a scrimmage play's yards spread about 9.5
// (NFL) and 10.5 (college).
(function () {
  const SB = (window.SB = window.SB || {});

  const MIN_Z = 2;
  let minZ = MIN_Z; // 0 while listing every check (all())
  const MAX_LINES = 4;
  const NORMS = {
    nba: { ft: 0.78, tov: 0.13, oreb: 0.25 },
    ncaam: { ft: 0.71, tov: 0.17, oreb: 0.29 },
  };
  const NHL_SV = 0.095; // a shot on goal goes in (js/engine-nhl.js XG.Shot)
  const FB = { nfl: { third: 0.39, sd: 9.5 }, ncaaf: { third: 0.4, sd: 10.5 } };

  const esc = (s) => SB.ui.esc(String(s ?? ''));
  // The standard normal's upper tail (Abramowitz-Stegun 26.2.17).
  function tail(z) {
    const t = 1 / (1 + 0.2316419 * Math.abs(z));
    const d = 0.3989423 * Math.exp((-z * z) / 2);
    const p = d * t * (0.3193815 + t * (-0.3565638 + t * (1.781478 + t * (-1.821256 + t * 1.330274))));
    return z >= 0 ? p : 1 - p;
  }
  // "1 in 45 games", rounded to two figures.
  function rarity(z) {
    const n = 1 / tail(Math.abs(z));
    if (!Number.isFinite(n) || n > 1e5) return 'rarer than 1 in 100,000 games';
    const k = Math.pow(10, Math.max(0, Math.floor(Math.log10(n)) - 1));
    return `about 1 in ${(Math.round(n / k) * k).toLocaleString()} games`;
  }
  const binomZ = (k, n, p) => (n ? (k - n * p) / Math.sqrt(n * p * (1 - p)) : 0);
  const sideOf = (g, id) => (String(id) === g.home.id ? 'home' : String(id) === g.away.id ? 'away' : null);
  const pct = (x) => `${Math.round(x * 100)}%`;

  // ---------- basketball ----------
  function basketball(g, plays) {
    const N = NORMS[g.league] || NORMS.nba;
    const out = [];
    const T = { home: blank(), away: blank() };
    function blank() {
      return { shots: [], ft: 0, ftm: 0, tov: 0, oreb: 0, dreb: 0, fga: 0 };
    }
    const byPlayer = new Map();
    let prev = null;
    for (const p of plays) {
      if (p.isSub) continue;
      const s = sideOf(g, p.teamId);
      const text = `${p.type} ${p.text}`;
      if (s && p.fga && p.shot) {
        const v = p.shot.pts || (/three point|3-pt|\b3pt\b/i.test(text) ? 3 : 2);
        const xp = SB.xpts.xp(p.shot, g.league);
        const made = p.scoring ? p.pts || v : 0;
        const shot = { v, xp, made };
        T[s].shots.push(shot);
        T[s].fga++;
        if (p.p0) {
          if (!byPlayer.has(p.p0)) byPlayer.set(p.p0, { side: s, shots: [] });
          byPlayer.get(p.p0).shots.push(shot);
        }
      } else if (s && /free throw/i.test(text) && !/technical|flagrant/i.test(text)) {
        T[s].ft++;
        if (p.scoring) T[s].ftm++;
      } else if (s && p.isRebound) {
        // A dead-ball rebound between free throws isn't a real chance at the ball.
        const between = prev && /free throw/i.test(`${prev.type} ${prev.text}`) && /(\d) of (\d)/.test(prev.text) && +RegExp.$1 < +RegExp.$2;
        if (!between) {
          if (/offensive/i.test(text)) T[s].oreb++;
          else if (/defensive/i.test(text)) T[s].dreb++;
        }
      } else if (s && /turnover|traveling/i.test(text) && !/defensive/i.test(text)) {
        // Every turnover row says so (an offensive foul is logged twice: the
        // foul, then "offensive foul turnover"; only the second counts).
        T[s].tov++;
      }
      prev = p;
    }
    // Shot-making: a set of shots against their expected points.
    const making = (shots) => {
      const pts = shots.reduce((a, x) => a + x.made, 0);
      const xp = shots.reduce((a, x) => a + x.xp, 0);
      const varr = shots.reduce((a, x) => {
        const q = Math.min(0.99, Math.max(0.01, x.xp / x.v));
        return a + x.v * x.v * q * (1 - q);
      }, 0);
      return { pts, xp, z: varr ? (pts - xp) / Math.sqrt(varr) : 0, n: shots.length, made: shots.filter((x) => x.made).length };
    };
    for (const side of ['away', 'home']) {
      const t = T[side];
      const abbr = g[side].abbr;
      if (t.shots.length >= 15) {
        const all = { ...making(t.shots), what: 'its shots' };
        const threes = { ...making(t.shots.filter((x) => x.v === 3)), what: 'its threes' };
        const twos = { ...making(t.shots.filter((x) => x.v === 2)), what: 'its twos' };
        const best = [all, threes, twos].filter((x) => x.n >= 8).sort((a, b) => Math.abs(b.z) - Math.abs(a.z))[0];
        if (best && Math.abs(best.z) >= minZ) {
          const d = best.pts - best.xp;
          out.push({ side, z: best.z, text: `<b>${esc(abbr)}</b> ${d > 0 ? 'is making' : 'can’t make'} ${best.what}: ${best.made} of ${best.n} for ${best.pts} points, ${Math.abs(d).toFixed(0)} ${d > 0 ? 'more' : 'fewer'} than those shots usually give (${best.xp.toFixed(0)}).` });
        }
      }
      // Free throws.
      if (t.ft >= 8) {
        const z = binomZ(t.ftm, t.ft, N.ft);
        if (Math.abs(z) >= minZ) out.push({ side, z, text: `<b>${esc(abbr)}</b> is ${t.ftm} of ${t.ft} at the line (${pct(t.ftm / t.ft)}; teams make about ${pct(N.ft)}).` });
      }
      // Turnovers, as a share of possessions.
      const poss = t.fga + 0.44 * t.ft + t.tov - t.oreb;
      if (poss >= 20) {
        const z = binomZ(t.tov, Math.round(poss), N.tov);
        if (Math.abs(z) >= minZ) out.push({ side, z: -z, text: `<b>${esc(abbr)}</b> has ${t.tov} turnover${t.tov === 1 ? '' : 's'} in about ${Math.round(poss)} possessions (${pct(t.tov / poss)}; teams average ${pct(N.tov)}).` });
      }
      // Offensive rebounds: of this team's misses that came down, how many it got back.
      const other = T[side === 'home' ? 'away' : 'home'];
      const chances = t.oreb + other.dreb;
      if (chances >= 12) {
        const z = binomZ(t.oreb, chances, N.oreb);
        if (Math.abs(z) >= minZ) out.push({ side, z, text: `<b>${esc(abbr)}</b> has rebounded ${t.oreb} of its ${chances} misses (${pct(t.oreb / chances)}; teams get back about ${pct(N.oreb)}).` });
      }
    }
    // Players: the hottest and coldest shooting nights.
    const name = new Map((g.players || []).map((p) => [String(p.id), p.last || p.name]));
    for (const [id, pl] of byPlayer) {
      if (pl.shots.length < 6) continue;
      const m = making(pl.shots);
      if (Math.abs(m.z) < minZ + 0.3) continue; // a little stricter: there are many players
      const d = m.pts - m.xp;
      out.push({ side: pl.side, z: m.z, player: true, text: `<b>${esc(name.get(id) || 'A player')}</b> (${esc(g[pl.side].abbr)}) is ${m.made} of ${m.n}: ${m.pts} points on shots that usually give ${m.xp.toFixed(1)}${d > 0 ? '' : ', a cold night'}.` });
    }
    return out;
  }

  // ---------- hockey ----------
  function hockey(g, plays) {
    const out = [];
    const T = { home: { sog: 0, goals: 0 }, away: { sog: 0, goals: 0 } };
    for (const p of plays) {
      if (p.so) continue; // overtime counts, a shootout doesn't
      const s = sideOf(g, p.teamId);
      if (!s) continue;
      if (p.isGoal) {
        if (p.emptyNet) continue;
        T[s].goals++;
        T[s].sog++;
      } else if (p.type === 'Shot') T[s].sog++;
    }
    const goalieOf = (side) => {
      const gs = (g.players || []).filter((p) => (p.goalie || p.pos === 'G') && sideOf(g, p.teamId) === side && p.played !== false);
      return gs.length === 1 ? gs[0].last || gs[0].name : null;
    };
    for (const side of ['away', 'home']) {
      const t = T[side];
      if (t.sog < 12) continue;
      const exp = t.sog * NHL_SV;
      const z = (t.goals - exp) / Math.sqrt(t.sog * NHL_SV * (1 - NHL_SV));
      if (Math.abs(z) < minZ) continue;
      const opp = side === 'home' ? 'away' : 'home';
      const keeper = goalieOf(opp);
      out.push({
        side: z > 0 ? side : opp,
        z: Math.abs(z),
        text:
          z > 0
            ? `<b>${esc(g[side].abbr)}</b> has ${t.goals} goals on ${t.sog} shots; shots like these usually give ${exp.toFixed(1)}.`
            : `<b>${esc(keeper || g[opp].abbr + '’s goalie')}</b> (${esc(g[opp].abbr)}) is stopping everything: ${t.goals} goal${t.goals === 1 ? '' : 's'} on ${t.sog} shots, where ${exp.toFixed(1)} is usual.`,
      });
    }
    const n = T.home.sog + T.away.sog;
    if (n >= 25) {
      const z = binomZ(T.home.sog, n, 0.5);
      if (Math.abs(z) >= minZ) {
        const [hi, lo] = z > 0 ? ['home', 'away'] : ['away', 'home'];
        out.push({ side: hi, z: Math.abs(z), text: `<b>${esc(g[hi].abbr)}</b> is outshooting ${esc(g[lo].abbr)} ${T[hi].sog} to ${T[lo].sog}.` });
      }
    }
    return out;
  }

  // ---------- football ----------
  function football(g, plays) {
    const F = FB[g.league] || FB.nfl;
    const out = [];
    const T = { home: { third: 0, conv: 0, yds: 0, n: 0 }, away: { third: 0, conv: 0, yds: 0, n: 0 } };
    for (const p of plays) {
      if (!p.scrimmage) continue;
      const s = sideOf(g, p.off);
      if (!s) continue;
      if (/punt|field goal|kneel|spike|penalty|no play/i.test(`${p.type} ${p.text}`)) continue;
      T[s].yds += p.stat || 0;
      T[s].n++;
      if (p.s?.down === 3) {
        T[s].third++;
        if (p.endTeam === p.off && (p.e?.down === 1 || p.scoring)) T[s].conv++;
      }
    }
    for (const side of ['away', 'home']) {
      const t = T[side];
      if (t.third < 6) continue;
      const z = binomZ(t.conv, t.third, F.third);
      if (Math.abs(z) >= minZ) out.push({ side, z, text: `<b>${esc(g[side].abbr)}</b> is ${t.conv} of ${t.third} on third down (teams convert about ${pct(F.third)}).` });
    }
    if (T.home.n >= 15 && T.away.n >= 15) {
      const [h, a] = [T.home.yds / T.home.n, T.away.yds / T.away.n];
      const z = (h - a) / (F.sd * Math.sqrt(1 / T.home.n + 1 / T.away.n));
      if (Math.abs(z) >= minZ) {
        const [hi, lo] = z > 0 ? ['home', 'away'] : ['away', 'home'];
        out.push({ side: hi, z: Math.abs(z), text: `<b>${esc(g[hi].abbr)}</b> is gaining ${(hi === 'home' ? h : a).toFixed(1)} yards a play to ${esc(g[lo].abbr)}’s ${(hi === 'home' ? a : h).toFixed(1)}.` });
      }
    }
    return out;
  }

  function html({ g, plays }) {
    let list;
    if (g.league === 'nhl') list = hockey(g, plays);
    else if (SB.league.football(g.league)) list = football(g, plays);
    else if (SB.xpts?.LEAGUES?.[g.league]) list = basketball(g, plays);
    else return '<p class="fw-empty">Not available for this game</p>';
    if (!plays.length) return '<p class="fw-empty">Fills in as the game goes</p>';
    list.sort((a, b) => Math.abs(b.z) - Math.abs(a.z));
    // At most one player line, and the strongest first.
    let players = 0;
    list = list.filter((x) => !x.player || players++ < 1).slice(0, MAX_LINES);
    if (!list.length) return '<p class="fw-empty">Nothing out of the ordinary: everything so far is within normal game-to-game variation.</p>';
    return `<ul class="so-list">${list
      .map((x) => `<li style="--tc:${g[x.side].css}"><span>${x.text}</span><small title="${Math.abs(x.z).toFixed(1)} standard deviations from the usual">${rarity(x.z)}</small></li>`)
      .join('')}</ul>`;
  }

  // Every check with its z-score, the threshold off (for testing in the console:
  // SB.standouts.all({ g, plays })).
  function all({ g, plays }) {
    minZ = 0;
    try {
      return g.league === 'nhl' ? hockey(g, plays) : SB.league.football(g.league) ? football(g, plays) : basketball(g, plays);
    } finally {
      minZ = MIN_Z;
    }
  }
  SB.standouts = { html, all, tail, rarity, MIN_Z };
})();
