// Standings › Champions League (since Nov 29): the league phase played out
// 1,000 times (projected points; the chances of the top 8, which skip the
// knockout playoff, of the top 24, which go on, and of winning it all), and
// the knockout bracket as UEFA draws it, with a button to redo the draw.
//
// The model is the Premier League's (js/standings-epl.js): independent Poisson
// goals, each club's attack and defense from its goals for and against a
// match in the league phase, pulled toward the average by SHRINK matches, home
// sides HOME_EDGE more. Eight matches a club is little to go on, and clubs
// from different leagues never meet in it otherwise, so these ratings are the
// roughest of the projections. Ties in the table go to goal difference, then
// goals scored, then a coin flip (UEFA's next ones: away goals, wins, away
// wins, the opponents' points).
//
// The knockouts (the format from 2024-25 on):
//  - 1-8 go straight to the round of 16; 9-24 play a two-legged playoff,
//    9/10 against 23/24, 11/12 against 21/22, 13/14 against 19/20 and 15/16
//    against 17/18, the better-placed club at home in the second leg; 25-36
//    are out.
//  - The playoff winners meet the top 8: the 15/16-17/18 winners face 1 and 2,
//    13/14-19/20 face 3 and 4, 11/12-21/22 face 5 and 6, 9/10-23/24 face 7 and 8.
//  - The draw decides only which of each pair goes where: which of 9 and 10
//    meets 23 and which 24, and which half of the bracket each lands in (1 and
//    2 are always in different halves, as are 3 and 4, and so on). After that
//    the bracket is fixed: the 1/2 tie meets the 7/8 tie in the quarterfinals,
//    3/4 meets 5/6, and the semifinal is the two within a half.
//  - Every tie is two legs, the better league-phase place at home second; level
//    on aggregate, 30 minutes of extra time, then penalties (a coin flip). The
//    final is one match on neutral ground.
// In the simulation every run draws its own bracket; the bracket on the page is
// one draw (Redo the draw for another). Kept in memory only.
(function () {
  const SB = (window.SB = window.SB || {});

  const LEAGUE = 'uefa.champions';
  const SITE = 'https://site.api.espn.com/apis/site/v2/sports/soccer';
  const HOME_EDGE = 1.1;
  const SHRINK = 8;
  const MATCH_MIN = 95;
  const ET = 1 / 3; // extra time: a third of a match's goals
  const getJSON = (url) => fetch(url).then((r) => (r.ok ? r.json() : Promise.reject(new Error(`${r.status} ${url}`))));
  const esc = (s) => SB.ui.esc(String(s ?? ''));

  const sched = { day: null, at: 0, games: null, loading: false, error: null };
  let memo = { key: null, out: null };
  let drawNo = 1; // the draw on the page (Redo the draw: the next one)
  let order = 'current'; // the bracket from today's table or the projected one

  async function loadSchedule() {
    const today = SB.days.today();
    if (sched.loading || (sched.day === today && Date.now() - sched.at < 120e3)) return;
    sched.loading = true;
    try {
      const boards = await Promise.all(SB.proj.monthsTo(0).map((m) => getJSON(`${SITE}/${LEAGUE}/scoreboard?dates=${m}&limit=500`)));
      const games = [];
      const seen = new Set();
      for (const b of boards)
        for (const e of b.events || []) {
          if (seen.has(e.id) || (e.season?.slug && e.season.slug !== 'league-phase')) continue;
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
      sched.error = 'Couldn’t load the rest of the league phase.';
      sched.at = Date.now();
    }
    sched.loading = false;
    SB.standings?.redraw?.();
  }

  // ---------- the knockouts ----------
  // Poisson probabilities 0..12.
  const pmf = (mu) => {
    const out = [Math.exp(-mu)];
    for (let k = 1; k <= 12; k++) out.push((out[k - 1] * mu) / k);
    return out;
  };
  // Goal difference distribution (x - y) of two Poisson sides, as a Map.
  function diff(lx, ly) {
    const x = pmf(lx);
    const y = pmf(ly);
    const d = new Map();
    for (let i = 0; i <= 12; i++) for (let j = 0; j <= 12; j++) d.set(i - j, (d.get(i - j) || 0) + x[i] * y[j]);
    return d;
  }
  // Win (a ahead) / level after extra time-and-penalties-free time, from a difference distribution.
  const ahead = (d, s = 0) => [...d].reduce((acc, [k, p]) => acc + (k + s > 0 ? p : 0), 0);
  // The chance club `lo` (first leg at home) gets past `hi` (second leg at home), and the other way.
  function tieP(R, lo, hi) {
    const [a1, b1] = SB.proj.expGoals(R, lo, hi, HOME_EDGE); // first leg: lo at home
    const [b2, a2] = SB.proj.expGoals(R, hi, lo, HOME_EDGE); // second leg: hi at home
    const legs = diff(a1 + a2, b1 + b2); // lo's aggregate minus hi's (sum of Poissons is Poisson)
    const et = diff(a2 * ET, b2 * ET);
    let p = 0;
    for (const [k, pk] of legs) {
      if (k > 0) p += pk;
      else if (k === 0) {
        const win = ahead(et);
        const lvl = et.get(0) || 0;
        p += pk * (win + lvl * 0.5);
      }
    }
    return p;
  }
  function finalP(R, a, b) {
    const [x, y] = SB.proj.expGoals(R, a, b, 1);
    const d = diff(x, y);
    const et = diff(x * ET, y * ET);
    return ahead(d) + (d.get(0) || 0) * (ahead(et) + (et.get(0) || 0) * 0.5);
  }

  // One draw: positions (ids by league-phase place, 1-based array of 36) and
  // coin flips -> the bracket, as two halves of four lines each: { top, tie: [seeded, unseeded] }.
  // tier t (0-3): the playoff between places 9+2t/10+2t and 23-2t/24-2t; its winners meet places 7-2t/8-2t.
  function draw(pos, coin) {
    const halves = [[], []];
    for (let t = 0; t < 4; t++) {
      const top = [pos[7 - 2 * t], pos[8 - 2 * t]];
      const seeded = [pos[9 + 2 * t], pos[10 + 2 * t]];
      const unseeded = [pos[23 - 2 * t], pos[24 - 2 * t]];
      const c1 = coin();
      const c2 = coin();
      const c3 = coin();
      for (let h = 0; h < 2; h++) halves[h].push({ top: top[h ^ c1], tie: [seeded[h ^ c2], unseeded[h ^ c3]] });
    }
    // Each half's lines in bracket order: the 1/2 line, the 7/8 line, the 3/4 line, the 5/6 line.
    return halves.map((h) => [h[3], h[0], h[2], h[1]]);
  }

  // ---------- the simulation ----------
  function simulate(table) {
    const P = SB.proj;
    const rows = table.rows;
    const n = rows.length;
    const idx = new Map(rows.map((r, i) => [r.id, i]));
    const R = P.goalRatings(rows.map((r) => ({ id: r.id, gp: r.p, gf: r.gf, ga: r.ga })), { shrink: SHRINK });
    const left = [];
    for (const g of sched.games) {
      if (!idx.has(g.home) || !idx.has(g.away)) continue;
      const [lh, la] = P.expGoals(R, g.home, g.away, HOME_EDGE);
      const f = g.live ? g.live.left : 1;
      left.push([idx.get(g.home), idx.get(g.away), lh * f, la * f, g.live?.h || 0, g.live?.a || 0, g.id]);
    }
    // The knockout ties' chances, memoized by club pair (indices).
    const tm = new Map();
    const tie = (lo, hi) => {
      const k = lo * 64 + hi;
      if (!tm.has(k)) tm.set(k, tieP(R, rows[lo].id, rows[hi].id));
      return tm.get(k);
    };
    const fm = new Map();
    const fin = (a, b) => {
      const k = a * 64 + b;
      if (!fm.has(k)) fm.set(k, finalP(R, rows[a].id, rows[b].id));
      return fm.get(k);
    };
    const today = SB.days.today();
    const slate = [];
    sched.games.forEach((g) => {
      if (g.day === today && idx.has(g.home) && idx.has(g.away)) slate.push({ id: g.id, h: idx.get(g.home), a: idx.get(g.away), k: left.findIndex((x) => x[6] === g.id) });
    });
    const st = P.stakes(slate, ['h', 'd', 'a'], ['po', 'ti']);
    const rand = P.rng(P.hash(`${sched.day}|${LEAGUE}`));
    const pts = rows.map(() => new Uint8Array(P.RUNS));
    const top8 = new Float64Array(n);
    const top24 = new Float64Array(n);
    const won = new Float64Array(n);
    const posSum = new Float64Array(n);
    const p = new Float64Array(n);
    const gd = new Float64Array(n);
    const gf = new Float64Array(n);
    const tb = new Float64Array(n);
    const goals = left.map(() => [0, 0]);
    const book = (h, a, x, y, s) => {
      gd[h] += s * (x - y);
      gd[a] += s * (y - x);
      gf[h] += s * x;
      gf[a] += s * y;
      if (x > y) p[h] += 3 * s;
      else if (y > x) p[a] += 3 * s;
      else (p[h] += s), (p[a] += s);
    };
    const rank = () => rows.map((_, i) => i).sort((i, j) => p[j] - p[i] || gd[j] - gd[i] || gf[j] - gf[i] || tb[j] - tb[i]);
    const res = { po: new Float64Array(n), ti: new Float64Array(n) };
    // A run's knockouts: its own draw (the coins from the run's seed, the same
    // whichever way today's matches go), then every tie's chance, exactly (P.knockout).
    function finish(r) {
      res.po.fill(0);
      res.ti.fill(0);
      const o = rank();
      const place = new Int32Array(n);
      o.forEach((i, k) => (place[i] = k + 1));
      for (let k = 0; k < 24; k++) res.po[o[k]] = 1;
      const coin = () => (r() < 0.5 ? 1 : 0);
      // x's chance through two legs, the better place at home second.
      const two = (x, y) => (place[x] < place[y] ? 1 - tie(y, x) : tie(x, y));
      const halves = draw([null, ...o], coin).map((lines) => {
        const r16 = lines.map((l) => [l.top, [l.tie[0], l.tie[1]]]);
        return P.knockout([[r16[0], r16[1]], [r16[2], r16[3]]], two);
      });
      for (const [i, p] of P.knockout([halves[0], halves[1]], fin)) res.ti[i] = p;
      return res;
    }
    const turn = (x, y, o) => (o === 'h' ? [Math.max(x, y + 1), y] : o === 'a' ? [x, Math.max(y, x + 1)] : [Math.max(x, y), Math.max(x, y)]);
    for (let r = 0; r < P.RUNS; r++) {
      for (let i = 0; i < n; i++) (p[i] = rows[i].pts), (gd[i] = rows[i].gd), (gf[i] = rows[i].gf), (tb[i] = rand());
      left.forEach(([h, a, lh, la, sh, sa], k) => {
        const x = sh + P.poisson(rand, lh);
        const y = sa + P.poisson(rand, la);
        goals[k] = [x, y];
        book(h, a, x, y, 1);
      });
      rank().forEach((i, k) => {
        pts[i][r] = p[i];
        posSum[i] += k + 1;
        if (k < 8) top8[i]++;
        if (k < 24) top24[i]++;
      });
      const seed = rand() * 4294967296;
      const base = finish(P.rng(seed));
      for (let i = 0; i < n; i++) won[i] += base.ti[i];
      // How the run went first (finish reuses one result object), then the other outcomes.
      const drawnOf = (g) => (goals[g.k][0] > goals[g.k][1] ? 'h' : goals[g.k][1] > goals[g.k][0] ? 'a' : 'd');
      slate.forEach((g, j) => st.add(j, drawnOf(g), base, true));
      slate.forEach((g, j) => {
        const [x, y] = goals[g.k];
        const drawn = drawnOf(g);
        for (const o of ['h', 'd', 'a']) {
          if (o === drawn) continue;
          const [x2, y2] = turn(x, y, o);
          book(g.h, g.a, x, y, -1);
          book(g.h, g.a, x2, y2, 1);
          st.add(j, o, finish(P.rng(seed)));
          book(g.h, g.a, x2, y2, -1);
          book(g.h, g.a, x, y, 1);
        }
      });
    }
    const out = { R, rows, tie, fin, games: left.length, teams: {}, stakes: st.result() };
    rows.forEach((row, i) => {
      const s = Array.from(pts[i]).sort((a, b) => a - b);
      const [lo, hi] = P.range(s);
      out.teams[row.id] = { i, pts: s.reduce((a, b) => a + b, 0) / P.RUNS, lo, hi, top8: top8[i] / P.RUNS, top24: top24[i] / P.RUNS, win: won[i] / P.RUNS, pos: posSum[i] / P.RUNS };
    });
    return out;
  }
  function projected() {
    const table = SB.soccer?.tableRows(LEAGUE);
    if (!table?.rows?.length || !sched.games) return null;
    const key = `${table.at}|${sched.at}`;
    if (memo.key !== key) memo = { key, out: simulate(table) };
    return memo.out;
  }

  // ---------- the page ----------
  function extra() {
    loadSchedule();
    const X = projected();
    const P = SB.proj;
    const wait = sched.error ? '–' : '…';
    const by = (k) => (a, b) => (X?.teams[a.id]?.[k] ?? -1) - (X?.teams[b.id]?.[k] ?? -1);
    return {
      cols: [
        ['xpts', 'Proj', `Projected points: the rest of the league phase played out ${P.RUNS.toLocaleString()} times (hover a number for the range)`],
        ['top8', 'Top 8', 'Chance of a top-8 place: straight to the round of 16'],
        ['top24', 'Top 24', 'Chance of a top-24 place: on to the knockouts (9-24 through the playoff)'],
        ['win', 'Win', 'Chance of winning the Champions League: the knockouts played out in every run, each with its own draw'],
      ],
      sorts: { xpts: by('pts'), top8: by('top8'), top24: by('top24'), win: by('win') },
      cell(r) {
        const t = X?.teams[r.id];
        if (!t) return [`<td class="num st-proj">${wait}</td>`, `<td class="num">${wait}</td>`, `<td class="num">${wait}</td>`, `<td class="num">${wait}</td>`];
        const heat = (x, scale = 1) => `<td class="num st-odds${x >= 0.5 ? ' pos' : ''}" style="--p:${Math.min(1, x * scale).toFixed(3)}">${P.pct(x)}</td>`;
        return [
          `<td class="num st-proj" title="${Math.round(t.pts)} points on average (${t.pts.toFixed(1)}); 8 in 10 runs between ${t.lo} and ${t.hi}. Average place: ${t.pos.toFixed(1)}.">${Math.round(t.pts)}</td>`,
          heat(t.top8),
          heat(t.top24),
          heat(t.win, 4),
        ];
      },
    };
  }
  function note() {
    const X = projected();
    return `<b>Proj</b>, <b>Top 8</b>, <b>Top 24</b> and <b>Win</b>: the rest of the league phase (${X ? `${X.games} matches` : 'every match left'}) played out ${SB.proj.RUNS.toLocaleString()} times, then the knockouts, each run with its own draw. Each club scores and concedes at its league-phase goals for and against a match, pulled toward the average by ${SHRINK} matches, with ${Math.round((HOME_EDGE ** 2 - 1) * 100)}% more goals at home. That's very little to go on, and it knows nothing about how strong a club is in its own league, so treat it as rough.`;
  }

  // The bracket on the page: today's table (or the projected one, by average
  // place), one draw. Each tie shows each club's chance to go through, and the
  // favorite moves on.
  function bracketHTML() {
    const X = projected();
    if (!X) return '';
    const P = SB.proj;
    const rows = X.rows;
    const ids = order === 'projected' ? rows.slice().sort((a, b) => X.teams[a.id].pos - X.teams[b.id].pos) : rows.slice().sort((a, b) => a.rank - b.rank);
    if (ids.length < 24) return '';
    const pos = [null, ...ids.map((r) => X.teams[r.id].i)];
    const place = new Map(pos.slice(1).map((i, k) => [i, k + 1]));
    const coin = P.rng(P.hash(`ucl-draw|${drawNo}`));
    const halves = draw(pos, () => (coin() < 0.5 ? 1 : 0));
    const line = (i, p, won) => {
      const r = rows[i];
      return `<div class="br-team${won ? ' won' : ''}"><i>${place.get(i)}</i>${r.logo ? `<img src="${esc(r.logo)}" alt="" loading="lazy">` : ''}<b>${esc(r.short)}</b><span></span><em>${Math.round(p * 100)}%</em></div>`;
    };
    // A tie: the better place second at home; { html, winner }.
    const tieOf = (x, y, note = '') => {
      const [hi, lo] = place.get(x) < place.get(y) ? [x, y] : [y, x];
      const pLo = X.tie(lo, hi);
      return { html: `<div class="br-match">${line(hi, 1 - pLo, pLo < 0.5)}${line(lo, pLo, pLo >= 0.5)}${note ? `<small>${esc(note)}</small>` : ''}</div>`, winner: pLo >= 0.5 ? lo : hi };
    };
    const col = (title, items) => `<div class="br-col"><h4>${title}</h4><div class="br-list">${items.map((x) => x.html).join('')}</div></div>`;
    const sides = halves.map((lines) => {
      const po = lines.map((l) => tieOf(l.tie[0], l.tie[1]));
      const r16 = lines.map((l, k) => tieOf(l.top, po[k].winner));
      const qf = [tieOf(r16[0].winner, r16[1].winner), tieOf(r16[2].winner, r16[3].winner)];
      const sf = tieOf(qf[0].winner, qf[1].winner);
      return { po, r16, qf, sf };
    });
    const a = sides[0].sf.winner;
    const b = sides[1].sf.winner;
    const pa = X.fin(a, b);
    const final = { html: `<div class="br-match">${line(a, pa, pa >= 0.5)}${line(b, 1 - pa, pa < 0.5)}<small>One match, neutral ground</small></div>` };
    const half = (s, k) => `<section class="br-conf"><h3>${k ? 'Second half' : 'First half'}</h3><div class="br-grid">${col('Playoff', s.po)}${col('Round of 16', s.r16)}${col('Quarterfinals', s.qf)}${col('Semifinal', [s.sf])}</div></section>`;
    const seg = `<div class="seg st-brmode" role="group" aria-label="League phase">${[
      ['current', 'Today’s table'],
      ['projected', 'Projected table'],
    ]
      .map(([k, label]) => `<button type="button" data-uclorder="${k}" class="${order === k ? 'on' : ''}" aria-pressed="${order === k}">${label}</button>`)
      .join('')}<button type="button" data-ucldraw title="Draw the bracket again">Redo the draw</button></div>`;
    const out = ids.slice(24).length;
    return `<div class="st-brhead"><h3 class="ptable-sub st-sub">The knockouts <small>${order === 'projected' ? 'if the league phase ends as projected' : 'if the league phase ended today'} · draw ${drawNo}</small></h3>${seg}</div>
      <div class="bracket ucl-bracket">${half(sides[0], 0)}${half(sides[1], 1)}
        <section class="br-finals"><h3>Final</h3>${final.html}<p class="br-champ">${esc(rows[pa >= 0.5 ? a : b].short)} <small>${Math.round(Math.max(pa, 1 - pa) * 100)}% in the final</small></p></section>
      </div>
      <p class="st-note">Numbers are league-phase places${order === 'projected' ? ' (by average projected place)' : ''}; the ${out} below 24th are out. Percentages are each club's chance to go through the tie (two legs, the better-placed club at home second; level on aggregate, extra time then penalties), from the same goal ratings, and the favorite moves on. The draw only decides which of each pair of places goes where; Redo the draw for another. The <b>Win</b> column above plays every tie in every run, each run with its own draw, so it won't match one bracket.</p>`;
  }
  function click(e) {
    if (e.target.closest('[data-ucldraw]')) {
      drawNo++;
      return true;
    }
    const o = e.target.closest('[data-uclorder]');
    if (o) {
      order = o.dataset.uclorder;
      return true;
    }
    return false;
  }
  function ensure() {
    SB.soccer?.loadTable(LEAGUE);
    loadSchedule();
  }

  SB.uclProj = { extra, note, projected, bracketHTML, click, ensure, LEAGUE };
})();
