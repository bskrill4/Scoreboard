// Rankings › NFL (#nfl-season, since Nov 30): players ranked by the NFL predictive
// stat (js/nflstat.js), not BONES. Quarterbacks, and since Dec 3 receivers (N12: every
// pass catcher, by target share); more positions join as the NFL stat grows (POS
// below). The page shares the season's play-by-play with the NFL picks (memory only).
//
// Like the NBA page: a chart of every QB's season, game by game (or a 3-game
// average) or cumulative, for the top 10 / 25 / 50% or all of the table's QBs by
// Rating; Movers, the biggest risers and fallers in Rating over the last 1 or 3
// weeks; and the sortable table. A game's value is points over a backup: his EPA
// minus what a backup's level would have added on the same dropbacks.
(function () {
  const SB = (window.SB = window.SB || {});
  const esc = (s) => SB.ui.esc(String(s ?? ''));

  const POSITIONS = [
    ['QB', 'Quarterbacks'],
    ['WR', 'Receivers'],
  ];
  const TIERS = [
    [0.1, 'Top 10%', 'the very best'],
    [0.25, 'Top 25%', 'the top quarter'],
    [0.5, 'Top 50%', 'the better half'],
    [1, 'All', 'everyone in the table'],
  ];
  const WINDOWS = [
    [1, '1 week', 'week'],
    [3, '3 weeks', '3 weeks'],
  ];
  const ROLL = 3; // games in the "3-game avg" line
  const SHOW = 6; // risers and fallers
  // The table's top six rows get these colors in the table and the chart (the NBA page's).
  const COLORS = ['#3987e5', '#d95926', '#199e70', '#c98500', '#d55181', '#9085e9'];

  // Columns: key, label, value, format, tip. Higher sorts first.
  const sgn = (x, d = 2) => `<span class="${x >= 0 ? 'pos' : 'neg'}">${x >= 0 ? '+' : '−'}${Math.abs(x).toFixed(d)}</span>`;
  const pctc = (x) => `${(x * 100).toFixed(1)}%`;
  const POS = {
    QB: {
      noun: 'QB',
      label: 'QB',
      load: (y) => SB.nflStat.qbSeason(y),
      filters: [
        [3, 'Starters (3+ starts)'],
        [50, '50+ dropbacks'],
        [1, 'Every passer'],
      ],
      min: 3,
      inTable: (r, min) => (min === 3 ? r.gs >= 3 : r.db >= min),
      size: (r) => r.db,
      cols: [
        ['rating', 'Rating', (r) => r.rating, (r) => sgn(r.rating, 1), 'What the picks use: points a game better than a backup. His EPA a dropback, last season at half weight, pulled toward a backup’s level by 200 dropbacks (a team’s planned starter, who started its first game, toward the league’s average less 0.1), × 35 dropbacks.'],
        ['gs', 'GS', (r) => r.gs, (r) => r.gs, 'Starts: games where he had the most dropbacks on his team'],
        ['db', 'DB', (r) => r.db, (r) => r.db, 'Dropbacks: passes, sacks and scrambles'],
        ['epaDb', 'EPA/DB', (r) => r.epaDb, (r) => sgn(r.epaDb), 'Expected points added a dropback this season'],
        ['e', 'EPA', (r) => r.e, (r) => sgn(r.e, 0), 'Expected points added on his dropbacks this season'],
        ['succRate', 'Success', (r) => r.succRate, (r) => `${Math.round(r.succRate * 100)}%`, 'Share of dropbacks that added expected points'],
        ['to', 'TO', (r) => -r.to, (r) => r.to, 'Turnovers on his dropbacks (interceptions, fumbles lost); fewest first'],
        ['last4', 'Last 4', (r) => r.last4 ?? -9, (r) => (r.last4 == null ? '—' : sgn(r.last4)), 'EPA a dropback over his last four starts'],
        ['prev', '2025', (r) => r.prev ?? -9, (r) => (r.prev == null ? '—' : `${sgn(r.prev)} <small>${r.prevDb}</small>`), 'Last season’s EPA a dropback (and dropbacks), on the same expected-points surface'],
      ],
      chartWhat: { game: 'Points over a backup, game by game', avg: 'Points over a backup a game', cum: 'Points over a backup, season so far' },
      hoverGame: (g) => `vs ${g.opp}, ${g.n} dropbacks${g.start ? '' : ' (relief)'}`,
      status: (D) => `league ${D.league >= 0 ? '+' : '−'}${Math.abs(D.league).toFixed(3)} EPA a dropback`,
      sub: 'ranked by the NFL stat (TESTS.md N04)',
      mover: (r, k0, win) => win.some((g) => g.start) && (k0 >= 2 || r.prevDb >= 100),
      moverNote: 'Every quarterback with a start in the window and, before it, 2+ games this season or 100+ dropbacks last season. Rating = points a game over a backup, as the table’s, to date: the line runs from where it stood when the window opened.',
      note: `<b>Rating</b> is the number the NFL picks use for a quarterback: his expected points added (EPA) a dropback (passes, sacks, scrambles), with last season's dropbacks at half weight, pulled toward a backup's level by 200 dropbacks, then shown as points a game over a backup (× 35 dropbacks). A backup's level is the league's average less 0.2 a dropback, which is how passers with under 300 dropbacks in a season have played (2024–26); a team's planned starter (the one who started its first game) is pulled toward the league's average less 0.1 instead, how planned starters new to the job have played (TESTS.md N07). Expected points come from down, distance and field position (fit on the 2025 season), so a dropback is credited for what it did to the drive, not for yards or completions. The chart shows each game's <b>points over a backup</b> (his EPA less a backup's level on the same dropbacks; relief appearances included), or their running total; its tiers are the top 10 / 25 / 50% of the table's QBs by Rating, or all of them, and the table's top six rows (whatever the sort) are colored. A start is a game where he had his team's most dropbacks. Click a column to sort. BONES for every position stays on the board and in the player drawer.`,
    },
    WR: {
      noun: 'receiver',
      label: 'Receiver',
      load: (y) => SB.nflStat.receiverSeason(y),
      filters: [
        [40, 'Regulars (40+ targets)'],
        [20, '20+ targets'],
        [1, 'Everyone targeted'],
      ],
      min: 40,
      inTable: (r, min) => r.n >= min,
      size: (r) => r.n,
      cols: [
        ['rating', 'Rating', (r) => r.rating, (r) => sgn(r.rating, 2), 'Projected EPA a game from his targets with an average passer: his target share (pulled toward 8% by 100 team targets) and his EPA a target beside his own teammates (pulled to zero by 200 targets), weighted as they best predicted the rest of a season in 2024 and on 2025–26 (TESTS.md N12), × the league’s team targets a game.'],
        ['share', 'Share', (r) => r.share, (r) => pctc(r.share), 'Target share: his targets ÷ his team’s targets in the games he was targeted in (a game he played without a target isn’t seen, which flatters a part-timer: the feed has no snap counts, and counting every game since his first target mostly adds injuries and predicted no better, N14). The steadiest receiver number: it predicts his next half-season better than his production does (N11).'],
        ['last4', 'Last 4', (r) => r.last4 ?? -1, (r) => (r.last4 == null ? '—' : pctc(r.last4)), 'Target share over his last four games'],
        ['g', 'G', (r) => r.g, (r) => r.g, 'Games with a target'],
        ['n', 'Tgt', (r) => r.n, (r) => r.n, 'Targets'],
        ['rec', 'Rec', (r) => r.rec, (r) => r.rec, 'Catches (from the play text)'],
        ['yds', 'Yds', (r) => r.yds, (r) => r.yds, 'Receiving yards (from the play text)'],
        ['e', 'EPA', (r) => r.e, (r) => sgn(r.e, 0), 'Expected points added on passes thrown to him (his quarterback’s throws included)'],
        ['epaTgt', 'EPA/Tgt', (r) => r.epaTgt, (r) => sgn(r.epaTgt), 'EPA a target'],
        ['relTgt', 'vs Team', (r) => r.relTgt, (r) => sgn(r.relTgt), 'EPA a target above his teammates’ in the same games: the passer set aside. Barely repeats from one half-season to the next (N11), so the rating counts it only a little.'],
      ],
      chartWhat: { game: 'EPA on his targets, game by game', avg: 'EPA on his targets a game', cum: 'EPA on his targets, season so far' },
      hoverGame: (g) => `vs ${g.opp}, ${g.n} target${g.n === 1 ? '' : 's'} (${Math.round(g.share * 100)}% of the team’s)`,
      status: (D) => `${D.perGame.toFixed(1)} team targets a game`,
      sub: 'ranked by target share (TESTS.md N12)',
      mover: (r, k0, win) => win.length > 0 && r.games.slice(0, k0).reduce((a, g) => a + g.n, 0) >= 20,
      moverNote: 'Every receiver with a target in the window and 20+ targets before it. Rating = projected EPA a game, as the table’s, to date: the line runs from where it stood when the window opened.',
      note: `<b>Receivers</b> are every pass catcher (wide receivers, tight ends and backs; Pos from each team’s roster), read from the play text: the target of every pass, and yards on the ones caught. <b>Rating</b> is his projected EPA a game from his targets with an average passer. It's mostly his <b>target share</b>, the steadiest thing a box score knows about a receiver: who gets the ball repeats from one half-season to the next (r .80–.86 on full seasons), and it predicts his next half's production better than his production does. What a target is worth beside his own teammates (<b>vs Team</b>) hardly repeats, so it counts only a little. Box scores can't see routes, snaps or getting open, so a part-time player's share understates him a route, and a share is relative to who else is playing. It doesn't feed the picks: teams missing their top targets have done what the margin and quarterback expect (TESTS.md N11). The chart shows the EPA on his targets each game, or its running total. Click a column to sort.`,
    },
  };
  const cfg = () => POS[state.pos];
  const posState = {}; // pos -> { status, data, error, sort, dir, min }

  const state = { status: 'idle', data: null, error: null, pos: 'QB', min: 3, sort: 'rating', dir: -1, tier: 0.25, mode: 'game', smooth: false, weeks: 1 };
  // Switching position keeps each position's own data, sort and filter.
  function setPos(pos) {
    posState[state.pos] = { status: state.status, data: state.data, error: state.error, sort: state.sort, dir: state.dir, min: state.min };
    state.pos = pos;
    Object.assign(state, posState[pos] || { status: 'idle', data: null, error: null, sort: 'rating', dir: -1, min: POS[pos].min });
  }
  let root = null;

  async function load() {
    state.status = 'loading';
    draw();
    try {
      const year = SB.api.currentSeason ? SB.api.currentSeason('nfl') : new Date().getFullYear();
      const pos = state.pos;
      const data = await cfg().load(year);
      if (state.pos !== pos) {
        posState[pos] = { ...(posState[pos] || {}), status: 'done', data, sort: 'rating', dir: -1, min: POS[pos].min };
        return;
      }
      state.data = data;
      state.status = 'done';
    } catch (e) {
      state.status = 'error';
      state.error = 'Couldn’t read the season’s games.';
    }
    draw();
  }

  const seg = (attr, items, cur) =>
    `<div class="seg" role="group">${items.map(([v, label]) => `<button type="button" ${attr}="${v}" class="${String(v) === String(cur) ? 'on' : ''}" aria-pressed="${String(v) === String(cur)}">${esc(label)}</button>`).join('')}</div>`;
  const inTable = (r) => cfg().inTable(r, state.min);
  const byRating = () => state.data.rows.filter(inTable).sort((a, b) => b.rating - a.rating);
  function tableRows() {
    const COLS = cfg().cols;
    const col = COLS.find((c) => c[0] === state.sort) || COLS[0];
    return state.data.rows.filter(inTable).sort((a, b) => state.dir * (col[2](a) - col[2](b)) || cfg().size(b) - cfg().size(a));
  }
  const keyOf = (r) => `${r.name}|${r.team}`;
  const colorMap = () => new Map(tableRows().slice(0, COLORS.length).map((r, i) => [keyOf(r), COLORS[i]]));

  // ---------- table ----------
  function tableHTML() {
    const rows = tableRows();
    const colors = colorMap();
    const COLS = cfg().cols;
    const head = COLS.map(([k, label, , , tip]) => {
      const on = k === state.sort;
      return `<th class="${on ? 'sorted' : ''}" title="${esc(tip)}"${on ? ` aria-sort="${state.dir < 0 ? 'descending' : 'ascending'}"` : ''}><button type="button" class="st-sort" data-qbsort="${k}">${label}${on ? `<i aria-hidden="true">${state.dir < 0 ? '▼' : '▲'}</i>` : ''}</button></th>`;
    }).join('');
    const body = rows
      .map((r, i) => {
        const c = colors.get(keyOf(r));
        return `<tr><td>${i + 1}</td><td>${c ? `<i class="qb-sw" style="background:${c}"></i>` : ''}<b>${esc(r.name)}</b></td><td>${esc(r.abbr || '')}${state.pos === 'WR' && r.pos ? ` <small>${esc(r.pos)}</small>` : ''}</td>${COLS.map(([k, , , f]) => `<td class="num${k === 'rating' ? ' cur' : ''}">${f(r)}</td>`).join('')}</tr>`;
      })
      .join('');
    return `<div class="ptable-wrap"><table class="ptable st-table nfl-qbs"><thead><tr><th>#</th><th>${esc(cfg().label)}</th><th>Team</th>${head}</tr></thead><tbody>${body}</tbody></table></div>`;
  }

  // ---------- chart ----------
  let W = 1000;
  let H = 380;
  let R = 118;
  const L = 48;
  const T = 14;
  const B = 30;
  let chart = null;
  function series(r) {
    const gs = r.perGame;
    if (state.mode === 'cum') {
      let s = 0;
      return gs.map((g) => ({ t: g.week, v: (s += g.v), g }));
    }
    if (!state.smooth) return gs.map((g) => ({ t: g.week, v: g.v, g }));
    return gs.map((g, k) => {
      const w = gs.slice(Math.max(0, k - ROLL + 1), k + 1);
      return { t: g.week, v: w.reduce((s, x) => s + x.v, 0) / w.length, g };
    });
  }
  function chartHTML() {
    const ranked = byRating();
    if (!ranked.length) return `<div class="ss-chart empty-note">No ${esc(cfg().noun)}s here yet.</div>`;
    const colors = colorMap();
    const pool = ranked.slice(0, Math.max(1, Math.round(ranked.length * state.tier)));
    for (const r of ranked) if (colors.has(keyOf(r)) && !pool.includes(r)) pool.push(r);
    const shown = pool.map((r) => ({ r, pts: series(r), color: colors.get(keyOf(r)) || null })).filter((s) => s.pts.length);
    W = Math.max(340, Math.min(1000, (root.clientWidth || 1000) - 26));
    H = W < 600 ? 280 : 380;
    R = W < 600 ? 92 : 118;
    const pts = shown.flatMap((s) => s.pts);
    const t0 = Math.min(...pts.map((d) => d.t));
    const t1 = Math.max(...pts.map((d) => d.t));
    let lo = Math.min(0, ...pts.map((d) => d.v));
    let hi = Math.max(0, ...pts.map((d) => d.v));
    const pad = (hi - lo) * 0.06 || 5;
    lo -= pad;
    hi += pad;
    const x = (t) => L + ((t - t0) / Math.max(1, t1 - t0)) * (W - L - R);
    const y = (v) => T + ((hi - v) / (hi - lo)) * (H - T - B);
    const raw = (hi - lo) / 5;
    const mag = Math.pow(10, Math.floor(Math.log10(raw || 1)));
    const step = [1, 2, 2.5, 5, 10].map((m) => m * mag).find((s) => (hi - lo) / s <= 6) || mag * 10;
    let grid = '';
    for (let v = Math.ceil(lo / step) * step; v <= hi; v += step) {
      grid += `<line class="gy${Math.abs(v) < 1e-9 ? ' zero' : ''}" x1="${L}" x2="${W - R}" y1="${y(v).toFixed(1)}" y2="${y(v).toFixed(1)}"/><text class="yl" x="${L - 8}" y="${(y(v) + 4).toFixed(1)}">${Math.round(v)}</text>`;
    }
    const every = t1 - t0 > 9 ? 2 : 1;
    for (let w = t0; w <= t1; w++) {
      if ((w - t0) % every) continue;
      grid += `<line class="gx" x1="${x(w).toFixed(1)}" x2="${x(w).toFixed(1)}" y1="${T}" y2="${H - B}"/><text class="xl" x="${x(w).toFixed(1)}" y="${H - B + 18}">Wk ${w}</text>`;
    }
    const path = (ps) => ps.map((d, k) => `${k ? 'L' : 'M'}${x(d.t).toFixed(1)} ${y(d.v).toFixed(1)}`).join('');
    const alpha = Math.min(0.55, Math.max(0.07, 2.2 / Math.sqrt(shown.length)));
    const gray = shown
      .filter((s) => !s.color)
      .map((s) => `<path class="ss-line" d="${path(s.pts)}" style="stroke-opacity:${alpha.toFixed(2)}"/>`)
      .join('');
    const colored = shown.filter((s) => s.color).sort((a, b) => COLORS.indexOf(a.color) - COLORS.indexOf(b.color));
    const lines = colored.map((s) => `<path class="ss-line hi" d="${path(s.pts)}" style="stroke:${s.color}"/>`).join('');
    const dots = state.mode === 'game' ? colored.map((s) => s.pts.map((d) => `<circle class="ss-pt" cx="${x(d.t).toFixed(1)}" cy="${y(d.v).toFixed(1)}" r="3" style="fill:${s.color}"/>`).join('')).join('') : '';
    const ends = colored.map((s) => ({ s, ly: y(s.pts[s.pts.length - 1].v) })).sort((a, b) => a.ly - b.ly);
    for (let k = 1; k < ends.length; k++) ends[k].ly = Math.max(ends[k].ly, ends[k - 1].ly + 14);
    if (ends.length) ends[ends.length - 1].ly = Math.min(ends[ends.length - 1].ly, H - B - 4);
    for (let k = ends.length - 2; k >= 0; k--) ends[k].ly = Math.min(ends[k].ly, ends[k + 1].ly - 14);
    const labels = ends.map(({ s, ly }) => `<text class="ss-end" x="${W - R + 8}" y="${(Math.max(T + 8, ly) + 4).toFixed(1)}"><tspan class="sw" style="fill:${s.color}">●</tspan> ${esc(s.r.name)}</text>`).join('');
    chart = { shown, x, y };
    const more = shown.length - colored.length;
    const legend = `<p class="pl-legend ss-legend">${colored.map((s) => `<span><i style="background:${s.color}"></i>${esc(s.r.name)}</span>`).join('')}${more > 0 ? `<span><i class="gray"></i>${more} more ${esc(cfg().noun)}${more === 1 ? '' : 's'}</span>` : ''}</p>`;
    const CW = cfg().chartWhat;
    const what = state.mode === 'cum' ? CW.cum : state.smooth ? `${CW.avg}, ${ROLL}-game average` : CW.game;
    return `<div class="ss-chart">
        ${legend}
        <svg class="ss-svg" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(what)} for ${shown.length} ${esc(cfg().noun)}s">
          ${grid}<g>${gray}</g><g>${lines}${dots}</g><g>${labels}</g><g class="ss-hover"></g>
          <rect class="ss-hit" x="${L}" y="${T}" width="${W - L - R}" height="${H - T - B}"/>
        </svg>
        <div class="ss-tip" hidden></div>
      </div>`;
  }
  function hover(ev) {
    const svg = root.querySelector('.ss-svg');
    const layer = root.querySelector('.ss-hover');
    const tip = root.querySelector('.ss-tip');
    if (!svg || !chart) return;
    const box = svg.getBoundingClientRect();
    const px = ((ev.clientX - box.left) / box.width) * W;
    const py = ((ev.clientY - box.top) / box.height) * H;
    let best = null;
    for (const s of chart.shown) {
      let near = null;
      for (const d of s.pts) {
        const dx = Math.abs(chart.x(d.t) - px);
        if (!near || dx < near.dx) near = { d, dx };
      }
      if (!near || near.dx > 30) continue;
      const dist = Math.hypot(near.dx * 0.3, chart.y(near.d.v) - py);
      if (!best || dist < best.dist) best = { s, d: near.d, dist };
    }
    if (!best || best.dist > 40) return leave();
    const { s, d } = best;
    const color = s.color || '#f2f2f5';
    const line = s.pts.map((q, k) => `${k ? 'L' : 'M'}${chart.x(q.t).toFixed(1)} ${chart.y(q.v).toFixed(1)}`).join('');
    layer.innerHTML = `<line class="ss-cross" x1="${chart.x(d.t).toFixed(1)}" x2="${chart.x(d.t).toFixed(1)}" y1="${T}" y2="${H - B}"/><path class="ss-line focus" d="${line}" style="stroke:${color}"/><circle class="ss-pt" cx="${chart.x(d.t).toFixed(1)}" cy="${chart.y(d.v).toFixed(1)}" r="4.5" style="fill:${color}"/>`;
    const rank = byRating().indexOf(s.r) + 1;
    const label = state.mode === 'cum' ? 'season so far' : state.smooth ? `${ROLL}-game avg` : cfg().hoverGame(d.g);
    tip.innerHTML = `<b>${esc(s.r.name)}</b> <small>${esc(s.r.abbr || '')} · #${rank} in Rating (${sgn(s.r.rating, state.pos === 'WR' ? 2 : 1)})</small><br>Week ${d.t} · ${esc(label)} <b class="${d.v >= 0 ? 'pos' : 'neg'}">${d.v >= 0 ? '+' : '−'}${Math.abs(d.v).toFixed(1)}</b>`;
    tip.hidden = false;
    const wrap = root.querySelector('.ss-chart').getBoundingClientRect();
    const left = (chart.x(d.t) / W) * box.width + (box.left - wrap.left);
    const top = (chart.y(d.v) / H) * box.height + (box.top - wrap.top);
    tip.style.left = `${Math.min(wrap.width - 230, Math.max(0, left + 12))}px`;
    tip.style.top = `${Math.max(0, top - 54)}px`;
  }
  function leave() {
    const layer = root?.querySelector('.ss-hover');
    const tip = root?.querySelector('.ss-tip');
    if (layer) layer.innerHTML = '';
    if (tip) tip.hidden = true;
  }

  // ---------- movers ----------
  // Rating after each game, against where it stood when the window opened (last
  // season's half weight counts as where a QB started). A mover needs a start in
  // the window and, before it, 2+ games or 100+ dropbacks last season.
  function movers() {
    const from = state.data.lastWeek - state.weeks + 1;
    const out = [];
    for (const r of state.data.rows) {
      const k0 = r.games.filter((g) => g.week < from).length;
      const win = r.games.slice(k0);
      if (!cfg().mover(r, k0, win)) continue;
      const path = r.path.slice(k0);
      out.push({ r, inWin: win.length, now: path[path.length - 1], change: path[path.length - 1] - path[0], path });
    }
    out.sort((a, b) => b.change - a.change);
    return {
      risers: out.filter((x) => x.change > 0).slice(0, SHOW),
      fallers: out
        .filter((x) => x.change < 0)
        .reverse()
        .slice(0, SHOW),
    };
  }
  function spark(path) {
    const w = 72;
    const h = 26;
    const lo = Math.min(...path);
    const hi = Math.max(...path);
    const x = (k) => 2 + (k / Math.max(1, path.length - 1)) * (w - 6);
    const y = (v) => 3 + (hi === lo ? (h - 6) / 2 : ((hi - v) / (hi - lo)) * (h - 6));
    const d = path.map((v, k) => `${k ? 'L' : 'M'}${x(k).toFixed(1)} ${y(v).toFixed(1)}`).join('');
    const last = path.length - 1;
    return `<svg class="mv-spark" viewBox="0 0 ${w} ${h}" aria-hidden="true"><path d="${d}"/><circle cx="${x(last).toFixed(1)}" cy="${y(path[last]).toFixed(1)}" r="2.5"/></svg>`;
  }
  function moversHTML() {
    const { risers, fallers } = movers();
    const signed = (v) => `${v >= 0 ? '+' : '−'}${Math.abs(v).toFixed(state.pos === 'WR' ? 2 : 1)}`;
    const row = ({ r, inWin, now, change, path }) => `<li>
        <span class="mv-who"><b>${esc(r.name)}</b><small>${esc([r.abbr, `${inWin} game${inWin === 1 ? '' : 's'}`, `now ${signed(now)}`].filter(Boolean).join(' · '))}</small></span>
        ${spark(path)}
        <span class="mv-chg ${change >= 0 ? 'pos' : 'neg'}">${signed(change)}</span>
      </li>`;
    const list = (title, rows) => `<div class="mv-col"><div class="mv-head"><span>${title}</span><span>Change</span></div><ol>${rows.length ? rows.map(row).join('') : '<li class="mv-none">Nobody yet.</li>'}</ol></div>`;
    const win = WINDOWS.find(([w]) => w === state.weeks);
    const wk = state.data.lastWeek;
    const span = state.weeks === 1 ? `week ${wk}` : `weeks ${wk - state.weeks + 1}–${wk}`;
    return `<section class="movers">
        <div class="mv-top">
          <div><h3>Movers</h3><p>Change in Rating over the past ${win[2]} (${span})</p></div>
          ${seg('data-qbmove', WINDOWS, state.weeks)}
        </div>
        <div class="mv-cols">${list('Risers', risers)}${list('Fallers', fallers)}</div>
        <p class="mv-note">${cfg().moverNote}</p>
      </section>`;
  }

  // ---------- page ----------
  let dirty = true;
  function draw() {
    if (!root || root.hidden) {
      dirty = true;
      return;
    }
    dirty = false;
    const D = state.data;
    const done = state.status === 'done';
    const status = done ? `${D.games} games · through week ${D.lastWeek} · ${cfg().status(D)}` : state.status === 'error' ? state.error : 'Reading the season’s play-by-play…';
    const n = done ? Math.max(1, Math.round(byRating().length * state.tier)) : 0;
    const tier = TIERS.find(([v]) => v === state.tier);
    root.innerHTML = `<div class="players-head">
        <div><h2>Rankings</h2><p class="ss-status">NFL · ${esc(status)}</p></div>
        ${POSITIONS.length > 1 ? seg('data-qbpos', POSITIONS, state.pos) : ''}
      </div>
      ${SB.ui.rankTabs('nfl-season')}
      ${
        done
          ? `<div class="ss-top"><div class="ss-controls">
          ${seg('data-qbtier', TIERS, state.tier)}
          ${seg('data-qbmode', [['game', 'Game by game'], ['cum', 'Cumulative']], state.mode)}
          ${state.mode === 'game' ? `<label class="ss-check"><input type="checkbox" data-qbsmooth ${state.smooth ? 'checked' : ''}> ${ROLL}-game avg</label>` : ''}
          <span class="ss-count">${n} ${esc(cfg().noun)}${n === 1 ? '' : 's'} · ${esc(tier[2])} by Rating</span>
        </div></div>
        <div class="ss-chart-slot">${chartHTML()}</div>
        <div class="ss-movers-slot">${moversHTML()}</div>`
          : ''
      }
      <h3 class="ptable-sub st-sub">${esc(POSITIONS.find(([k]) => k === state.pos)[1])} <small>${esc(cfg().sub)}</small></h3>
      ${seg('data-qbmin', cfg().filters, state.min)}
      ${done ? tableHTML() : `<p class="st-note">${esc(status)}</p>`}
      <p class="players-note">${cfg().note}</p>`;
  }

  function bind() {
    root.addEventListener('click', (e) => {
      const b = e.target.closest('[data-qbsort],[data-qbmin],[data-qbtier],[data-qbmode],[data-qbmove],[data-qbpos]');
      if (!b) return;
      const d = b.dataset;
      if (d.qbpos) {
        if (d.qbpos === state.pos) return;
        setPos(d.qbpos);
        if (state.status === 'idle') return void load();
        return draw();
      }
      if (d.qbsort) {
        if (d.qbsort === state.sort) state.dir = -state.dir;
        else [state.sort, state.dir] = [d.qbsort, -1];
      }
      if (d.qbmin) state.min = Number(d.qbmin);
      if (d.qbtier) state.tier = Number(d.qbtier);
      if (d.qbmode) state.mode = d.qbmode;
      if (d.qbmove) {
        state.weeks = Number(d.qbmove);
        const slot = root.querySelector('.ss-movers-slot');
        if (slot) slot.innerHTML = moversHTML();
        return;
      }
      draw();
    });
    root.addEventListener('change', (e) => {
      if (!e.target.matches('[data-qbsmooth]')) return;
      state.smooth = e.target.checked;
      draw();
    });
    root.addEventListener('pointermove', (e) => (e.target.closest('.ss-svg') ? hover(e) : leave()));
    root.addEventListener('pointerleave', leave);
    let resizeTimer = null;
    window.addEventListener('resize', () => {
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(() => {
        const slot = root.querySelector('.ss-chart-slot');
        if (slot && !root.hidden && state.status === 'done') slot.innerHTML = chartHTML();
      }, 200);
    });
  }

  // main.js: render() whenever the tab shows; refresh() after a BONES setting
  // changes (nothing here depends on it).
  function render() {
    if (!root) {
      root = document.getElementById('nflseason');
      bind();
    }
    if (state.status === 'idle') load();
    else if (dirty || !root.querySelector('.players-head')) draw(); // the app calls this every tick: redraw only on a change
  }
  function refresh() {}

  SB.nflSeason = { render, refresh };
})();
