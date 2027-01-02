// Football engine (NFL and college). Same contract as the NBA engine — buildTape(summary) and
// viewAt(tape, T) — so ranking, the stream delay and replay need no football
// knowledge. The extras are `drive` (for the field diagram) and `downText`.
//
// ESPN's NFL plays don't list participants, so players are read from the play
// text. Everything comes from plays at or before T, so a delayed board can't
// spoil a stat via the box score.
//
// College (SB.ncaaf) differs only in the feed: plays carry jersey numbers and a
// formation ("#4 T.Castellanos", "No Huddle-Shotgun"), some scoring rows are a
// short summary ("T. Castellanos pass to T. Carter Jr. for 30 yds, for a TD"),
// and overtime is untimed (every OT play reads 0:00), so OT plays are spread out
// in order and the rows are sorted by wall clock (the feed lists them by drive).
(function () {
  const SB = (window.SB = window.SB || {});
  const { periodLabel, modelWP } = SB.engine;
  const { parseClock, upperBound, wallTimes, wallOf } = SB.tape;
  // Regexes from template strings, written raw: a backslash means what it says
  // (in a plain template, `\b` is a backspace and `\d` a bare "d", which broke
  // three patterns here before). re`...` and, case-insensitive, reI`...`.
  const re = (strs, ...vals) => new RegExp(String.raw(strs, ...vals));
  const reI = (strs, ...vals) => new RegExp(String.raw(strs, ...vals), 'i');

  // A pass play (caught or not) is QB_SHARE the quarterback's, the rest the
  // receiver's. Sacks and interceptions are all his. At 50/50 with incompletions
  // his alone, quarterbacks averaged -13.5 Impact (80% negative) on Nov 8-12; at
  // 65/35 they average about -1 and receivers +2.
  const QB_SHARE = 0.65;
  // Defense: on a stop (a play that cost the offense win probability), the
  // defenders the play names share DEF_SHARE of the swing on top of the offense's
  // debit, the way a sack or a pick already credits the defender: tacklers on a
  // run or catch, the defender on an incompletion (NFL "(D.Turner)", college
  // "broken up by"), the forcer and recoverer of a fumble. Before this, only
  // sacks and picks named a defender, so most defenders sat at zero.
  const DEF_SHARE = 0.5;

  function create({ college = false } = {}) {
    const QUARTER = 900;
    const OT = 600;
    const REG_GAME = QUARTER * 4;

    const ADMIN = /^(official timeout|timeout|end period|end of half|end of game|end of regulation|two-minute warning|coin toss)/i;
    const NAME = String.raw`[A-Z][A-Za-z'’]*\.(?:St\. |Van |De |Du |Le )?[A-Z][A-Za-z'’-]*(?: (?:Jr|Sr|II|III|IV)\b\.?)?`;

    // The NFL's playoff overtimes are 15 minutes, as many as it takes (since Jan 2).
    // otLen is the game's being built (buildTape sets it).
    const otFor = (postseason) => (postseason && !college ? 900 : OT);
    let otLen = OT;
    const periodLen = (p) => (p <= 4 ? QUARTER : otLen);
    const OT_STEP = 20; // college OT has no clock: each OT play advances this many seconds

    function elapsedAt(period, clockSec) {
      let e = 0;
      for (let i = 1; i < period; i++) e += periodLen(i);
      return e + (periodLen(period) - clockSec);
    }

    // "(Shotgun) M.Penix pass … , Center-X, Holder-Y." -> just the football.
    function cleanText(raw) {
      let s = (raw || '').replace(/\s+/g, ' ').trim();
      // A replay reversal repeats the whole play; only the final ruling counts.
      s = s.replace(/^.*\bREVERSED\.\s*/, '');
      s = s.replace(/^.*reported in as eligible\.\s*/i, '');
      for (let prev = ''; prev !== s; ) {
        prev = s;
        s = s.replace(/^\([^)]*\)\s*/, '');
      }
      if (college) {
        s = s.replace(/^(?:No Huddle-Shotgun|No Huddle|Shotgun|Pistol)\s+/i, ''); // formation
        s = s.replace(/#\d+\s+/g, ''); // jersey numbers
        s = s.replace(/\b([A-Z][a-z]?)\. (?=[A-Z][a-z])/g, '$1.'); // "T. Carter" -> "T.Carter"
      }
      s = s.replace(re`^Direct snap to ${NAME}\.\s*`, '');
      return s.replace(/,?\s*(?:Center|Holder)-(?:[A-Z][A-Za-z]{0,2}\.\s?)?(?:St\.\s?)?[^,.]*?(?:\s[JS]r\.)?(?=[,.]|$)/g, '').trim();
    }

    const normalize = (s) =>
      s
        .toLowerCase()
        .replace(/\b(jr|sr|ii|iii|iv)\b\.?/g, '')
        .replace(/[^a-z]/g, '');

    function buildRoster(summary) {
      const roster = new Map();
      const byLast = new Map(); // "teamId|lastname" -> [ids]
      const byFull = new Map(); // "teamId|fullname" -> id (college short scoring rows)
      for (const t of summary.boxscore?.players || []) {
        const teamId = String(t.team.id);
        for (const cat of t.statistics || []) {
          for (const a of cat.athletes || []) {
            const ath = a.athlete;
            const id = String(ath.id);
            if (roster.has(id)) continue;
            const parts = (ath.displayName || '').split(' ');
            const first = parts[0] || '';
            const lastRaw = ath.lastName || parts.slice(1).join(' ');
            roster.set(id, {
              id,
              name: ath.displayName,
              last: lastRaw.replace(/\s+(Jr\.?|Sr\.?|II|III|IV)$/, ''),
              first,
              headshot: ath.headshot?.href || '',
              teamId,
            });
            const key = `${teamId}|${normalize(lastRaw)}`;
            byLast.set(key, [...(byLast.get(key) || []), id]);
            byFull.set(`${teamId}|${normalize(ath.displayName || '')}`, id);
          }
        }
      }
      return { roster, byLast, byFull };
    }

    function findPlayer(index, teamId, textName) {
      if (!textName || !teamId) return null;
      const dot = textName.indexOf('.');
      const initial = textName.slice(0, dot).toLowerCase();
      const ids = index.byLast.get(`${teamId}|${normalize(textName.slice(dot + 1))}`);
      if (!ids) return null;
      if (ids.length === 1) return ids[0];
      return ids.find((id) => index.roster.get(id).first.toLowerCase().startsWith(initial)) || ids[0];
    }

    // Who did what on this play, and how much of the WPA swing they get.
    // share is relative to the offense's swing (a defender's is negative).
    // swing: the play's win-probability change for the offense (stops credit the defense).
    function parseCredits(text, type, off, def, index, stat, swing = 0) {
      // College tags a play that stands with an accepted penalty as "Penalty" too:
      // only a pure penalty row or a NO PLAY is dropped there.
      if (/No Play/i.test(text)) return [];
      if (/^Penalty/i.test(type) && (!college || /^PENALTY/i.test(text))) return [];
      const out = [];
      const add = (teamId, name, share, stats) => {
        const id = findPlayer(index, teamId, name);
        if (id) out.push({ id, share, stats });
      };
      const td = /TOUCHDOWN|for a TD\b/.test(text) && !/TOUCHDOWN.*(REVERSED|NULLIFIED)/i.test(text) ? 1 : 0;
      // The text states the credited gain; statYardage nets out penalties, so it is only a fallback.
      const yards = () => {
        const m = text.match(/for (-?\d+) (?:yards?|yds)( loss)?/);
        if (m) return m[2] ? -Number(m[1]) : Number(m[1]);
        return /no gain/.test(text) ? 0 : stat || 0;
      };
      let m;
      // Defenders named on a stop share DEF_SHARE; tackles count either way.
      const stop = swing < 0;
      const tacklers = () => {
        const t = text.match(re`\((${NAME}(?:[;,] ${NAME})*)\)`);
        return t ? t[1].split(/[;,] /) : [];
      };
      const defend = (names, stats) => {
        const ids = names.map((n) => findPlayer(index, def, n)).filter(Boolean);
        for (const id of ids) out.push({ id, share: stop ? -DEF_SHARE / ids.length : 0, stats });
      };

      // College short scoring rows with full names: "Kaleb Edwards 4 Yd pass from
      // Keelon Russell (Conor Talty Kick)", "Darius Taylor 3 Yd Run (…)", "Luke
      // Drzewiecki 38 Yd Field Goal".
      if (college) {
        const full = (teamId, name, share, stats) => {
          const id = index.byFull.get(`${teamId}|${normalize(name)}`);
          if (id) out.push({ id, share, stats });
        };
        const scored = /Touchdown/i.test(type) ? 1 : 0;
        if ((m = text.match(/^(.+?) (\d+) Yd pass from (.+?)(?: \(|$)/))) {
          const y = Number(m[2]);
          full(off, m[3], QB_SHARE, { att: 1, cmp: 1, passYd: y, passTd: scored });
          full(off, m[1], 1 - QB_SHARE, { rec: 1, recYd: y, recTd: scored });
          return out;
        }
        if ((m = text.match(/^(.+?) (\d+) Yd (?:Run|Rush)\b/i))) {
          full(off, m[1], 1, { car: 1, rushYd: Number(m[2]), rushTd: scored });
          return out;
        }
        if ((m = text.match(/^(.+?) (\d+) Yd Field Goal/i))) {
          full(off, m[1], 1, { fga: 1, fgm: 1 });
          return out;
        }
      }

      if ((m = text.match(re`^(${NAME}) \d+ yard field goal is (GOOD|No Good)`))) {
        add(off, m[1], 1, { fga: 1, fgm: m[2] === 'GOOD' ? 1 : 0 });
      } else if ((m = text.match(reI`^(${NAME}) field goal attempt from \d+ yards? (GOOD|NO GOOD)`))) {
        add(off, m[1], 1, { fga: 1, fgm: /^GOOD$/i.test(m[2]) ? 1 : 0 });
      } else if ((m = text.match(re`^(${NAME}) sacked`))) {
        // College counts a sack as a rush for the yards lost.
        const lost = Number((text.match(/loss of (\d+) yards?/) || [])[1] || 0);
        add(off, m[1], 1, college ? { car: 1, rushYd: -lost } : {});
        const sacker = text.match(re`\((${NAME})`);
        if (sacker) add(def, sacker[1], -1, { sacks: 1 });
      } else if ((m = text.match(re`^(${NAME}) pass\b`))) {
        const qb = m[1];
        const pick = text.match(reI`intercepted by (${NAME})`) || text.match(reI`intercepted, (${NAME}) return`);
        if (pick) {
          add(off, qb, 1, { att: 1, int: 1 });
          add(def, pick[1], -1, { defInt: 1 });
        } else if (/pass incomplete/.test(text)) {
          // Shared with the intended receiver like a catch (if the text names one).
          const tgt = text.match(re`\bto (${NAME})`);
          add(off, qb, tgt ? QB_SHARE : 1, { att: 1 });
          if (tgt) add(off, tgt[1], 1 - QB_SHARE, {});
          const pd = text.match(reI`broken up by (${NAME})`) || text.match(re`incomplete[^(\[]*\((${NAME})\)`);
          if (pd) defend([pd[1]], { pd: 1 });
        } else {
          const y = yards();
          const rec = text.match(re`\bto (${NAME})`);
          add(off, qb, rec ? QB_SHARE : 1, { att: 1, cmp: 1, passYd: y, passTd: td });
          if (rec) add(off, rec[1], 1 - QB_SHARE, { rec: 1, recYd: y, recTd: td });
          if (!td) defend(tacklers(), { tkl: 1 });
        }
      } else if ((m = text.match(re`^(${NAME}) (?!punts?\b|kicks?\b|kickoff\b|extra|field goal)`))) {
        add(off, m[1], 1, { car: 1, rushYd: yards(), rushTd: td });
        if (!td) defend(tacklers(), { tkl: 1 });
      }
      // A forced fumble: the forcer (NFL "FUMBLES (X)", college "forced by X") and,
      // if the defense got it, the recoverer share the defense's credit instead.
      const forced = text.match(re`FUMBLES \((${NAME})\)`) || text.match(re`forced by (${NAME})`);
      if (forced) {
        const rec = text.match(reI`recovered by [A-Za-z&]+[- ](${NAME})`);
        for (let k = out.length - 1; k >= 0; k--) if (out[k].share < 0) out[k] = { ...out[k], share: 0 };
        defend(rec && findPlayer(index, def, rec[1]) ? [forced[1], rec[1]] : [forced[1]], {});
        const ff = out.find((c) => c.id === findPlayer(index, def, forced[1]));
        if (ff) ff.stats = { ...ff.stats, ff: 1 };
      }
      // A defensive penalty on the play (not declined or offset): the defense's
      // share is the penalized player's, not the sacker's (Simmons's sack with a
      // teammate's face mask, Nov 2, came out a gain for Seattle).
      // NFL: "PENALTY on CHI-G.Jarrett, Face Mask"; college: "PENALTY Canes Offside (A.Blount)".
      const pen = text.match(re`PENALTY on [A-Z]{2,4}-(${NAME})`) || text.match(re`PENALTY \S+ [^(.]*\((${NAME})\)`);
      if (pen && !/declined|offsetting/i.test(text)) {
        const by = findPlayer(index, def, pen[1]);
        if (by) {
          // Only on plays that already credit a defender (a sack, a pick), so the
          // swing is reassigned, never counted twice.
          const defShare = out.filter((c) => c.share < 0).reduce((s, c) => s + c.share, 0);
          if (defShare < 0) {
            for (let k = out.length - 1; k >= 0; k--) if (out[k].share < 0) out.splice(k, 1, { id: out[k].id, share: 0, stats: out[k].stats });
            out.push({ id: by, share: defShare, stats: {} });
          }
        }
      }
      return out;
    }

    // College feeds can list a timeout minutes ahead of its place (DUKE-ARIZ, Dec 28:
    // one from 1:55 left sat before the plays from 9:03 on), which hid those plays'
    // score and froze the replay. In regulation, a timeout more than 30 seconds past
    // the next play's clock goes after the last play before it.
    function placeTimeouts(rows) {
      const at = (r) => elapsedAt(r.p.period?.number || 1, parseClock(r.p.clock?.displayValue));
      const isAdmin = (r) => ADMIN.test(r.p.type?.text || '');
      const early = rows.filter((r) => /timeout/i.test(r.p.type?.text || '') && isAdmin(r) && (r.p.period?.number || 1) <= 4);
      for (const r of early) {
        const i = rows.indexOf(r);
        const later = rows.slice(i + 1).filter((x) => (x.p.period?.number || 1) === (r.p.period?.number || 1) && !isAdmin(x));
        if (!later.length || at(r) - at(later[0]) <= 30) continue;
        const n = later.findIndex((x) => at(x) >= at(r));
        const last = later[n < 0 ? later.length - 1 : n - 1];
        rows.splice(i, 1);
        r.driveIdx = last.driveIdx;
        rows.splice(rows.indexOf(last) + 1, 0, r);
      }
    }

    function buildTape(summary) {
      const comp = summary?.header?.competitions?.[0];
      if (!comp) return null;
      otLen = otFor(summary.header.season?.type === 3);
      const homeC = comp.competitors.find((c) => c.homeAway === 'home');
      const awayC = comp.competitors.find((c) => c.homeAway === 'away');
      const homeId = String(homeC.team?.id ?? homeC.id);
      const awayId = String(awayC.team?.id ?? awayC.id);
      const index = buildRoster(summary);

      const wpMap = new Map();
      for (const w of summary.winprobability || []) wpMap.set(String(w.playId), w.homeWinPercentage);
      const hasFeedWP = wpMap.size > 0;
      // N09 (Dec 2): the NFL's win chance from the NFL stat (js/nflstat.js) when the
      // game has a pre-game line from the picks; ESPN's otherwise (and in college).
      const ours = college ? null : SB.nflStat?.live?.wpFn?.(summary?.header?.id, homeId, { [homeId]: homeC.team?.abbreviation, [awayId]: awayC.team?.abbreviation }) || null;

      // A live game's drive can appear in both `previous` and `current`.
      const driveList = [];
      const byDrive = new Map();
      for (const d of [...(summary.drives?.previous || []), ...(summary.drives?.current ? [summary.drives.current] : [])]) {
        if (!d?.plays) continue;
        const key = String(d.id);
        if (byDrive.has(key)) {
          const i = byDrive.get(key);
          if (d.plays.length >= driveList[i].plays.length) driveList[i] = d;
        } else {
          byDrive.set(key, driveList.length);
          driveList.push(d);
        }
      }

      const plays = [];
      const ts = [];
      const drives = [];
      const seen = new Set();
      let prevWP = null;

      const rows = [];
      driveList.forEach((d) => {
        const driveIdx = drives.length;
        drives.push({ teamId: d.team?.id != null ? String(d.team.id) : null });
        for (const p of d.plays) {
          const pid = String(p.id);
          if (seen.has(pid)) continue;
          seen.add(pid);
          rows.push({ p, driveIdx });
        }
      });
      // College lists overtime by drive, so "End of OT" / "End of Game" can land
      // before the last possession's plays: within each period, end rows go last (stable).
      if (college) {
        const isEnd = (p) => (/^End (Period|of)/i.test(p.type?.text || '') ? 1 : 0);
        rows.sort((a, b) => (a.p.period?.number || 1) - (b.p.period?.number || 1) || isEnd(a.p) - isEnd(b.p));
        placeTimeouts(rows);
      }
      const times = wallTimes(
        rows.map((r) => wallOf(r.p)),
        rows.map((r) => elapsedAt(r.p.period?.number || 1, parseClock(r.p.clock?.displayValue)))
      );
      // A one-row phantom score: the feed's score jumps on one row and the next
      // row puts it back (IND-TEN, Nov 2: 6-13, then 20-13 on a 5-yard catch, then
      // 6-13 on Jeffery Simmons's sack). ESPN prices that row's win probability on
      // the phantom too, so the swing back landed on the sack (-41 for a sack).
      // Such a row keeps the previous row's score and win probability.
      const key = (r) => `${r.p.awayScore}-${r.p.homeScore}`;
      // A real score is never a phantom, even if the next row was logged stale.
      const scored = (r) => r.p.scoringPlay || /TOUCHDOWN|field goal is GOOD|GOOD \(/i.test(r.p.text || '');
      const phantom = rows.map(
        (r, i) => i > 0 && i + 1 < rows.length && !scored(r) && key(r) !== key(rows[i - 1]) && key(rows[i + 1]) === key(rows[i - 1])
      );
      let otPeriod = 0;
      let otStep = 0;

      // College rows' running score is unreliable (phantom touchdowns on a
      // kickoff row, a few rows of an impossible score, a step backwards), but
      // the summary's scoringPlays list is clean. Walk it alongside the rows: a
      // row moves to the next real score when its own score matches it, or once
      // the game clock has passed that score; otherwise it keeps the last one.
      const sp = college
        ? (summary.scoringPlays || []).map((x) => ({
            a: x.awayScore,
            h: x.homeScore,
            period: x.period?.number || 1,
            elapsed: elapsedAt(x.period?.number || 1, parseClock(x.clock?.displayValue)),
          }))
        : [];
      let spAt = -1;
      const scoreOf = (p, period, rawElapsed) => {
        if (!sp.length) return [p.awayScore, p.homeScore];
        // A scoring row (or the kickoff after it) at the same clock as the score counts as past it.
        const now = p.scoringPlay || /Kickoff/i.test(p.type?.text || '');
        const passed = (x) => x.period < period || (x.period === period && period <= 4 && (x.elapsed < rawElapsed || (now && x.elapsed === rawElapsed)));
        while (spAt + 1 < sp.length && passed(sp[spAt + 1])) spAt++;
        // Only the very next score, and only near its time: a feed row can also
        // carry a score from much later in the game.
        const next = sp[spAt + 1];
        const near = next && (next.period < period || (next.period === period && (period > 4 || next.elapsed <= rawElapsed + 60)));
        if (near && next.a === p.awayScore && next.h === p.homeScore) spAt++;
        return spAt < 0 ? [0, 0] : [sp[spAt].a, sp[spAt].h];
      };

      for (const [i, { p, driveIdx }] of rows.entries()) {
        const pid = String(p.id);
        const period = p.period?.number || 1;
        let elapsed = elapsedAt(period, parseClock(p.clock?.displayValue));
        const [away, home] = phantom[i] ? [plays[plays.length - 1]?.away ?? 0, plays[plays.length - 1]?.home ?? 0] : scoreOf(p, period, elapsed);
        if (college && period > 4) {
          if (period !== otPeriod) [otPeriod, otStep] = [period, 0];
          elapsed = REG_GAME + (period - 5) * OT + Math.min(OT - 1, ++otStep * OT_STEP);
        }
        const t = times[i];

        let wp = hasFeedWP ? wpMap.get(pid) : modelWP(home - away, elapsed, REG_GAME, otLen); // football's 10-minute OT, not the NBA's 5
        if (ours && !phantom[i] && ADMIN.test(p.type?.text || '') && prevWP != null) wp = prevWP; // a timeout or quarter's end moves nothing
        else if (ours && !phantom[i]) {
          // After the play: the next real row's ball and clock (past timeouts and
          // quarter ends); the latest play of a live game, its own end; the last of a
          // finished one, the result.
          let j = i + 1;
          while (rows[j] && ADMIN.test(rows[j].p.type?.text || '') && !/end of (game|half)/i.test(rows[j].p.type?.text || '')) j++;
          const nx = rows[j]?.p;
          if (!nx && comp.status?.type?.completed) wp = home > away ? 1 : home < away ? 0 : 0.5;
          else {
            const nEl = nx ? elapsedAt(nx.period?.number || period, parseClock(nx.clock?.displayValue)) : elapsed;
            // Regulation's end (or an overtime period's) with someone ahead: nothing left.
            const into = (nEl - REG_GAME) % otLen;
            const left = nEl < REG_GAME ? REG_GAME - nEl : into === 0 && home !== away ? 0 : otLen - into;
            const st = (nx ? nx.start : p.end) || {};
            // A regulation snap still to come: the feed stamps a last-second kick 0:00.
            const snap = (nx?.period?.number || period) <= 4 && (nx ? !/^end/i.test(nx.type?.text || '') : left > 0);
            wp = ours({ lead: home - away, down: st.down, dist: st.distance, ytg: st.yardsToEndzone, pos: st.possessionText, off: st.team?.id != null ? String(st.team.id) : null, left, snap });
          }
        }
        if (wp == null || phantom[i]) wp = prevWP == null ? 0.5 : prevWP;
        const delta = prevWP == null ? 0 : wp - prevWP;
        const weight = SB.impact.weight(prevWP, elapsed, REG_GAME, otLen);
        prevWP = wp;

        const type = p.type?.text || '';
        const text = cleanText(p.text);
        const admin = ADMIN.test(type);
        const isKickoff = /^Kickoff/i.test(type);
        const isConversion = /Extra Point|Two.?Point/i.test(type);
        const off = p.start?.team?.id != null ? String(p.start.team.id) : null;
        const endTeam = p.end?.team?.id != null ? String(p.end.team.id) : off;
        const def = off === homeId ? awayId : homeId;

        plays.push({
          ts: t,
          period,
          clock: college && period > 4 ? '' : p.clock?.displayValue || '',
          elapsed,
          home,
          away,
          type,
          text,
          admin,
          kickoff: isKickoff,
          scrimmage: !admin && !isKickoff && !isConversion,
          driveIdx,
          off,
          endTeam,
          scoring: !!p.scoringPlay,
          s: { down: p.start?.down, dist: p.start?.distance, ytg: p.start?.yardsToEndzone, pos: p.start?.possessionText || '' }, // pos: "SEA 49" (js/nflstat.js reads field position from it)
          e: {
            down: p.end?.down,
            dist: p.end?.distance,
            ytg: p.end?.yardsToEndzone,
            text: p.end?.downDistanceText || '',
          },
          credits: admin || isKickoff ? [] : parseCredits(text, type, off, def, index, p.statYardage, off === homeId ? delta : -delta),
          stat: p.statYardage || 0,
          wp,
          delta,
          weight,
        });
        ts.push(t);
      }

      const complete = plays.some((p) => /^End of Game/i.test(p.type));
      return { homeId, awayId, roster: index.roster, plays, ts, drives, hasFeedWP, complete, _n: -1, _view: null, _final: null };
    }

    function driveResult(p) {
      if (!p) return null;
      const type = p.type;
      if (/touchdown/i.test(type) || (p.scoring && /TOUCHDOWN/.test(p.text))) return 'Touchdown';
      if (/Field Goal Good/i.test(type)) return 'Field goal';
      if (/Field Goal/i.test(type)) return 'Missed FG';
      if (/Punt/i.test(type)) return 'Punt';
      if (/Safety/i.test(type)) return 'Safety';
      if (/Interception/i.test(type)) return 'Interception';
      if (p.endTeam && p.off && p.endTeam !== p.off) return p.s.down === 4 ? 'Turnover on downs' : 'Fumble';
      return null;
    }

    // Yards from the left goal line. The away team always drives left to right,
    // matching the hero layout (away on the left, home on the right).
    const absX = (tape, teamId, ytg) => (teamId === tape.awayId ? 100 - ytg : ytg);

    function rowKind(tape, p, x0, x1, result) {
      if (/Punt|Field Goal/i.test(p.type)) return 'kick';
      if (/^Penalty/i.test(p.type)) return 'pen';
      if (result === 'Touchdown') return 'td';
      if (result) return 'to';
      const forward = p.off === tape.awayId ? x1 - x0 : x0 - x1;
      return forward > 0 ? 'gain' : forward < 0 ? 'loss' : 'flat';
    }

    function driveView(tape, n, lastReal, last) {
      if (!lastReal) return null;
      const idx = lastReal.driveIdx;
      const seen = [];
      let firstIdx = -1;
      for (let i = 0; i < n; i++) {
        const p = tape.plays[i];
        if (p.driveIdx !== idx || p.admin) continue;
        seen.push(p);
        if (p.scrimmage && firstIdx < 0) firstIdx = i;
      }
      const scrim = seen.filter((p) => p.scrimmage && p.s.ytg > 0);
      const lastSeen = seen[seen.length - 1];
      const teamId = scrim[0]?.off || lastSeen.endTeam || tape.drives[idx].teamId;
      const sign = teamId === tape.homeId ? 1 : -1;

      const rows = [];
      const yardSeries = [0];
      const wpaSeries = [0];
      let result = null;
      let yards = 0;
      let plays = 0;
      if (scrim.length) {
        const startYtg = scrim[0].s.ytg;
        const baseWP = tape.plays[firstIdx].wp - tape.plays[firstIdx].delta;
        let pos = startYtg;
        let prev = null;
        for (const p of scrim) {
          const r = driveResult(p);
          // ESPN often (about half of NFL punts) gives a kick's starting spot from
          // the other side of the field: a punt from the Saints' own 40 reads "40
          // yards to the end zone" instead of 60. When it mirrors where the previous
          // play ended, use that spot (the bar floated loose from its drive).
          let sYtg = p.s.ytg;
          if (/Punt|Field Goal/i.test(p.type) && prev && prev.endTeam === p.off && Math.abs(prev.e.ytg - sYtg) > 2 && Math.abs(prev.e.ytg + sYtg - 100) <= 2)
            sYtg = prev.e.ytg;
          const isKick = /Punt|Field Goal/i.test(p.type);
          // A kick or turnover ends the drive at the spot of the snap (how drive yards are scored).
          if (!isKick && (!r || r === 'Touchdown')) pos = p.e.ytg;
          // A fumble or failed fourth down still counts the yards gained on the play.
          else if (r === 'Fumble' || r === 'Turnover on downs') pos = p.s.ytg - p.stat;
          if (!/^Penalty/i.test(p.type) && !/Punt/i.test(p.type)) plays++;
          yards = startYtg - pos;
          yardSeries.push(yards);
          wpaSeries.push(sign * (p.wp - baseWP));

          const x0 = absX(tape, p.off, sYtg);
          const x1 = /Field Goal/i.test(p.type) ? absX(tape, p.off, 0) : absX(tape, p.endTeam, p.e.ytg);
          // For the field's hover card: when, the down, the swing for the offense,
          // and who was credited (BONES each, signed for their own side).
          const offDelta = p.off === tape.homeId ? p.delta : -p.delta;
          rows.push({
            x0,
            x1,
            kind: rowKind(tape, p, x0, x1, r),
            text: p.text,
            period: p.period,
            clock: p.clock,
            down: p.s.down,
            dist: p.s.dist,
            ytg: sYtg,
            off: p.off,
            wpa: offDelta,
            who: p.credits.map((c) => ({ id: c.id, last: tape.roster.get(c.id)?.last || '', v: offDelta * c.share * p.weight })),
          });
          if (r) result = r;
          prev = p;
        }
      }
      const lastScrim = scrim[scrim.length - 1];
      if (!result && /^End of (Half|Game)/i.test(last.type)) result = /Game/i.test(last.type) ? 'End of game' : 'End of half';
      const ended = !!result;

      // Plays are stamped at the snap, so time runs through the latest snap
      // (or to the end of the half when the clock ran out).
      const endElapsed = /^End of/i.test(last.type) ? last.elapsed : lastSeen.elapsed;

      const spot = lastScrim || lastSeen;
      const ballTeam = spot.endTeam;
      const ytg = spot.e.ytg;
      let ballX = null;
      let firstX = null;
      if (!ended && ytg > 0) {
        ballX = absX(tape, ballTeam, ytg);
        if (spot.e.down > 0 && spot.e.dist > 0 && spot.e.dist < ytg) firstX = absX(tape, ballTeam, ytg - spot.e.dist);
      }

      return {
        teamId,
        plays,
        time: Math.max(0, endElapsed - seen[0].elapsed),
        yards,
        wpa: wpaSeries[wpaSeries.length - 1],
        yardSeries,
        wpaSeries,
        rows,
        ended,
        result,
        ballX,
        firstX,
        ytg: ended ? null : ytg,
        ballTeam: ended ? null : ballTeam, // who has it at that spot (ytg is from their side)
      };
    }

    function statLines(p) {
      const tds = p.passTd + p.rushTd + p.recTd;
      const td = tds ? ` · ${tds} TD` : '';
      if (p.att >= 5) {
        // A passer's plain TD is a touchdown pass; his running (20+ yards or a score)
        // and catching are labeled apart (since Dec 23: a 4/17 night with 104 yards and a
        // score on the ground read "4/17 · 89 YDS · 1 TD").
        const passTd = p.passTd ? ` · ${p.passTd} TD` : '';
        const int = p.int ? ` · ${p.int} INT` : '';
        const rush = p.rushYd >= 20 || p.rushTd ? ` · ${p.rushYd} RUSH YDS` : '';
        const rushTd = p.rushTd ? ` · ${p.rushTd} RUSH TD` : '';
        const recTd = p.recTd ? ` · ${p.recTd} REC TD` : '';
        return { line: `${p.cmp}/${p.att} · ${p.passYd} YDS${passTd}${int}${rush}${rushTd}${recTd}`, short: `${p.passYd} YDS` };
      }
      if (p.car || p.rec) {
        if (p.rushYd >= p.recYd && p.car) return { line: `${p.car} CAR · ${p.rushYd} YDS${td}`, short: `${p.rushYd} YDS` };
        return { line: `${p.rec} REC · ${p.recYd} YDS${td}`, short: `${p.recYd} YDS` };
      }
      if (p.fga) return { line: `${p.fgm}/${p.fga} FG`, short: `${p.fgm}/${p.fga} FG` };
      // Defense: tackles, sacks, picks, pass breakups, forced fumbles.
      const d = [
        [p.tkl, 'TKL'],
        [p.sacks, p.sacks > 1 ? 'SACKS' : 'SACK'],
        [p.defInt, 'INT'],
        [p.pd, 'PD'],
        [p.ff, 'FF'],
      ].filter(([v]) => v);
      if (d.length) return { line: d.map(([v, l]) => `${v} ${l}`).join(' · '), short: `${d[0][0]} ${d[0][1]}` };
      return { line: '', short: '' };
    }

    const ZERO = { att: 0, cmp: 0, passYd: 0, passTd: 0, int: 0, car: 0, rushYd: 0, rushTd: 0, rec: 0, recYd: 0, recTd: 0, sacks: 0, defInt: 0, fga: 0, fgm: 0, tkl: 0, pd: 0, ff: 0 };

    function viewAt(tape, T, forceFinal) {
      const n = T === Infinity ? tape.plays.length : upperBound(tape.ts, T);
      if (tape._n === n && tape._final === !!forceFinal) return tape._view;

      const players = new Map();
      const series = [];
      const swings = [];
      const impPlays = []; // credited plays: { play, v (home side, leverage-adjusted), credits: [{ id, v }] }
      let leadChanges = 0;
      let lastLeader = 0;
      let minWP = 1;
      let maxWP = 0;
      let last = null;
      let lastReal = null;

      for (let i = 0; i < n; i++) {
        const p = tape.plays[i];
        last = p;
        if (!p.admin) lastReal = p;

        const offDelta = p.off === tape.homeId ? p.delta : -p.delta;
        if (p.credits.length && p.delta)
          impPlays.push({
            play: p,
            v: p.delta * p.weight,
            swing: p.delta,
            credits: p.credits.map((c) => ({ id: c.id, v: offDelta * c.share * p.weight, s: offDelta * c.share })),
          });
        for (const c of p.credits) {
          if (!players.has(c.id)) {
            const r = tape.roster.get(c.id);
            players.set(c.id, { ...r, ...ZERO, wpa: 0, imp: 0, on: false, played: true, moments: [] });
          }
          const pl = players.get(c.id);
          pl.wpa += offDelta * c.share;
          pl.imp += offDelta * c.share * p.weight; // leverage-adjusted (see SB.impact)
          // Each play they were part of, for the chart highlight on hover.
          pl.moments.push({ t: p.elapsed, wp: p.wp, wpa: offDelta * c.share, imp: offDelta * c.share * p.weight, play: p });
          for (const k in c.stats) pl[k] += c.stats[k];
        }

        if (!p.admin && Math.abs(p.delta) >= 0.04) swings.push(p);

        const leader = Math.sign(p.home - p.away);
        if (leader !== 0) {
          if (lastLeader !== 0 && leader !== lastLeader) leadChanges++;
          lastLeader = leader;
        }
        if (p.wp < minWP) minWP = p.wp;
        if (p.wp > maxWP) maxWP = p.wp;
        const tail = series[series.length - 1];
        if (!tail || tail[1] !== p.wp) series.push([p.elapsed, p.wp]);
      }

      let state = 'pre';
      let statusText = '';
      let vol = 0;
      if (last) {
        // Over at the end of the 4th quarter or an overtime with a winner, without
        // waiting for the feed's End of Game row, which can trail by minutes (as
        // basketball's did, Nov 18).
        const decidedAtHorn = /^End (Period|of (Regulation|4th Quarter|Overtime|OT))/i.test(last.type) && last.period >= 4 && last.home !== last.away;
        const ended = /^End of Game/i.test(last.type) || decidedAtHorn || (forceFinal && n === tape.plays.length);
        state = ended ? 'final' : 'live';
        if (ended) statusText = last.period > 4 ? `FINAL/${periodLabel(last.period)}` : 'FINAL';
        else if (/^End of Half/i.test(last.type) || (/^End Period/i.test(last.type) && last.period === 2)) statusText = 'HALFTIME';
        else if (/^End Period/i.test(last.type)) statusText = `END ${periodLabel(last.period)}`;
        else statusText = `${periodLabel(last.period)} ${last.clock}`.trim();

        // Same idea as the NBA: how far win probability has travelled recently.
        vol = SB.tape.swingRange(tape.plays, n, 420); // fading since Dec 2 (I07)
      }

      swings.sort((x, y) => Math.abs(y.delta) - Math.abs(x.delta));
      impPlays.sort((x, y) => Math.abs(y.swing) - Math.abs(x.swing)); // single plays: by swing (see engine.js)
      for (const p of players.values()) {
        Object.assign(p, statLines(p));
        // Credited without a counting stat (a defensive penalty): still listed.
        if (!p.line && (p.imp || p.wpa)) [p.line, p.short] = ['Penalty', 'PEN'];
      }

      const drive = last ? driveView(tape, n, lastReal, last) : null;
      if (drive && state === 'final') drive.ended = true;
      const spot = lastReal;
      const downText = state === 'live' && drive && !drive.ended && spot && spot.e.down > 0 ? spot.e.text : '';

      const view = {
        state,
        statusText,
        period: last ? last.period : 0,
        elapsed: last ? last.elapsed : 0,
        homeScore: last ? last.home : 0,
        awayScore: last ? last.away : 0,
        wp: last ? (state === 'final' ? (last.home > last.away ? 1 : last.home < last.away ? 0 : 0.5) : last.wp) : null,
        series,
        swings: swings.slice(0, 3),
        impSwings: impPlays.slice(0, 8),
        impPlays,
        lastPlay: lastReal ? lastReal.text : '',
        leadChanges,
        vol,
        minWP,
        maxWP,
        players: [...players.values()].filter((p) => p.line),
        playCount: n,
        drive,
        downText,
      };
      SB.impact.applyFloor(view, tape, college ? 'ncaaf' : 'nfl');
      SB.impact.applyVersion(view); // no v2 numbers in football yet: unchanged
      tape._n = n;
      tape._final = !!forceFinal;
      tape._view = view;
      return view;
    }

    return { buildTape, viewAt, periodLabel, REG_GAME, QUARTER, OT, otFor, college };
  }

  SB.nfl = create();
  SB.ncaaf = create({ college: true });
})();
