// Data access. ESPN's public site API sends `access-control-allow-origin: *`,
// so the browser can call it directly — no backend or API key needed.
// To add another sport later, add another entry to LEAGUES and a matching engine.
(function () {
  const SB = (window.SB = window.SB || {});

  // ---- a spare host for ESPN's site API (since Dec 10) ----
  // On Dec 10 ESPN's CDN started refusing site.api.espn.com from the user's home
  // network (403 "Access Denied", which the browser reports as a CORS error), so
  // the board showed no games there, on GitHub Pages and locally alike, while the
  // cloud logger (GitHub's network) still read it. site.web.api.espn.com serves the
  // same paths with the same payloads and CORS. Every module fetches ESPN on its
  // own, so this wraps fetch once: a request to site.api that fails that way is
  // retried on the spare, and the next SPARE_FOR go straight there (remembered
  // across reloads). Timeouts aren't retried.
  const PRIMARY = 'site.api.espn.com';
  const SPARE = 'site.web.api.espn.com';
  const SPARE_FOR = 30 * 60e3;
  const SPARE_KEY = 'sb.espnSpareUntil';
  let spareUntil = 0;
  try {
    spareUntil = Number(localStorage.getItem(SPARE_KEY)) || 0;
  } catch (e) {}
  const useSpare = () => {
    spareUntil = Date.now() + SPARE_FOR;
    try {
      localStorage.setItem(SPARE_KEY, String(spareUntil));
    } catch (e) {}
  };
  const nativeFetch = window.fetch.bind(window);
  window.fetch = async function (input, init) {
    const url = typeof input === 'string' ? input : input instanceof URL ? input.href : null;
    if (!url || !url.startsWith(`https://${PRIMARY}/`)) return nativeFetch(input, init);
    const spare = `https://${SPARE}/${url.slice(PRIMARY.length + 9)}`;
    if (Date.now() < spareUntil) return nativeFetch(spare, init);
    let res;
    try {
      res = await nativeFetch(url, init);
    } catch (e) {
      if (e?.name === 'AbortError' || e?.name === 'TimeoutError') throw e;
      useSpare();
      return nativeFetch(spare, init);
    }
    if (res.status !== 403) return res;
    useSpare();
    return nativeFetch(spare, init);
  };
  SB.espnHost = { spareActive: () => Date.now() < spareUntil, PRIMARY, SPARE };

  // ---- days, shared by the board, the drawer and the season pages ----
  // A "sports day" runs 6am to 6am, so a late game stays on the night it started
  // and the board turns over to the next day's slate at 6am. Days are 'YYYYMMDD'.
  const pad = (n) => String(n).padStart(2, '0');
  const ymd = (d) => `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}`;
  const parseDay = (s) => new Date(Number(s.slice(0, 4)), Number(s.slice(4, 6)) - 1, Number(s.slice(6, 8)));
  const dayOf = (t) => ymd(new Date(t - 6 * 3600 * 1000)); // the sports day of a time (ms)
  const shiftDay = (s, n) => {
    const d = parseDay(s);
    d.setDate(d.getDate() + n);
    return ymd(d);
  };
  SB.days = { pad, ymd, parseDay, dayOf, shiftDay, today: () => dayOf(Date.now()) };

  const LEAGUES = {
    nba: {
      site: 'https://site.api.espn.com/apis/site/v2/sports/basketball/nba',
      stats: 'https://site.web.api.espn.com/apis/common/v3/sports/basketball/nba',
      // [sort, how many, tiers of [rank cutoff, weight], optional re-rank]
      // NBA: points + rebounds + assists per game, so a Jokic or a rebounding big
      // ranks with the scorers (re-ranked from the top 200 scorers).
      starLists: [['offensive.avgPoints', 50, [[10, 1], [25, 0.6], [Infinity, 0.3]], { pool: 200, score: (s) => s.avgPoints + s.avgRebounds + s.avgAssists }]],
    },
    nfl: {
      site: 'https://site.api.espn.com/apis/site/v2/sports/football/nfl',
      stats: 'https://site.web.api.espn.com/apis/common/v3/sports/football/nfl',
      starLists: [
        ['passing.passingYards', 20, [[8, 1], [Infinity, 0.6]]],
        ['rushing.rushingYards', 12, [[6, 0.5], [Infinity, 0.3]]],
        ['receiving.receivingYards', 12, [[6, 0.5], [Infinity, 0.3]]],
      ],
    },
    // Men's college basketball. ESPN's default slate is games with a Top 25 team.
    ncaam: {
      allGroups: 'groups=50&limit=400',
      site: 'https://site.api.espn.com/apis/site/v2/sports/basketball/mens-college-basketball',
      stats: 'https://site.web.api.espn.com/apis/common/v3/sports/basketball/mens-college-basketball',
      core: 'https://sports.core.api.espn.com/v2/sports/basketball/leagues/mens-college-basketball',
      starLists: [['offensive.avgPoints', 40, [[10, 0.7], [Infinity, 0.4]]]],
    },
    // College football. The board keeps games with a Top 25 team (see
    // rankings()); the day's scoreboard asks for all of FBS so none is missed.
    ncaaf: {
      site: 'https://site.api.espn.com/apis/site/v2/sports/football/college-football',
      stats: 'https://site.web.api.espn.com/apis/common/v3/sports/football/college-football',
      allGroups: 'groups=80&limit=400',
      // Leaders cover all of FBS, so a star is rarer than in the NFL: smaller weights.
      starLists: [
        ['passing.passingYards', 15, [[5, 0.7], [Infinity, 0.5]]],
        ['rushing.rushingYards', 10, [[5, 0.5], [Infinity, 0.3]]],
        ['receiving.receivingYards', 10, [[5, 0.5], [Infinity, 0.3]]],
      ],
    },
    // NHL. No win probability in the feed: js/engine-nhl.js models it.
    nhl: {
      site: 'https://site.api.espn.com/apis/site/v2/sports/hockey/nhl',
      stats: 'https://site.web.api.espn.com/apis/common/v3/sports/hockey/nhl',
      // Tiers like the NBA's, so a game's star bar isn't easier to fill in hockey.
      starLists: [['offensive.points', 30, [[10, 1], [20, 0.6], [Infinity, 0.3]]]],
    },
  };
  LEAGUES.nba.core = 'https://sports.core.api.espn.com/v2/sports/basketball/leagues/nba';

  // What the rest of the app needs to know per league, in one place: its label,
  // whether it's football (same engine and layout), and its engine (registered
  // by the engine files, which load after this one).
  const INFO = {
    nba: { name: 'NBA', engine: 'engine' },
    nfl: { name: 'NFL', engine: 'nfl', football: true },
    ncaam: { name: 'NCAAM', engine: 'ncaam' },
    ncaaf: { name: 'NCAAF', engine: 'ncaaf', football: true },
    nhl: { name: 'NHL', engine: 'nhl' },
  };
  SB.league = {
    name: (l) => INFO[l]?.name || (l === 'soccer' ? 'Soccer' : String(l).toUpperCase()),
    football: (l) => !!INFO[l]?.football,
    engine: (l) => SB[INFO[l].engine],
  };

  // ESPN's id for the season under way: basketball and hockey by the year it ends
  // (2027 for 2026-27, from August on), football by the year it starts (2026 runs
  // into February 2027).
  function currentSeason(league, now = new Date()) {
    const y = now.getFullYear();
    if (INFO[league]?.football) return now.getMonth() >= 2 ? y : y - 1;
    return now.getMonth() >= 7 ? y + 1 : y;
  }

  // Every request gives up after FETCH_TIMEOUT, so one stalled connection can't
  // hold up the poll loop (which waits for a round of requests to finish).
  const FETCH_TIMEOUT = 15000;
  async function getJSON(url) {
    const res = await fetch(url, { signal: AbortSignal.timeout(FETCH_TIMEOUT) });
    if (!res.ok) throw new Error(`${res.status} for ${url}`);
    return res.json();
  }

  // A failed read below is given up on for this long, then asked for again.
  const RETRY_AFTER = 5 * 60e3;

  // Career triple-doubles per athlete (NBA or college), fetched once on first ask.
  // undefined = not asked yet / loading, null = unavailable, number = count.
  const careerTD = new Map();
  function tripleDoubles(id, league = 'nba') {
    if (!careerTD.has(id)) {
      careerTD.set(id, undefined);
      getJSON(`${LEAGUES[league].core}/athletes/${id}/statistics`)
        .then((data) => {
          let n = 0; // no stat row = never had one
          for (const c of data.splits?.categories || []) for (const s of c.stats || []) if (s.name === 'tripleDouble') n = s.value || 0;
          careerTD.set(id, n);
        })
        .catch(() => {
          careerTD.set(id, null);
          setTimeout(() => careerTD.delete(id), RETRY_AFTER);
        });
    }
    return careerTD.get(id);
  }

  // Team rosters, fetched once per team on first ask (same contract as above:
  // undefined while loading, [] if unavailable, else ESPN athlete objects).
  const rosters = new Map();
  function roster(teamId, league) {
    const key = `${league}:${teamId}`;
    if (!rosters.has(key)) {
      rosters.set(key, undefined);
      getJSON(`${LEAGUES[league].site}/teams/${teamId}/roster`)
        .then((d) => rosters.set(key, d.athletes || []))
        .catch(() => {
          rosters.set(key, []);
          setTimeout(() => rosters.delete(key), RETRY_AFTER);
        });
    }
    return rosters.get(key);
  }

  const gamelogs = new Map(); // "league:id" -> Promise of { games, experience }
  const rosterLists = new Map(); // "league:teamId" -> Promise of athletes
  const teamLists = new Map(); // league -> Promise of every team in it
  // One athlete: name, position, jersey, current team, headshot. Cached per page
  // load (the drawer and the game log both ask for it).
  const athletes = new Map();
  function athleteCached(id, league = 'nba') {
    const key = `${league}:${id}`;
    if (!athletes.has(key)) {
      const p = getJSON(`${LEAGUES[league].stats}/athletes/${id}`);
      athletes.set(key, p);
      p.catch(() => athletes.delete(key));
    }
    return athletes.get(key);
  }
  const rankCache = new Map(); // league -> { at, ttl, p: Promise of { ranks, source } }
  const schedules = new Map(); // "league:teamId" -> Promise of the team's schedule

  SB.api = {
    // The NBA Cup final: ESPN files it as a regular-season game (season type 2),
    // but it isn't one (it doesn't count in the standings or players' season
    // stats), unlike the Cup's group games, quarterfinals and semifinals. Its
    // competition type is "CC" (Commissioner's Cup), note "NBA Cup Championship".
    // Season-based loaders skip it; the board, recap and picks keep it (TESTS.md T46).
    isCupFinal(e) {
      const c = e?.competitions?.[0];
      if (!c) return false;
      return c.type?.abbreviation === 'CC' || c.type?.slug === 'commissioners-cup' || (c.notes || []).some((n) => /cup championship/i.test(n.headline || ''));
    },
    // A team's schedule, cached per page load (for counting games a player missed).
    teamScheduleCached(teamId, league = 'nba') {
      const key = `${league}:${teamId}`;
      if (!schedules.has(key)) {
        const p = getJSON(`${LEAGUES[league].site}/teams/${teamId}/schedule`);
        schedules.set(key, p);
        p.catch(() => schedules.delete(key));
      }
      return schedules.get(key);
    },
    leagues: Object.keys(LEAGUES),
    getJSON,
    currentSeason,
    tripleDoubles,
    roster,

    // date: 'YYYYMMDD' or undefined for the current slate.
    // all: college only — every Division I (FBS for football) game, not just
    // ESPN's Top 25 slate. College football always asks for all of FBS.
    //
    // College football with a date also sends seasontype=2. Once the bowls are
    // set, ESPN ignores the date without it and answers any day with the whole
    // postseason (Dec 13, 2026: 47 games from Dec 15 to Jan 26, so the playoff's
    // first round showed as today's). With it, the date holds, and that day's
    // bowl and playoff games still come back. In case that stops working, games
    // that aren't on the day asked for are dropped: a day's kickoffs run from
    // its midnight UTC to about 05:00 UTC the next day (36 hours leaves room).
    scoreboard(date, league = 'nba', all = false) {
      const cfg = LEAGUES[league];
      const cfb = league === 'ncaaf';
      const params = [date ? `dates=${date}` : '', date && cfb ? 'seasontype=2' : '', all || cfb ? cfg.allGroups : ''].filter(Boolean).join('&');
      const board = getJSON(`${LEAGUES[league].site}/scoreboard${params ? `?${params}` : ''}`);
      if (!date || !cfb) return board;
      const d = String(date);
      const from = Date.UTC(+d.slice(0, 4), +d.slice(4, 6) - 1, +d.slice(6, 8));
      return board.then((j) => ({ ...j, events: (j.events || []).filter((e) => Date.parse(e.date) >= from && Date.parse(e.date) < from + 36 * 3600e3) }));
    },

    // Play-by-play, per-play win probability, and box score for one game.
    // The cache-buster (changes every 5s) skips stale copies on ESPN's CDN,
    // which can lag the live game by several minutes.
    summary(eventId, league = 'nba') {
      return getJSON(`${LEAGUES[league].site}/summary?event=${eventId}&_=${Math.floor(Date.now() / 5000)}`);
    },

    // College football's Top 25: the College Football Playoff rankings once the
    // committee has released them (the second half of the season), the AP poll
    // before that. Map of team id -> rank, plus which poll it came from.
    // Cached for an hour once it succeeds; null if the feed is down (callers fall
    // back to ESPN's own rank on the scoreboard), retried after a minute.
    async rankings(league = 'ncaaf') {
      const hit = rankCache.get(league);
      if (hit && Date.now() - hit.at < hit.ttl) return hit.p;
      const p = getJSON(`${LEAGUES[league].site}/rankings`)
        .then((d) => {
          const lists = d.rankings || [];
          const cfp = lists.find((r) => r.type === 'cfp' && r.ranks?.length);
          const ap = lists.find((r) => r.type === 'ap' && r.ranks?.length);
          // Since Dec 6: on selection day ESPN swaps the committee's Top 25 for the
          // bracket's 12 seeds ("CFP Seedings", type "tournament"). The seeds rank
          // 1-12 (the committee's final order, a fifth champion at its seed), and the
          // AP poll fills 13-25 in its order. date: when the ranking came out (a title
          // game played after it moves the seeds, js/standings-cfb.js).
          const seeds = !cfp && lists.find((r) => /playoff|cfp/i.test(`${r.name} ${r.shortName}`) && r.ranks?.length && r.ranks.length <= 16);
          const pick = cfp || seeds || ap;
          if (!pick) return null;
          const ranks = new Map();
          for (const r of pick.ranks) if (r.team?.id != null && r.current <= 25) ranks.set(String(r.team.id), r.current);
          if (seeds && ap) for (const r of ap.ranks) if (r.team?.id != null && ranks.size < 25 && !ranks.has(String(r.team.id))) ranks.set(String(r.team.id), ranks.size + 1);
          const date = Date.parse(pick.date) || null;
          return { ranks, source: pick === ap ? 'AP' : 'CFP', seeds: !!seeds, name: seeds ? `${pick.name} (13–25: the AP poll)` : pick.name, date };
        })
        .catch(() => null);
      const entry = { at: Date.now(), ttl: 3600000, p };
      rankCache.set(league, entry);
      p.then((r) => {
        if (!r) entry.ttl = 60000;
      });
      return p;
    },

    // Every team in a league (college: all of Division I basketball, FBS
    // football), for picking favorite teams (js/myteams.js). Read from the
    // standings: ESPN's /teams list doesn't allow cross-origin requests. The
    // slimmed list is kept in localStorage for a week.
    teams(league = 'nba') {
      if (!teamLists.has(league)) {
        const KEY = `sb.teams.${league}`;
        try {
          const c = JSON.parse(localStorage.getItem(KEY) || 'null');
          if (c && Date.now() - c.at < 7 * 864e5 && c.list?.length) teamLists.set(league, Promise.resolve(c.list));
        } catch (e) {}
      }
      if (!teamLists.has(league)) {
        const url = `${LEAGUES[league].stats.replace('/apis/common/v3/', '/apis/v2/')}/standings`;
        const p = getJSON(url).then((d) => {
          const seen = new Map();
          const walk = (o) => {
            if (Array.isArray(o)) return o.forEach(walk);
            if (!o || typeof o !== 'object') return;
            const t = o.team;
            if (t && t.id != null && t.abbreviation && !seen.has(String(t.id))) {
              const logos = t.logos || [];
              const logo = (logos.find((l) => l.rel?.includes('dark')) || logos[0])?.href || '';
              seen.set(String(t.id), { id: String(t.id), abbr: t.abbreviation, name: t.displayName || t.name || '', short: t.shortDisplayName || '', location: t.location || '', nickname: t.name || '', logo });
            }
            for (const v of Object.values(o)) if (v && typeof v === 'object') walk(v);
          };
          walk(d);
          const list = [...seen.values()];
          if (!list.length) throw new Error(`No teams in the ${league} standings`);
          try {
            localStorage.setItem(`sb.teams.${league}`, JSON.stringify({ at: Date.now(), list }));
          } catch (e) {}
          return list;
        });
        teamLists.set(league, p);
        p.catch(() => teamLists.delete(league));
      }
      return teamLists.get(league);
    },

    // A team's roster as one flat list (NFL rosters come grouped by unit),
    // cached per page load. For player positions on the NFL season page.
    teamRoster(teamId, league = 'nba') {
      const key = `${league}:${teamId}`;
      if (!rosterLists.has(key)) {
        const p = getJSON(`${LEAGUES[league].site}/teams/${teamId}/roster`).then((d) =>
          (d.athletes || []).flatMap((x) => (Array.isArray(x.items) ? x.items : [x]))
        );
        rosterLists.set(key, p);
        p.catch(() => rosterLists.delete(key));
      }
      return rosterLists.get(key);
    },

    // Every game in one month ('YYYYMM'), for building a season.
    // A soccer day (js/recap.js; the board's own soccer loads in js/soccer.js).
    soccerDay(date, path) {
      return getJSON(`https://site.api.espn.com/apis/site/v2/sports/${path}/scoreboard?dates=${date}`);
    },
    scoreboardMonth(month, league = 'nba') {
      return getJSON(`${LEAGUES[league].site}/scoreboard?dates=${month}&limit=500`);
    },

    // A team's season schedule (past games carry their final scores).
    teamSchedule(teamId, league = 'nba') {
      return getJSON(`${LEAGUES[league].site}/teams/${teamId}/schedule`);
    },

    athlete: athleteCached, // see athleteCached

    // An athlete's games this season (regular season): [{ eventId, date, stats: { name: value } }],
    // oldest first, plus their experience ("Rookie", "3rd Season"). Cached per page load.
    // season: e.g. 2026 for 2025-26 (default: the current season).
    gamelog(id, league = 'nba', season = null) {
      // Always a season: without one ESPN sends the player's latest season with
      // games, which for someone who hasn't played yet this season is last season's
      // (Nov 26: Ariel Hukporti's drawer listed his 54 games of 2025-26 as this season's).
      season = season || currentSeason(league);
      const key = `${league}:${id}:${season}`;
      if (!gamelogs.has(key)) {
        const p = Promise.all([
          getJSON(`${LEAGUES[league].stats}/athletes/${id}/gamelog${season ? `?season=${season}` : ''}`),
          athleteCached(id, league).catch(() => null),
        ]).then(([d, a]) => {
          const names = d.names || [];
          // Pro logs say "2026-27 Regular Season"; college logs just "2026-27 Season"
          // (Nov 17: reading that as no games made every NCAAM player a "season debut").
          const types = d.seasonTypes || [];
          const reg =
            types.find((s) => /regular/i.test(s.displayName || '')) ||
            types.find((s) => !/post|playoff|tournament|play-in|preseason/i.test(s.displayName || '')) || { categories: [] };
          const games = [];
          for (const c of reg.categories || []) {
            for (const e of c.events || []) {
              const meta = d.events?.[e.eventId];
              // ESPN logs the NBA Cup final in the regular season; it isn't one (T46).
              if (!meta || /cup championship/i.test(meta.eventNote || '')) continue;
              const stats = {};
              names.forEach((n, i) => (stats[n] = Number(e.stats?.[i]) || 0));
              games.push({
                eventId: String(e.eventId),
                date: Date.parse(meta.gameDate),
                stats,
                // For listing a game with a team the player has since left.
                team: meta.team?.abbreviation || '',
                opp: `${meta.atVs || ''} ${meta.opponent?.abbreviation || ''}`.trim(),
                result: meta.gameResult ? `${meta.gameResult} ${meta.score || ''}`.trim() : '',
              });
            }
          }
          games.sort((x, y) => x.date - y.date);
          return { games, experience: a?.athlete?.displayExperience || '' };
        });
        gamelogs.set(key, p);
        p.catch(() => gamelogs.delete(key));
      }
      return gamelogs.get(key);
    },

    // The league's statistical leaders, used as the "star" list for the watchability index.
    // Returns Map(athleteId -> { weight 0..1, name }).
    async stars(league = 'nba') {
      const cfg = LEAGUES[league];
      const map = new Map();
      await Promise.all(
        cfg.starLists.map(async ([sort, limit, tiers, rerank]) => {
          const url =
            `${cfg.stats}/statistics/byathlete?region=us&lang=en&contentorigin=espn` +
            `&isqualified=true&page=1&limit=${rerank ? rerank.pool : limit}&sort=${sort}%3Adesc`;
          const data = await getJSON(url);
          let rows = data.athletes || [];
          if (rerank) {
            // Name each row's stats from the category headers, score, re-sort.
            const stat = (row) => {
              const s = {};
              for (const c of data.categories || []) {
                const vals = row.categories?.find((x) => x.name === c.name)?.values || [];
                (c.names || []).forEach((k, i) => (s[k] = Number(vals[i]) || 0));
              }
              return s;
            };
            rows = rows
              .map((row) => ({ row, v: rerank.score(stat(row)) }))
              .sort((a, b) => b.v - a.v)
              .slice(0, limit)
              .map((x) => x.row);
          }
          rows.forEach((row, i) => {
            const id = String(row.athlete.id);
            const weight = tiers.find(([cutoff]) => i < cutoff)[1];
            if (!map.has(id) || map.get(id).weight < weight) map.set(id, { weight, name: row.athlete.displayName });
          });
        })
      );
      return map;
    },
  };
})();
