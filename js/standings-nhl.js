// Standings › NHL (since Nov 28): the table by division, the wild-card race or
// the whole league, with a projection: the rest of the season played out
// 1,000 times for each team's projected points and its chances of making the
// playoffs, of winning its division and (since Nov 29) of winning the Cup, and
// what each of today's games is worth to them (the stakes, js/stakes.js).
//
// The model: independent Poisson goals (js/projections.js goalRatings), each
// team's attack and defense from its goals for and against a game, pulled
// toward the league average by SHRINK games (40), and home ice as in the live
// model (js/engine-nhl.js HOME_ICE). A game tied after regulation goes to
// 3-on-3 overtime (scoring OT_3V3 times as often, 5 minutes), then a shootout
// coin flip; the loser keeps a point. A game being played now keeps its score
// and plays out the time left.
// The playoffs: the top 3 in each division, then the next 2 in each
// conference by points (the wild cards). Ties go to fewer games played, then
// regulation wins, then a coin flip (the NHL's next tiebreakers are close
// enough to a coin flip for a projection).
// Sources: ESPN's standings (records) and monthly scoreboards through April
// (the games left), fetched again every 10 minutes and 2 minutes. Kept in
// memory only.
(function () {
  const SB = (window.SB = window.SB || {});

  const STANDINGS_URL = 'https://site.web.api.espn.com/apis/v2/sports/hockey/nhl/standings?level=3';
  const FRESH_MS = 10 * 60e3;
  const SCHED_MS = 2 * 60e3;
  const ICE = 1.04; // home ice, as in the live model (js/engine-nhl.js)
  const OT_3V3 = 1.8;
  const OT_MIN = 5;
  // Games' worth of league average in each team's goal rates. Hockey scoring is
  // mostly luck over a few weeks: a team's goal differential a game has a true
  // spread of about 0.35 between teams against about 2.3 of game-to-game noise,
  // so the two weigh the same at about 40 games (2.3² / 0.35²). At 10, a hot
  // start projected Carolina to 128 points.
  const SHRINK = 40;
  const VIEWS = [
    ['division', 'Division'],
    ['wildcard', 'Wild card'],
    ['league', 'League'],
  ];
  const esc = (s) => SB.ui.esc(String(s ?? ''));
  const getJSON = (url) => fetch(url).then((r) => (r.ok ? r.json() : Promise.reject(new Error(`${r.status} ${url}`))));

  const state = { confs: null, at: 0, loading: false, error: null };
  const sched = { at: 0, day: null, games: null, loading: false, error: null };
  let memo = { key: null, out: null };
  let view = 'wildcard';
  let sortKey = null;
  let sortDir = -1;

  // ---------- ESPN ----------
  function entry(e, conf, division) {
    const st = {};
    for (const s of e.stats || []) if (!(s.name in st)) st[s.name] = s;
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
      color: e.team.color ? `#${e.team.color}` : '',
      logo: (logos.find((l) => l.rel?.includes('dark')) || logos[0])?.href || '',
      conf,
      division,
      gp: num('gamesPlayed'),
      w: num('wins'),
      l: num('losses'),
      otl: num('otLosses'),
      pts: num('points'),
      rw: num('regWins'),
      row: num('rotWins'),
      gf: num('pointsFor'),
      ga: num('pointsAgainst'),
      streak: st.streak?.displayValue || '',
      l10: String(st['Last Ten Games']?.displayValue || '').replace(/,.*$/, ''),
    };
  }
  async function load() {
    if (state.loading) return;
    state.loading = true;
    state.error = null;
    try {
      const j = await getJSON(STANDINGS_URL);
      state.confs = (j.children || []).map((c) => {
        const short = /east/i.test(c.name) ? 'East' : /west/i.test(c.name) ? 'West' : c.name;
        const divisions = (c.children || []).map((d) => ({ name: d.name.replace(/ Division$/, ''), teams: (d.standings?.entries || []).map((e) => entry(e, short, d.name.replace(/ Division$/, ''))) }));
        return { name: c.name, short, divisions, teams: divisions.flatMap((d) => d.teams) };
      });
      state.at = Date.now();
    } catch (e) {
      state.error = 'Couldn’t reach ESPN for the NHL standings. It’ll try again shortly.';
      state.at = Date.now() - FRESH_MS + 60e3;
    }
    state.loading = false;
    SB.standings?.redraw?.();
  }
  async function loadSchedule() {
    if (sched.loading || Date.now() - sched.at < SCHED_MS) return;
    sched.loading = true;
    try {
      const boards = await Promise.all(SB.proj.monthsTo(3).map((m) => SB.api.scoreboardMonth(m, 'nhl')));
      const games = [];
      const seen = new Set();
      for (const b of boards)
        for (const e of b.events || []) {
          if (seen.has(e.id) || e.season?.slug !== 'regular-season') continue;
          seen.add(e.id);
          const st = e.status?.type || {};
          if (st.state === 'post') continue;
          const c = e.competitions?.[0]?.competitors || [];
          const home = c.find((x) => x.homeAway === 'home');
          const away = c.find((x) => x.homeAway === 'away');
          if (!home || !away) continue;
          const g = { id: e.id, day: SB.days.dayOf(Date.parse(e.date)), home: String(home.team.id), away: String(away.team.id) };
          if (st.state === 'in') {
            const per = e.status.period || 1;
            const left = per > 3 ? 0 : ((3 - per) * 1200 + (Number(e.status.clock) || 0)) / 3600;
            g.live = { h: Number(home.score) || 0, a: Number(away.score) || 0, left, ot: per > 3 };
          }
          games.push(g);
        }
      Object.assign(sched, { at: Date.now(), day: SB.days.today(), games, error: null });
    } catch (e) {
      sched.error = 'Couldn’t load the rest of the schedule.';
      sched.at = Date.now() - SCHED_MS + 30e3;
    }
    sched.loading = false;
    SB.standings?.redraw?.();
  }

  // ---------- the projection ----------
  // log(k!) for the small k of hockey scores.
  const lgam = (k) => {
    let s2 = 0;
    for (let i = 2; i < k; i++) s2 += Math.log(i);
    return s2;
  };
  // Playoff teams in one conference: division top 3s, then 2 wild cards.
  function playoffTeams(confIdx, divOf, order) {
    const inn = new Set();
    const byDiv = new Map();
    for (const i of order) {
      const d = divOf[i];
      const k = byDiv.get(d) || 0;
      if (k < 3) inn.add(i);
      byDiv.set(d, k + 1);
    }
    let wc = 0;
    for (const i of order) if (!inn.has(i) && wc < 2) inn.add(i), wc++;
    return inn;
  }
  // confs: the standings (state.confs' shape); games: the games left ({ id,
  // day, home, away, live? }). opts (for the backtests, js/projtest.js): day
  // (the date it's run as of), shrink, homeIce, ratings(teams, opts) -> goalRatings-like.
  function simulate(confs0 = state.confs, games = sched.games, opts = {}) {
    const P = SB.proj;
    const HOME_ICE = opts.homeIce ?? ICE;
    const teams = confs0.flatMap((c) => c.teams);
    const n = teams.length;
    const idx = new Map(teams.map((t, i) => [t.id, i]));
    const R = opts.ratings ? opts.ratings(teams, opts) : P.goalRatings(teams.map((t) => ({ id: t.id, gp: t.gp, gf: t.gf, ga: t.ga })), { shrink: opts.shrink ?? SHRINK });
    const left = [];
    for (const g of games) {
      if (!idx.has(g.home) || !idx.has(g.away)) continue;
      const [lh, la] = P.expGoals(R, g.home, g.away, HOME_ICE);
      const f = g.live ? g.live.left : 1;
      left.push([idx.get(g.home), idx.get(g.away), lh * f, la * f, g.live?.h || 0, g.live?.a || 0, lh, la, g.id]);
    }
    const confs = confs0.map((c) => c.teams.map((t) => idx.get(t.id)));
    const divOf = teams.map((t) => t.division);
    const rand = P.rng(P.hash(`${opts.day ?? sched.day}|nhl`));
    const pts = teams.map(() => new Uint8Array(P.RUNS));
    const made = new Float64Array(n);
    const divWin = new Float64Array(n);
    const cup = new Float64Array(n);
    const p = new Float64Array(n);
    const gp = new Float64Array(n);
    const rw = new Float64Array(n);
    const tb = new Float64Array(n);
    // A playoff game (since Nov 29): regulation, then sudden death (the side
    // scoring faster more likely to get the first goal).
    const pm = new Map();
    const pHome = (h, a) => {
      const k = h * 64 + a;
      if (!pm.has(k)) {
        const [lh, la] = P.expGoals(R, teams[h].id, teams[a].id, HOME_ICE);
        const pmf = (mu) => Array.from({ length: 13 }, (_, k2) => Math.exp(-mu + k2 * Math.log(mu) - lgam(k2 + 1)));
        const x = pmf(lh);
        const y = pmf(la);
        let win = 0;
        let tie = 0;
        for (let i = 0; i < 13; i++) for (let j = 0; j < 13; j++) i > j ? (win += x[i] * y[j]) : i === j ? (tie += x[i] * y[j]) : 0;
        pm.set(k, win + tie * (lh / (lh + la)));
      }
      return pm.get(k);
    };
    const ahead = (x, y) => p[x] - p[y] || gp[y] - gp[x] || rw[x] - rw[y] || tb[x] - tb[y];
    const sm = new Map();
    const seriesWin = (x, y) => {
      const [hi, lo] = ahead(x, y) >= 0 ? [x, y] : [y, x];
      const k = hi * 64 + lo;
      if (!sm.has(k)) sm.set(k, P.seriesP(7, pHome(hi, lo), 1 - pHome(lo, hi)));
      return x === hi ? sm.get(k) : 1 - sm.get(k);
    };
    // One run's playoffs, exactly (P.knockout): { po: made it, ti: chance of
    // the Cup }. Each conference: the better division winner plays the second
    // wild card, the other the first; second and third in each division meet;
    // then division finals, the conference final and the Cup final, the better
    // record at home.
    const res = { po: new Float64Array(n), ti: new Float64Array(n) };
    function finish() {
      res.po.fill(0);
      res.ti.fill(0);
      const champs = confs.map((list) => {
        const order = list.slice().sort((i, j) => ahead(j, i));
        const inn = playoffTeams(0, divOf, order);
        for (const i of inn) res.po[i] = 1;
        const divs = [...new Set(order.map((i) => divOf[i]))];
        const top = divs.map((d) => order.filter((i) => inn.has(i) && divOf[i] === d).slice(0, 3));
        const wc = order.filter((i) => inn.has(i) && !top.some((t) => t.includes(i)));
        const lead = ahead(top[0][0], top[1][0]) >= 0 ? 0 : 1;
        const side = (k) => [[top[k][0], wc[k === lead ? 1 : 0]], [top[k][1], top[k][2]]];
        return P.knockout([side(0), side(1)], seriesWin);
      });
      for (const [i, p] of P.knockout([champs[0], champs[1]], seriesWin)) res.ti[i] = p;
      return res;
    }
    const today = opts.day ?? SB.days.today();
    const slate = [];
    games.forEach((g) => {
      if (g.day === today && idx.has(g.home) && idx.has(g.away)) slate.push({ id: g.id, h: idx.get(g.home), a: idx.get(g.away), k: left.findIndex((x) => x[8] === g.id) });
    });
    const st = P.stakes(slate, ['h', 'a'], ['po', 'ti']);
    const drawn = left.map(() => ({ homeWon: false, reg: true }));
    for (let r = 0; r < P.RUNS; r++) {
      for (let i = 0; i < n; i++) (p[i] = teams[i].pts), (gp[i] = teams[i].gp), (rw[i] = teams[i].rw), (tb[i] = rand());
      left.forEach(([h, a, lh, la, sh, sa, fh, fa], k) => {
        const x = sh + P.poisson(rand, lh);
        const y = sa + P.poisson(rand, la);
        gp[h]++;
        gp[a]++;
        if (x !== y) {
          const win = x > y ? h : a;
          p[win] += 2;
          rw[win]++;
          drawn[k] = { homeWon: x > y, reg: true };
          return;
        }
        // Overtime: 3-on-3 for 5 minutes, then a shootout.
        const scored = rand() < 1 - Math.exp(-((fh + fa) * OT_3V3 * OT_MIN) / 60);
        const homeWins = scored ? rand() < fh / (fh + fa) : rand() < 0.5;
        p[homeWins ? h : a] += 2;
        p[homeWins ? a : h] += 1;
        drawn[k] = { homeWon: homeWins, reg: false };
      });
      for (let i = 0; i < n; i++) pts[i][r] = p[i];
      for (const list of confs) {
        const order = list.slice().sort((i, j) => ahead(j, i));
        const seenDiv = new Set();
        for (const i of order) if (!seenDiv.has(divOf[i])) seenDiv.add(divOf[i]), divWin[i]++;
      }
      const base = finish();
      for (let i = 0; i < n; i++) (made[i] += base.po[i]), (cup[i] += base.ti[i]);
      slate.forEach((g, j) => st.add(j, drawn[g.k].homeWon ? 'h' : 'a', base, true));
      // The other result, the same way (in regulation, or past it with the loser's point).
      slate.forEach((g, j) => {
        const d = drawn[g.k];
        const [w0, l0] = d.homeWon ? [g.h, g.a] : [g.a, g.h];
        const shift = (win, lose, s) => {
          p[win] += 2 * s;
          if (d.reg) rw[win] += s;
          else p[lose] += s;
        };
        shift(w0, l0, -1);
        shift(l0, w0, 1);
        st.add(j, d.homeWon ? 'a' : 'h', finish());
        shift(l0, w0, -1);
        shift(w0, l0, 1);
      });
    }
    const out = { games: left.length, teams: {}, stakes: st.result() };
    teams.forEach((t, i) => {
      const s = Array.from(pts[i]).sort((a, b) => a - b);
      const [lo, hi] = P.range(s);
      out.teams[t.id] = { pts: s.reduce((a, b) => a + b, 0) / P.RUNS, lo, hi, playoffs: made[i] / P.RUNS, div: divWin[i] / P.RUNS, cup: cup[i] / P.RUNS };
    });
    return out;
  }
  function projected() {
    if (!state.confs || !sched.games) return null;
    const key = `${state.at}|${sched.at}`;
    if (memo.key !== key) memo = { key, out: simulate() };
    return memo.out;
  }

  // ---------- drawing ----------
  const pctOf = (t) => (t.gp ? t.pts / (2 * t.gp) : 0);
  const rankSort = (a, b) => b.pts - a.pts || a.gp - b.gp || b.rw - a.rw || b.row - a.row;
  const SORTS = {
    team: [(t) => t.short, true],
    gp: [(t) => t.gp],
    w: [(t) => t.w],
    l: [(t) => t.l, true],
    otl: [(t) => t.otl],
    pts: [(t) => t.pts],
    ppct: [pctOf],
    rw: [(t) => t.rw],
    gf: [(t) => t.gf],
    ga: [(t) => t.ga, true],
    diff: [(t) => t.gf - t.ga],
    proj: [(t) => projected()?.teams[t.id]?.pts],
    playoffs: [(t) => projected()?.teams[t.id]?.playoffs],
    div: [(t) => projected()?.teams[t.id]?.div],
    cup: [(t) => projected()?.teams[t.id]?.cup],
  };
  const COLS = [
    ['rank', '#', 'Rank. Click to return to this order'],
    ['team', 'Team', 'Sort by name'],
    ['gp', 'GP', 'Games played'],
    ['w', 'W', 'Wins'],
    ['l', 'L', 'Losses in regulation'],
    ['otl', 'OTL', 'Losses in overtime or a shootout (a point each)'],
    ['pts', 'PTS', 'Points: 2 for a win, 1 for an overtime or shootout loss'],
    ['ppct', 'P%', 'Points percentage: points over the most possible'],
    ['rw', 'RW', 'Regulation wins (the first tiebreaker after games played)'],
    ['gf', 'GF', 'Goals for'],
    ['ga', 'GA', 'Goals against'],
    ['diff', 'Diff', 'Goal differential'],
    ['l10', 'L10', 'Last ten games (W-L-OTL)'],
    ['strk', 'Strk', 'Current streak'],
    ['proj', 'Proj', `Projected points: the rest of the season played out ${SB.proj ? SB.proj.RUNS.toLocaleString() : '1,000'} times (hover for the range)`],
    ['playoffs', 'Playoffs', 'Chance of making the playoffs'],
    ['div', 'Div', 'Chance of winning the division'],
    ['cup', 'Cup', 'Chance of winning the Stanley Cup'],
  ];
  function sorted(teams) {
    if (!sortKey || !SORTS[sortKey]) return teams;
    const [f] = SORTS[sortKey];
    const v = (t) => {
      const x = f(t);
      return x == null || (typeof x === 'number' && !Number.isFinite(x)) ? null : x;
    };
    return teams.slice().sort((a, b) => {
      const [x, y] = [v(a), v(b)];
      if (x == null || y == null) return x == null ? (y == null ? 0 : 1) : -1;
      return (typeof x === 'string' ? x.localeCompare(y) : x - y) * sortDir;
    });
  }
  function rowHTML(t, rank, cls) {
    const P = SB.proj;
    const X = projected()?.teams[t.id];
    const wait = sched.error ? '–' : '…';
    const d = t.gf - t.ga;
    const heat = (x) => (X ? `<td class="num st-odds${x >= 0.5 ? ' pos' : ''}" style="--p:${x.toFixed(3)}">${P.pct(x)}</td>` : `<td class="num">${wait}</td>`);
    return `<tr class="${cls}"${SB.drawers ? SB.drawers.team('nhl', t) : ''} tabindex="0">
      <td class="rk">${rank}</td>
      <td><span class="st-team">${t.logo ? `<img src="${esc(t.logo)}" alt="" loading="lazy">` : ''}<b>${esc(t.short)}</b></span></td>
      <td class="num">${t.gp}</td><td class="num">${t.w}</td><td class="num">${t.l}</td><td class="num">${t.otl}</td>
      <td class="num"><b>${t.pts}</b></td>
      <td class="num">${pctOf(t).toFixed(3).replace(/^0/, '')}</td>
      <td class="num">${t.rw}</td><td class="num">${t.gf}</td><td class="num">${t.ga}</td>
      <td class="num ${d > 0 ? 'pos' : d < 0 ? 'neg' : ''}">${d > 0 ? '+' : d < 0 ? '−' : ''}${Math.abs(d)}</td>
      <td class="num">${esc(t.l10)}</td><td class="num">${esc(t.streak)}</td>
      ${X ? `<td class="num st-proj" title="${Math.round(X.pts)} points on average (${X.pts.toFixed(1)}); 8 in 10 seasons between ${X.lo} and ${X.hi}.">${Math.round(X.pts)}</td>` : `<td class="num st-proj">${wait}</td>`}
      ${heat(X?.playoffs ?? 0)}${heat(X?.div ?? 0)}${heat(X?.cup ?? 0)}
    </tr>`;
  }
  // cut: { after: n, cls } draws the playoff line after the nth row (unsorted only).
  function tableHTML(title, teams, cut = null) {
    const head = COLS.map(([key, label, tip]) => {
      const on = key === sortKey;
      return `<th class="${on ? 'sorted' : ''}${key === 'proj' ? ' st-proj' : ''}" title="${esc(tip)}"${on ? ` aria-sort="${sortDir < 0 ? 'descending' : 'ascending'}"` : ''}><button type="button" class="st-sort" data-nhsort="${key}">${label}${on ? `<i aria-hidden="true">${sortDir < 0 ? '▼' : '▲'}</i>` : ''}</button></th>`;
    }).join('');
    const rows = sorted(teams);
    return `${title ? `<h3 class="ptable-sub st-sub">${esc(title)}</h3>` : ''}
      <div class="ptable-wrap"><table class="ptable st-table st-nhl"><thead><tr>${head}</tr></thead>
      <tbody>${rows.map((t, i) => rowHTML(t, i + 1, !sortKey && cut && i + 1 === cut ? 'st-cut' : '')).join('')}</tbody></table></div>`;
  }
  function bodyHTML() {
    if (state.error && !state.confs) return `<p class="st-note">${esc(state.error)}</p>`;
    if (!state.confs) return `<p class="st-note">Loading the standings…</p>`;
    if (view === 'league') return tableHTML('League', state.confs.flatMap((c) => c.teams).sort(rankSort));
    if (view === 'division') return state.confs.map((c) => c.divisions.map((d) => tableHTML(`${c.short} · ${d.name}`, d.teams.slice().sort(rankSort), 3)).join('')).join('');
    // Wild card: each division's top 3, then the rest of the conference by points (the line after 2).
    return state.confs
      .map((c) => {
        const tops = c.divisions.map((d) => d.teams.slice().sort(rankSort).slice(0, 3));
        const topIds = new Set(tops.flat().map((t) => t.id));
        const rest = c.teams.filter((t) => !topIds.has(t.id)).sort(rankSort);
        return `<h3 class="ptable-sub st-sub st-conf">${esc(c.name)}</h3>${c.divisions.map((d, i) => tableHTML(d.name, tops[i])).join('')}${tableHTML('Wild card', rest, 2)}`;
      })
      .join('');
  }
  function html(sportSeg) {
    if (!state.loading && Date.now() - state.at > FRESH_MS) load();
    loadSchedule();
    const X = projected();
    const seg = VIEWS.map(([v, label]) => `<button type="button" data-nhview="${v}" class="${v === view ? 'on' : ''}" aria-pressed="${v === view}">${label}</button>`).join('');
    return `<div class="players-head st-head">
        <div><h2>Standings</h2><p>NHL · ${state.at && state.confs ? `updated ${new Date(state.at).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}` : 'loading'}</p></div>
        ${sportSeg}
        <div class="seg" role="group" aria-label="Group by">${seg}</div>
      </div>
      ${SB.gameday && state.confs ? SB.gameday.html('nhl') : ''}
      ${bodyHTML()}
      <p class="players-note st-note">Click any column to sort (again to flip; # returns to the table's order). The line marks the playoff cut: the top 3 in each division, then 2 wild cards in each conference. <b>Proj</b>, <b>Playoffs</b>, <b>Div</b> and <b>Cup</b>: the rest of the season (${X ? `${X.games} games` : 'every game left'}) played out ${SB.proj.RUNS.toLocaleString()} times. Each team scores and allows goals at its rate so far, pulled toward the league average by ${SHRINK} games, with a ${Math.round((ICE ** 2 - 1) * 100)}% edge at home; a tie after regulation goes to 3-on-3 overtime, then a shootout coin flip, and the loser keeps a point. Ties in the table go to fewer games played, then regulation wins. <b>Cup</b>: each run's playoffs, every series' chance computed exactly from the same goals (best of seven, the better record at home in games 1, 2, 5 and 7, overtime sudden death). It doesn't know about injuries or goalies, so a team that lost its starter will look better than it is.</p>`;
  }
  function click(e) {
    const v = e.target.closest('[data-nhview]');
    if (v) {
      view = v.dataset.nhview;
      return true;
    }
    const s = e.target.closest('[data-nhsort]');
    if (s) {
      const k = s.dataset.nhsort;
      if (k === 'rank' || k === 'l10' || k === 'strk') sortKey = null;
      else if (k === sortKey) sortDir = -sortDir;
      else [sortKey, sortDir] = [k, SORTS[k]?.[1] ? 1 : -1];
      return true;
    }
    return false;
  }

  // Load (or refresh) without the page open, for the stakes (js/stakes.js).
  function ensure() {
    if (!state.loading && Date.now() - state.at > FRESH_MS) load();
    loadSchedule();
  }

  SB.nhlStandings = { html, click, projected, ensure, simulate, SHRINK, HOME_ICE: ICE };
})();
