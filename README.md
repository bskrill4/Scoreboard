# Scoreboard

A live multi-game scoreboard that puts the most watchable game on top. NBA, NFL, NCAAM Top 25, college football Top 25 and NHL games share one ranked board; MLB later.

## Run it

No build step and no dependencies. Either open `index.html` in a browser, or serve the folder:

```bash
ruby server.rb
```

No Ruby (e.g. on Windows)? `python server.py` does the same thing. Then visit http://localhost:5173. On Windows, double-click **start-scoreboard.cmd**: it starts the server in a minimized window (close it to stop) and opens the board, or just opens the board if the server is already running.

**The ledger** (`js/ledger.js`): the pick stores (BONES, MOUSSA, SPENCER, MOUSSA V1, NFL), the best-bet tracker, the injury
log and the stakes log (`sb.stakesLog`, `js/stakes.js`: each game's stakes as last priced before it ended, so a replay
shows a title game at its real weight) live in the browser's localStorage. Two shared copies are merged into it:

- **The shared ledger** (since Dec 6): a scheduled GitHub Action, `.github/workflows/ledger.yml`, logs each day with
  every PC off. It serves the repo, opens the board headless with `?logger` (`tools/logger/run.mjs`, Playwright's
  Chromium) and waits for `SB.loggerDone`: set once today's board has loaded, every NBA game still to tip has its injury
  report read and its three picks locked, the night's best bets have been read (inside the 18 hours before its first
  tip) and, on a day with kickoffs, the NFL picks have been read (`SB.logger.status()` lists what's pending, and
  `lastTip`, the day's last NBA or NFL start still ahead). **Since Dec 8 each run then watches** (`--watch`): the board
  stays open until 5 minutes after the day's last start (at most 5.4 hours; a GitHub job stops at 6), so picks, injury
  reports and best bets keep being re-read up to each lock on the page's own schedule (reports every 10 minutes, every
  2 in the last half hour, every minute in the last 10; best bets every 10 minutes in the last hour), and the ledger is
  pushed every 10 minutes (`tools/logger/push.mjs`, which merges into the branch's copy first, so a push never drops
  anything). Before, each run was a snapshot, and GitHub's cron fired about 4 of ~22 times on Dec 7, hours late: every
  Dec 7 pick, best bet and injury report stayed at its 7 AM read and missed Giannis sitting and Curry playing.
  **Since Dec 9 each run starts the next one** (`--chain`; the workflow's last step dispatches it with the job's own
  token), because GitHub's cron couldn't be counted on even for a start: on Dec 8 no scheduled run fired between 10:57
  and 23:36 UTC, 24 minutes before the first tip. A run with games still ahead hands over after 5.4 hours; one whose
  games have all started sleeps (browser closed) until the board's 6 AM day turn and then hands over, so the new slate
  is read first thing. That keeps one runner going around the clock, free on a public repository. The hourly cron
  (6 AM to 11 PM Central) only restarts the chain if it breaks (a failed first read doesn't hand over); while a run is
  going, a trigger waits in the queue (GitHub keeps the newest waiting run and marks older ones cancelled), so there is
  never more than one chain. Repository variable `LEDGER_CHAIN` = `off` stops it. Since Dec 9 a pick is also final
  at its scheduled start, `injAt` included (Dec 11; it had 30 minutes' grace, and Dec 10's `injAt` ran 10 minutes
  past every tip while the injury log stopped at it), and the merge ranks a later reading below it: the board keeps a
  game "pre" until it actually tips, and a board left open overnight wakes with it still "pre" and used to re-lock it.
  Each run's summary lists today's games and bets with when
  each was last read. Logger runs also settle past best bets (with their closing price), which before happened only in
  a page open before a night's tips. Each best bet keeps `first` (side, price, time of the night's first reading)
  next to the last price before the lock (`ml`, `at`), so the first price, the last price before the lock and the closing line (`close`) can be compared. The
  ledger is committed to the **`ledger`
  branch**, one entry per line. Every page, on GitHub Pages or localhost, reads that file
  (`raw.githubusercontent.com/<owner>/<repo>/ledger/ledger.json`) at load and every 20 minutes (GitHub caches it up to 5 minutes) and merges it in, so
  the locked picks no longer depend on which browser was open. Read-only from the page: only the Action writes it.
  `localStorage['sb.ledgerRepo']` = `owner/repo` points a page at another copy, `off` stops it;
  `SB.ledger.remote()` says when it was last read. The browser profile is kept between runs (Actions cache), so the
  season's game rows are cached and the models build in about a minute; a cold profile reads ~325 NBA game summaries
  first (several minutes; the run waits up to 25). Setup: none beyond pushing the workflow to the
  default branch (scheduled runs only fire from there; Actions > Ledger > Run workflow runs one by hand). To log with a
  branch's code before it's merged, set the repository variable `LEDGER_BOARD_REF` to that branch. No secrets: the
  job's own token pushes the `ledger` branch. The repo is public, so the ledger is too (picks, bets and injury
  reports, nothing personal). ESPN's API refuses headless browsers (403 to a `HeadlessChrome` user agent) but
  serves plain clients, so the runner fetches the page's ESPN requests itself, under a user agent that says it's a
  logger (`ScoreboardLogger/1.0`, not disguised as a browser), and hands them back to the page; logos and web fonts
  are skipped. If ESPN starts refusing that too, the runs log nothing (the run summary counts ESPN's failures).
- **The local server's copy**: served by `server.py` or `server.rb`, the page keeps `data/ledger.json` (out of git):
  read at load, before the stores, and written back within a minute of any change and when the page is hidden.
  Opened from a file or a static server, it does nothing.

Merging never drops an entry. When both copies have it, the fresher reading wins (`at`, or `injAt` for an NBA pick:
the last read before the lock, so a stale morning pick in one browser doesn't outlive the logger's read at tip-off),
keeping a result the older copy already settled for the same call; with nothing to compare, the copy that knows more
(settled, then closing price). Since Dec 6 injury-log and stakes-log entries carry `at` too.
**Logging from a PC** (replaces `tools/log-slate.ps1`, Dec 5): the same runner works locally, into
`data/ledger.json`: `cd tools/logger`, `npm install`, then `node run.mjs --channel msedge` (Edge, no browser download;
or `npx playwright install chromium` and leave `--channel` off). Options: `--ledger <file>`, `--minutes 25`,
`--profile <dir>` (default `data/logger-profile`), `--tz America/Chicago` (the board's day turns at 6 AM local),
`--watch` with `--hours`, `--push-every` and `--push-cmd "node push.mjs"` (pushes to the `ledger` branch; leave it
off to keep the file local), `--chain <file>` (sleep to the day turn when today is over, then write the file). A PC
that sleeps stops the watch: on Dec 8 this PC slept from 5:39 PM to 6 AM, 21 minutes before the first tip.

- `?replay` replays last night's slate from its play-by-play (handy when nothing is live).
- `?replay=20261108&speed=30&skip=120` picks the date, the speed, and how many minutes to skip ahead.
- `?duo` turns on the iPhone Duo layout by hand and remembers it on that device (`?duo=off` forgets it); `?duo=info` shows what the device reports about its screens.

**iPhone Duo.** Held half-open like a laptop, the top game fills the top screen and the next two games sit side by side on the bottom screen, with the menu under them; tap either to move it up. It turns on by itself when Safari reports the fold (the Viewport Segments or Device Posture API, both developer previews: Settings > Apps > Safari > Advanced > Feature Flags), otherwise open the board once with `?duo`. The by-hand mode applies only on a big upright screen, so the outer screen keeps the normal phone layout, and it puts the fold at the middle of the physical screen. Add it to the home screen to lose Safari's bars. Nothing changes on other screens. Code: `js/duo.js` and the "iPhone Duo" block at the end of `css/styles.css`.

## How it works

**My teams.** Settings › My teams › Set preferences opens a picker: a tab per sport, a search box and every team in it (all 365 Division I men's basketball teams, the 138 FBS football teams, every NBA, NFL and NHL team; read from ESPN's standings, since its team list blocks browser requests, and kept for a week). Starred teams, saved only in this browser:
- **Boost:** up to +8 on the watch index while their game is live, scaled by how much doubt is left (`MY_TEAM` in `js/watch.js`), so it decides a close call but a blowout gets none of it.
- **Marker:** a ♥ chip with the team, always first on the card.
- **Top spot:** in "Only at a break" (and the 10-point variant), a starred team's live game that outranks the top game takes the spot right away instead of waiting for a break.
- **Alerts:** their games still get clutch, overtime and big-night banners when the board filter hides them, with a ♥ on the banner.
- **College:** their games show even when neither team is in the Top 25 (a starred basketball team makes the board ask for all of Division I).

**Focus mode (NBA).** The **Focus mode** button on the top game's card (NBA, once the game has started) clears the screen around it: the menu, banners and other games fade away, the card glides to the middle of a black screen, and six panels slide in around it (three each side on wide screens; below it on smaller ones). The same button, now **Exit focus** (or Esc), runs it backwards. While in focus the game stays pinned (the old pin, if any, comes back after), and banners, chimes and notifications stay quiet: what happens meanwhile is noted, not announced. Every panel is built from what the board already has for the game, and none repeats the card or another panel:
- **Shot chart:** every field-goal attempt on a half court in team colors (filled = made), and each team's points per shot against what those shots are worth on average (`js/xpts.js`).
- **Game flow:** the margin over the game, each team's largest lead and best unanswered run (with when), lead changes and ties.
- **By quarter:** the line score, then team stats side by side: FG, 3PT, FT, paint points, rebounds, assists, turnovers, bench points.
- **Play by play:** the latest plays, scoring plays bright with the score, big win-probability swings tagged.
- **Defense:** the top five by BONES on defense with their steals and blocks, and each team's total.
- **Rotation:** two players a team who've been on the floor longest without a rest, and two resting (with how long), each with minutes played; after the final, most minutes.
- **What's riding on it** (since Nov 29, every focus sport with a season projection: NBA, NFL, NHL, college football; `js/stakes.js`): the game's stakes at three levels, after baseball's championship WPA (cWPA). **WPA** is the change in the chance of winning the game, **pWPA** in the chance of making the playoffs (college football: the College Football Playoff), **cWPA** in the chance of the title. For each team, the playoff and title chances now (from the game's win probability) with the change since the start, and what they'd be with a win (W) or a loss (L); then the game's three biggest plays with all three numbers for the team they helped. A play's pWPA and cWPA are its WPA times what a win is worth to that level. A November game's cWPA is usually a few hundredths of a point; that's the point when one isn't. (WPA labels left the app on Nov 21; they're back here, by name, because this panel is about them.)
- **What stands out** (since Nov 28, every focus sport, `js/standouts.js`): only what's too lopsided to be ordinary game-to-game variation, up to four lines, each with how rare it is ("about 1 in 90 games"); otherwise it says nothing stands out. Each check compares what happened with what the same situations usually give, as a z-score, and shows at z ≥ 2 (one-sided, about 1 game in 40). Basketball: shot-making against the shots' expected points (`js/xpts.js`; all shots, threes or twos, whichever is sharpest; each shot a made-or-missed draw at its expected rate), one player's shooting night (6+ shots, z ≥ 2.3), and free throws, turnovers a possession and offensive rebounds a miss against league norms. Hockey: goals against the 9.5% a shot on goal usually goes in, each way (a cold team's line names the goalie stopping it), and the share of shots on goal. Football: third downs against the league norm, and the gap in yards a play. With ten-odd checks a game something passes by chance now and then. A shot-quality check (expected points a shot, team against team) was tried and dropped: teams' shot profiles differ by style, so its rarity was overstated. `SB.standouts.all({ g, plays })` lists every check with its z-score (the game in focus: `SB.focus.game()`).
- **NFL: expected points** (since Nov 30, `SB.nflStat.live.liveEPA`): every run or pass snap's expected points added on the NFL stat's 2025 surface, counted as its backtests count them (matched to the snap on six week-12 games; field position from the play's "SEA 49", since ESPN's yards are off on punts and kicks). **Play by play** tags each snap with its EPA; **Biggest plays** (in place of Explosive plays) lists the six that moved the expected score most either way, a 3rd-and-14 conversion above a 25-yard 1st-down gain, with each offense's total; **By quarter** ends with each side's quarterback: dropbacks, EPA a dropback today against his season, and his Rating (Rankings › NFL QBs). College football keeps Explosive plays.
  **Fourth downs** (since Dec 2, TESTS.md N10, `SB.nflStat.live.fourth`): every 4th down's three choices priced in the offense's expected points (go: conversion chance by distance; field goal: make chance by kick length; punt: where punts from there leave the other side; fit on both seasons' fourth downs), tagged in Play by play as "right call", "close call" or "should go for it (−0.8)" with the three values on hover; Turnovers & misses ends with each side's points given away on fourth downs. The last 5 minutes of a one-score 4th quarter (and overtime) are tagged but not judged: the clock matters more there.

**Scores on a phone** (since Dec 29, `slimHTML` in `js/ui.js`). In a window 680px wide or less, the top game, the next two games and starred teams' games are cards; every other game is a short row (teams, score, time, watch index). Tap a row to open its card, which has **Put on top** and **Close**; tapping a full card still pins it. Before the start, the top game leaves out its empty win probability chart and field; once it starts, it shows the score, chart and biggest plays (football: the last play too), with the rest behind a **More** button (`moreBtn`), except in Focus mode. A 39-game day went from 14 screens to 6. The iPhone Duo's folded layout and wider windows are unchanged.

**Banners.** Alerts appear in a strip between the menu and the top game, up to three side by side (newest first; one at a time on phones and on the iPhone Duo, where it sits above the menu), each with a sound. A banner says what's happening in a sentence ("Canadiens up 1 on Devils with 9:44 left", "Giannis Antetokounmpo is 1 assist from a triple-double"), then a line of detail (who's carrying each side, a run, the down and distance, the player's line and the score), the live score and clock, and a **Go to game** button that moves that game to the top spot. It goes away once it has been on screen for 15 seconds in total, counted only while the page is in front, the Scores view is open and the banner is scrolled into view (a bar along its bottom drains as it counts), or when closed with ×, used, or its game takes the top spot. Once gone it never returns, even after a reload; banners still waiting come back after a reload with their time so far (localStorage `sb.banners`, today only; replays keep them in memory). Two kinds, each with its own switch in Settings › Sound:
- **Clutch time** (`js/clutch.js`, two soft taps): a game that isn't in the top spot reaches the last 5 minutes within one score (NHL: last 10 within a goal), then again at overtime or a shootout.
- **Big nights** (`js/bignight.js`, three rising notes): a player in a game that isn't in the top spot reaches something rare. Basketball: 40/50/60/70 points (college 30/40/50), 20+ rebounds, 15+ assists, 7+ blocks or steals (college: 18 rebounds, 12 assists), a 20-20, a triple-double or quadruple-double, and the chase (two categories in double figures, the third within 2). NHL: a hat trick, 4 or 5 points, a goalie with a shutout in the last 10 minutes. Football: 400+ passing yards, 5+ TD passes, 150+ rushing or receiving yards, 3+ touchdowns, 3+ sacks (college: 400/200/200, 4 touchdowns). Each higher tier alerts again (40, then 50); two at once for one player give one banner, the bigger one.

Both skip the top game and games whose score is hidden, stay quiet on first load and on a day change, follow the stream delay, and become browser notifications while the board is in the background with Top game alerts on.

**Last night (morning recap).** A card above the Scores board that sums up last night in three columns, under a line for the games with a lot riding on them:
- **Big stakes** (since Dec 29): last night's and today's games worth 25+ points of playoff odds between the two teams, or 10+ of title odds in the postseason (`BIG` in `js/stakes.js`), up to three each. A finished game says where it left the team with the most on it, and where the other result would have. Half the days have none, and then the line isn't there. The odds are from the stakes log, as last priced before the game ended.
- **Picks:** MOUSSA's and SPENCER's records (BONES's left Dec 23) and the games they split, then at most four picks. The two best calls are upsets that hit first, then the surest picks that came in. The two worst beats are the surest picks that missed.
- **Top players:** the night's top five by sport-adjusted BONES, the same ranking as Rankings › Players for that day.
- **Best game:** the game with the highest watch index at its final, the number its card shows at the end of the night (same star list as the board), with its win probability chart.

It builds itself from last night's scoreboards and play-by-play the first time it shows. A complete recap is kept in the browser, so a reload only refetches the best game's play-by-play for its chart. The × closes it until the next morning's recap, and that's remembered across reloads. It shows from 6am to noon, local time, and goes away on its own at noon (`WINDOW` in `js/recap.js`). It shows only on today's board, not in replay or on the Duo split layout.

| File | Job |
| --- | --- |
| `js/api.js` | Fetches scores, play-by-play, win probability, logos and headshots from ESPN's public feed (CORS-open, no key; every request times out after 15s). Also `SB.league`: each league's label, whether it's football, and its engine, in one place. |
| `js/engine.js` | Shared tape helpers (`SB.tape`: clock parsing, binary search, wall-clock times that ignore a row stamped minutes late, and spread out a bulk-stamped run, 8+ rows sharing one time
while the game clock moves 2+ minutes, between the time before it and its own by game time: Nov 19 HOU–KU had every play
from 5:04 left in the 1st half stamped 12:16:54 AM, 86 minutes late, and froze then jumped with a delay or in replay) used by every engine. NBA: turns play-by-play into game state at any moment T: score, clock, on-court fives, PTS/REB/AST, and on-court WPA. If the feed's running score drifts (a phantom basket on a non-scoring row) and the scoring plays add up to the box score (players' points; ESPN's header can carry the phantom too), every row's score is rebuilt from the scoring plays, and on those rows ESPN's win probability is shifted by what the phantom points are worth (in log-odds: ESPN's number, minus our model at ESPN's score, plus our model at the real score), so ESPN's read of possession and strength stays and no row flips between sources. The model counts only the current overtime period as time left. ESPN's feed also prices a tie in the last 5 seconds of the 4th or an overtime, and the next overtime until someone scores, as a decided game (100% for one side at 132-132 going to 2OT); there, a reading more than 30 points from 50% is replaced by the model (`TIE_OFF`, `TIE_LATE`), except while free throws are pending. |
| `js/engine-nfl.js` | Football (`SB.nfl`, `SB.ncaaf`): same contract, plus the current drive (field diagram: hover a play's row to read it, with its down, swing and credited players, in place of Last play; time, yards, WPA) and player stats read from play text. College's feed differs: jersey numbers and formations in the text, short scoring rows ("T. Name pass to …, for a TD", "Name 4 Yd pass from Name"), sacks counted as rushing, untimed overtime (OT plays spread out in order, end-of-period rows moved last), and an unreliable running score, so each row's score follows the summary's clean `scoringPlays` list instead. On 72 ranked games (Oct 17–Nov 7) every final matched and 97% of player passing/rushing/receiving yards were within 2 of the box score. |
| `js/engine-nhl.js` | NHL: same contract. ESPN has no hockey win probability, so it models one (goal rates from team records and home ice, power plays, the extra attacker late, 3-on-3 overtime then a shootout, or playoff sudden death). Also team shots, power plays, hits, faceoffs and the goalie in net. |
| `js/prospects.js` | NCAAM: the 2027 NBA draft big board (hand-kept top 60). Board players count as stars, weighted by rank, and get a "#N prospect" tag; in an NCAAM game the prospect chip takes the place of the ★ chip. Refresh it every few weeks. |
| `js/banners.js` | The banner strip between the menu and the top game: layout, the 15-seconds-on-screen clock, Go to game, and the day's shown and gone banners (localStorage `sb.banners`). |
| `js/focus.js` | Focus mode: the enter and exit animation, the pin while focused, and the panels around the top game. |
| `js/standouts.js` | Focus mode's What stands out panel: the statistically unusual only (see Focus mode). |
| `js/projections.js` | Shared pieces for the Standings projections: a seeded random generator, Poisson draws, goal ratings (attack and defense, shrunk toward average), best-of series and knockout brackets computed exactly, and the stakes bookkeeping (each of today's games played both ways in every run). |
| `js/standings-nhl.js` / `js/standings-cfb.js` / `js/standings-epl.js` | Standings for the NHL, college football's playoff picture and the Premier League's projection columns (see Standings). |
| `js/standings-nfl.js` | Standings › NFL: the table, ratings and projection, the bracket (today's or projected seeds), and the week's games with each team's pWPA (see Standings). The week turns over on Tuesday (from 6 AM, the sports day after Monday night) once every game of it is final, though ESPN keeps the old week into midweek (`turnOver`, since Dec 1). |
| `js/standings-ucl.js` | Standings › Champions League: the league-phase projection and the knockout bracket with its draw (see Standings). |
| `js/stakes.js` | The stakes: what a game is worth to each team's playoff and title chances (WPA, pWPA, cWPA), for Focus mode, the cards' chips and a soccer top match. |
| `js/projtest.js` | Backtests for the Premier League and NHL projections (`SB.projTest.run`; set up, not run yet: TESTS.md). |
| `js/clutch.js` | Clutch time and overtime banners for games that aren't in the top spot, written out as a sentence (Settings › Sound › Clutch time alerts). |
| `js/bignight.js` | Big-night banners: a player reaching a rare line in a game that isn't in the top spot (thresholds per sport at the top of the file; Settings › Sound › Big-night alerts). |
| `js/recap.js` | The morning recap card on Scores (see Last night above): last night's best and worst picks, top five players and best game, closed until the next morning by its ×. |
| `js/myteams.js` | My teams: the starred teams (localStorage `sb.myTeams`), the Settings summary and the Set preferences picker. The boost is in `js/watch.js`, the break-mode jump and college slate in `js/main.js`. |
| `js/filter.js` | The filter box on Scores (`/` to focus, Esc to clear). A term keeps games by sport ("NBA", "hockey", "college basketball"), team (name, city or abbreviation) or player (anyone on either roster; word starts work: "wemb"). Commas mean or: "Duke, Kansas". "upset" keeps the NBA games where BONES picks against the favorite (the Bone Zone's upset picks), before, during and after the game; the favorite is saved with each pick at tip-off because ESPN drops the line at the final, and it's never shown. The top spot goes to the best game the filter keeps, and clearing it brings back the full board's top game; changing the filter never chimes. |
| `js/watch.js` | The watchability index (0–99) and its reasons. Weights live at the top of the file. |
| `js/ui.js` | Cards, hero layout, win-probability chart, in-place patching and slide animations. |
| `js/season.js` | Rankings › NBA season (`#season`): season standings, Impact chart and Movers from our own replay of every regular-season game (`makeSeason(cfg)`). |
| `js/nflstat.js` | The NFL predictive stat: season loader, expected points, team ratings and the QB layer, backtests (N01–N06), live picks (Standings › NFL, under the bracket), each team's QB for the season projection (`teamQB`). |
| `js/nflqb.js` | Rankings › NFL (`#nfl-season`): quarterbacks ranked by the NFL stat, and since Dec 3 receivers by target share (N12), with a position switcher. |
| `js/gameday.js` | Standings' game cards for the NBA and NHL (today's games) and the Premier League (the next 7 days, or a note when there are none), four across with the date on each day's first match, like the NFL's Week list: each team's chance going in and what a win, loss (or draw) would make it, from the sport's projection stakes; after a game, the change it made (pWPA) when the page saw it before it ended. Premier League clubs show whichever race their result moves more, a Champions League place or relegation (relegation became a stakes level in `js/standings-epl.js`, since Dec 1). |
| `js/main.js` | Polling (play-by-play every 8s for the top 4 games and a pinned one, 30s for the rest; the full college football board once a minute), stream delay, ordering/pinning, replay mode. |

**WPA** (internal only since Nov 21; no longer shown) — each play changes the home team's win probability. Football passes are split 65/35 between quarterback and receiver, caught or not (`QB_SHARE` in `js/engine-nfl.js`); sacks and interceptions are the quarterback's. On defense, a sack or pick is the defender's, and on any **stop** (a play that cost the offense) the defenders the play names share half of it on top of the offense's debit (`DEF_SHARE`): the tacklers on a run or catch, the defender on an incompletion (NFL "(D.Turner)", college "broken up by"), the forcer and recoverer of a fumble; tackles, pass breakups and forced fumbles are counted too. Defenders can only gain (except by penalty), so they average above zero and are best compared within a position. A defensive penalty on a sack or pick moves the defense's share to the penalized player. A one-row phantom score (the feed's score jumps for one row and the next row puts it back) keeps the previous score and win probability, so the swing back isn't pinned on the next play. The player drawer lists a traded player's games with his old team too (from his ESPN game log, marked with that team). In the NBA that change is credited to the
five players on the floor for the team it helped and debited from the five it hurt. The NFL feed has no
substitutions, so a play's swing goes to the players named on it (passer and receiver split a catch).

**Impact (beta, the default), shown in the app as BONES**, the **B**ounded **O**dds **N**et **E**ffect **S**core, named for our patron saint Bones Hyland (the code and these notes still call it Impact; "bounded" is the game floor) — the Player value switch in settings flips back to classic WPA. Impact is meant to rank players across
games, leagues and sports. Each play's swing goes only to the players responsible for it (shooter 80% /
assister 20%; a miss to the shooter, shared with a blocker; turnovers shared with the stealer; fouls and
rebounds to whoever made them; NFL as before; plus, in basketball (beta), **on-court defense**: on every field-goal
attempt the five defenders on the floor share half of what the shot was worth against the league's average shot, × the
win-probability value of a point at that margin and time (`ON_COURT_D` in `js/engine.js`). NBA: by the shot's
**expected points** (below), whether or not it went in, so the defense is credited for the shots it allows and the
shooter for making them; college, which has no table yet: points scored − 1.08. Priced in points because ESPN's win
probability moves ~+5% on a make but only ~−2.4% on a miss and its rebound. Crediting makes and misses mostly measured
opponents' shooting luck: Nov 16 had MIN +21.5 as a team on Portland's cold night, but by shot quality MIN allowed
slightly above-average shots, −3.8), then is divided by √leverage, where leverage =
4·wp·(1−wp)·√(game length ÷ time left) (1 = tied at tip-off; hockey, since Dec 22, uses its own model's answer: what a
goal is worth then against one at 0-0 at the start, I12). Clutch plays still count more, but a
blowout or a heavy underdog's game isn't starved. Two feed corrections (Impact only; WPA is untouched):
a **free-throw trip** (foul through last free throw) counts as one unit, split between the fouler (charged)
and the shooter (credited) for its expected value, plus the shooter's makes above or below it, since the
NBA feed prices FTs in at the foul and college prices them on the make; and a **one-row spike** that the
next non-scoring row undoes is netted out: in the NBA only at the same game clock (a miss and its offensive
rebound), in college within 20s. Until Nov 21 the NBA used 20s too, which also cancelled real events of the next
possession against each other (a turnover, then the other team's miss 19s later; a basket, then the opponent
drawing a foul): 16% of all swing was netted on Nov 20, about half of it across possessions. Same-clock backtest
(235 games): log-loss −0.637 → −0.624 (90% range of the change +.003 to +.023), on/off r .348 → .357; 2s and 5s
scored about the same. Knobs: `IMPACT`, `SPIKE_SEC`, each league's `spikeSec`, `ftPct` in `js/engine.js`
(`SB.impact.tune.spikeSec` overrides it for tests).
The √leverage divide is for **player totals** only. **Single plays** (Rankings › Plays, the chart bubbles)
rank by their corrected swing: checked on 37 games (Nov 8–10), early swings in competitive games are honest
(NBA: no reversal afterwards; neither feed is "lumpy"), the feeds already value an early basket below a late
one, and plays after a game is decided barely move, so no extra time-in-game factor is applied. Dividing a
single play by √leverage had pushed 18 first-half plays into the top 50 (6 without it). Rankings › Plays has
a When filter (1st half / 2nd half & OT) for comparing early plays with each other.
**Player drawer** (`js/player.js`): click any player for their **Season** (default) or **Last 7 days**, game by
game. Season shows each game as a dot, a 5-game rolling average and the season average, with "Heating up" /
"Cooling off" when the last 5 are 2+ off the season average; missed games leave gaps. Every finished game is
replayed through the same engine as the board and its per-player BONES and MOUSSA kept in localStorage (rows still carry an unused WPA slot)
(`sb.final.v1.<event>`, ~1.3 KB a game), so each game is downloaded once and every player in it is free after.
Bump `CACHE_VERSION` in `js/player.js` whenever the BONES or MOUSSA math changes.
Under the header, NBA players get a **standing** card: their season total under whichever of BONES or MOUSSA is on
(and per game), and their rank among every NBA player with a game this season, on their current team, and at their
position (guards, forwards, centers, from each team's roster, kept a day in `sb.nbaPos`; a G-F counts as a guard).
The totals are the NBA season page's (`SB.season.standings()` / `totals(v)`, loaded on first ask if that page was
never opened). The game table shows **BONES and MOUSSA** side by side (basketball; BONES only elsewhere), the switched-on
one in bold, and sorts by Day, BONES or MOUSSA (click a header; again to flip) to find a player's best games.
The drawer has the same BONES | MOUSSA switch as settings. **Compare**: click another player while a drawer is open
and a second opens to its left; up to **three** side by side (the newest leftmost; with three open, the next click
replaces the newest, its content fading over). Where there's room the page **makes way**: the drawers take the right
side (body `--push`) and the board, menu and banners lay out in what's left (the width breakpoints are container
queries on `body`, `container: page`, not media queries; the top card's vw-style sizes read `--pw`, 1% of the page,
set by `js/player.js`). Each drawer is 440px, or narrower down to 330px so the board keeps 440px (three on a 14"
MacBook Air: 343px each, with a compact drawer layout under 330px of content); without that room they cover the page as
before (sharing the width, or under 900px each new one on top of the last). Opening and closing run as one view
transition (`SB.ui.reflow`): the cards resize into the new space while the drawers slide, drawn live above them
(`view-transition-class: drawer`), a new drawer slides out from under the ones already open and a closing one slides
away beneath its neighbour (older drawers sit on top). Banners coming and going move the board the same way. Focus mode
closes open drawers before it starts. Closing one slides the rest together; Esc closes the newest.
**Team drawer** (`js/team.js`, NBA, since Nov 23): click a team on Standings, a team's logo or name on the top game's
card, or the team badge in a player's drawer. It opens in the same stack as the player drawers (up to three in all, so a
team can sit next to two of its players). It shows the record against the switch's **xW** (how many wins ahead or behind,
"lucky" or "unlucky"), with xW, Diff, xNet and Shot luck each ranked in the NBA; who's **Out** (return date and BONES or
MOUSSA per 36); the **roster** (every player whose latest game was for this team: GP, minutes a game, season BONES and
MOUSSA as the player drawer counts them, sortable; a row opens that player's drawer beside it); and **games** (last 10 or
the season: result, the game's gap under the switch's metric, this team's total minus the opponent's, with a dotted
underline where the result and the metric disagree, and who led the team; a row opens the game on the board). Nothing
new is fetched: it reads what Standings loads (`SB.standings.ensure()` / `team(id)`, loaded on first ask) and the
season's player rows (`SB.bones.seasonGames`).
**Every team and player on screen** (`js/drawers.js`, since Nov 25): a team's logo or name anywhere (board tiles, the top
card, the court and ice headers, Plays, Plan, the soccer tables) and any soccer player (pitch, timeline, top players,
Rankings) opens a drawer in the same stack. NBA teams open the team drawer above, and basketball, football and hockey
players the player drawer. Every other team (NFL, NHL, college, soccer) gets a lighter drawer from ESPN's team schedule
and roster: record and standing, the last five and the next game, the last 10 or season's results (a row opens the game
on the board) and the roster (a row opens the player; soccer adds appearances, goals and assists). A soccer player's
drawer has their season from ESPN and every match on the board they played in, with BONES and xBONES. These drawers keep
what they fetch in memory for the page load only: nothing new goes into localStorage. They ride in the stack as its team
kind (`js/team.js` hands them to `SB.drawers`), so `js/player.js` is unchanged. Banners aren't clickable: their saved
copy of each game would need the team ids.
**Rankings** has two tabs: **Players** (`#players`) ranks everyone on the board by BONES or MOUSSA (whichever is on), with their
counting stats and a Player of the Day, filtered by sport if you like, and either **sport-adjusted** (the default) or by
the raw number. Impact isn't zero-sum and each sport has its own baseline and spread: basketball credits a make without
debiting a defender, hockey debits misses and goalies (Nov 15, total Impact per game: NBA +146, college basketball +87,
NFL +73, NHL −11; spread per player 9.0 in the NBA, 3.6 in the NHL), so the raw list's top 50 was NBA 14, college
basketball 32, NFL 3, NHL 0. Sport-adjusted is how many of its sport's standard deviations a player is above that
sport's average player that day, times the spread of all players together, so it still reads in Impact. The spread
used is halfway (the geometric mean) between the sport's own and everyone's: with hockey's own narrow spread (5.0 against
the NBA's 13.8, Nov 17) one-goal nights outranked 40-point games, and the top 30 was NHL 19, college basketball 8, NBA 3
(halfway: 12, 9, 9). The average
and spread come from each sport's regulars only, the more involved half of its players that day (basketball: minutes on
the floor; football and hockey: plays credited), so idle defenders and fourth-liners don't shrink the spread (`ADJ_MIN`
in `js/ui.js`: a sport with fewer than 20 regulars that day uses the all-sports spread). That moved little on Nov 16
(Will Cuylle's two goals still ranked first, +32.5 → +30.0): within hockey a +20 night is genuinely rare. Same day, adjusted: NFL 19, NHL 13,
NBA 11, college basketball 5, college football 2. **Since Nov 20 it ranks by rarity per game** instead: a player's place
among his sport's regulars that day, as how many players a game of that sport would be expected to have doing better
((1 − percentile) × regulars per game), read back onto the BONES scale of all sports' regulars together. Each sport then
gets top spots in proportion to its games, not its players: spread scaling and plain percentiles both followed headcount,
and hockey dresses ~19 regulars a game to basketball's ~11 (Nov 19, 12 NHL / 4 NBA / 5 NCAAM / 1 NFL games: top 50 NHL 33
by spread, 35 by percentile; by rarity per game NHL 28, NCAAM 11, NBA 9, NFL 2). The bottom tail mirrors it (since
Nov 21): how many players a game would be expected to have doing worse. With the top rule alone a sport with more
regulars per game than the pool ran out of room at the bottom (Nov 20: five NCAAF players from −4.7 to −0.4 BONES all
showed −8.3); the top of the list is unchanged. **Plays** (`#plays`) ranks the day's biggest single plays, with who
was credited, the score at that moment, and each play's swing under BONES or MOUSSA: with MOUSSA on, basketball plays are ranked by MOUSSA's own score-only swing (engine `impPlaysN`), football and hockey by BONES's (a click opens the game).

**NBA season** (Rankings › NBA season, `#season`, `js/season.js`): every finished regular-season game is replayed
through the same engine and kept in the drawer's cache (now with each player's minutes and box line, ~2 KB a game:
174 games is ~360 KB), so the first visit downloads the season once and later visits are instant. The chart shows
Impact game by game (optionally a 5-game average) or cumulative, for the top 1 / 5 / 20 / 80% of players by season
Impact or everyone (`TIERS`); the season's six best keep fixed colors and end labels in every view, everyone else
is a thin gray line that gets fainter the more are drawn, and hovering picks out the nearest line. **Defensive BONES**
(beta, a season total before the game floor; saved per game as row `[5]`, `CACHE_VERSION` 20): on-court defense on the
expected value of every shot allowed, plus the player's blocks, steals, defensive rebounds and the fouls he committed on
defense (`defensiveCredit` in `js/engine.js`). Rebalanced Nov 17 (`CACHE_VERSION` 21), when it was mostly defensive
rebounds minus fouls (Lu Dort and Dillon Brooks about −25, nearly all fouls): a **foul** is charged only for what its
free throws are worth above an average possession (`FOUL_BASELINE` × `possPts`, NBA 1.14 points: a two-shot foul about a
quarter of the old charge; a one-shot trip such as an and-one in full; since Nov 19 a defensive foul that gave no free
throws isn't charged at all, since ESPN's lagging win probability could pin the previous possession's swing on it,
Dillon Brooks −12.5 for one with 1:01 left), and a **defensive rebound** keeps 40% for the
rebounder while the other four defenders on the floor split the rest (`REB_SHARE`). This changes BONES itself, not just
the column. After: Wembanyama +40.7, Adebayo +37.1, Giannis +36.6, Vassell +34.1, Franz Wagner +34.0, Thybulle +30.6
(steals 21.1); the bottom is about −9 to −3 (Dort −6.0, still fouls −27 against steals +13). Backtest after: 64.6% with
the home prior, log-loss −0.638; second half −0.601, better than point differential's −0.616 there. The table sorts on
any column and pages 25 at a time: GP, minutes and counting stats (per game or totals), then (since Dec 13) **two metrics side
by side**: the chosen one first, the other next to it, for the season total, **per 36** (total ÷ minutes × 36) and the
defensive part (D). MOUSSA and SPENCER sit beside each other; with BONES on, MOUSSA is second. The switch is at the top of
the page (the same one as settings); it re-ranks the table, chart and movers at once, by the metric just chosen. With a search (name or team) and a minutes filter (default 100+).
**NFL** (Rankings › NFL, `#nfl-season`, `js/nflqb.js`; since Nov 30): players ranked by the NFL predictive stat
(`js/nflstat.js`), not BONES, one position at a time (Quarterbacks | Receivers; more as the stat grows a layer for them).
Every passer this season: **Rating** (what the NFL picks use: EPA a dropback, 2025 at half weight, pulled toward a
backup's level by 200 dropbacks, as points a game over a backup), starts, dropbacks, EPA a dropback and in total,
success rate, turnovers, his last four starts and his 2025 EPA a dropback; sortable, filtered to starters (3+), 50+
dropbacks or everyone. Like the NBA page, a **chart** of each game's points over a backup (his EPA less a backup's
level on the same dropbacks; relief appearances included), game by game (optionally a 3-game average) or cumulative, by
week, for the top 10 / 25 / 50% of the table's QBs by Rating or all of them (the table's top six rows colored, hover
for the game), and **Movers**: the biggest risers and fallers in Rating over the last 1 or 3 weeks (a start in the
window, and 2+ games before it or 100+ dropbacks last season; the 2025 half weight counts as where a QB started). It
shares the season's play-by-play with the NFL picks (memory only). The old BONES page for every NFL position is gone;
BONES stays on the board and in the player drawer.
**Receivers** (since Dec 3, TESTS.md N11–N12): every pass catcher, Pos from the team rosters, read from the play text
(the target of every pass, yards on the ones caught). **Rating**: projected EPA a game from his targets with an average
passer, mostly his target share (pulled toward 8% by 100 team targets) plus a little of his EPA a target beside his own
teammates (pulled to zero by 200 targets): fit on 2024 to predict the rest of a season, graded on 2025–26. Columns:
share, last four games' share, games, targets, catches, yards, EPA, EPA a target, vs Team; the same chart (EPA on his
targets a game) and Movers. It doesn't feed the picks: teams missing their top targets have done what the margin and
quarterback expect (N11).

**Soccer** (`js/soccer.js`; Premier League and Champions League): from ESPN's scoreboard feed and, for the top card,
the match summary's commentary; it stays outside the basketball BONES and MOUSSA (its own BONES and xBONES since Nov 25,
on the top card and Rankings; banners and alerts since Nov 25; both below). Since Nov 23 there's no Soccer tab: its
matches are on the **Scores board** with every other sport (`SB.soccer.boardModels`, ids prefixed `s`), ranked by
soccer's own watch index (closeness and the minute, then team quality, bonuses for late drama, comebacks, red cards and
goal fests; live, a one-goal lead counts half as much as level since Dec 24; a finished match since Nov 25 by how long it stayed close, late minutes counting more, plus a late
equalizer or winner, scaled to sit with the other sports' finals: TESTS.md I04) and drawn with soccer's card (`boardTileHTML`, `boardHeroHTML`: the top spot opens the goals and red cards).
**EPL** and **UCL** are sport toggles in settings like the others; the board filter matches team and competition names
and "soccer"; the Plan counts a match as about 115 minutes. Not in replays (no play-by-play to replay). The Premier
League table is on **Standings** (the NBA / Premier League switch; soccer's sortable table with its zones).
Since Nov 24 the soccer **top card** is laid out like every other sport's (`soccerHeroHTML` in `js/ui.js`, from the
same top row, big score and bar, then three columns; home on the left): the bar is possession (with shots and shots on
target under it) once the match is on, the odds (home / draw / away) before; the line under the clock is the latest
key event; the columns are a lean **timeline** (`eventsHTML`: goals with the scorer and assist, own goals, bookings
and red cards in match order with an HT divider, from the summary's key events, or the scoreboard's list until that
loads), **the pitch** (about 330px tall, so the card stays the usual height) and **top players** (goal 3, assist 2, shot on target 0.5, save 0.5, own goal and red card −2, until
there's a real soccer rating; `scoreOf`) with the substitutions under them. **The pitch** (`pitchHTML`): both XIs as dots in their formations (home left
attacking right, away mirrored; the away kit's other color when the two clash), shirt numbers only, badges for
goals, assists, cards and the minute a substitute came on. Hovering (or focusing) a dot shows a card: headshot, full
name, team, position, stats and the same game score as Top players. ESPN has headshots for only some players (about a
third of one Premier League match), so a missing one falls back to the shirt number and isn't asked for again (each
miss still logs one 404 in the console). Hovering a name in the timeline or a Top players row opens that player's card
on the pitch (`data-pid`, one delegated listener); a player who was subbed off shows faded, dashed, in the spot he
left, with the minute he went off. From the match summary
(fetched for the top card, refreshed every minute while live): `formation`, each starter's `formationPlace` and
position code, `subbedInFor` and the substitution minute. No tracking data, so a dot sits at its formation spot.
Lines come from sorting outfielders by how deep their role is (ESPN codes a 4-2-3-1's holding pair "LM"/"RM", so the
code alone can't say the line) and cutting by the formation's line sizes; each line runs left to right by the code's
side. A substitute takes his man's spot. Before lineups are out (about an hour before kickoff) it says so. **Pre-match
index:** how even a match is now comes from the betting odds (home / draw / away, the margin taken out) when the
scoreboard has them, and team quality from each club's domestic league (points a game pulled toward 1.4 by 4 games,
times a league weight, `LEAGUE_W`; 17 tables, loaded once a day), not the handful of games in a European competition
(Napoli at Man City was 25 on Napoli's 1-0-3). The board's view transitions skip themselves after 2.5s (`guard` in
`js/ui.js`): one that couldn't capture a background tab never finished, and the board froze behind it.

**Soccer win probability** (`js/soccerwp.js`, since Nov 25; TESTS.md S01–S03): home / draw / away at every moment of
a match, like the other sports' win probability. Before kickoff each side's expected goals come from the betting odds
(the three results and the total-goals line, the margin taken out) fit as two Poisson scoring rates; with no odds,
from the clubs' league strengths. In the match, the goals still to come are Poisson over the time left (second halves
score 13% above the average, first halves 13% below; about 2.5 and 5.5 added minutes), a side down a man scores 0.8×
and its opponent 1.3×, and a trailing side's rate is up 10% and a leading side's down 10%. It reads only the score,
the clock and red cards, which the scoreboard has for every match, so **every live tile** gets a bar with the three
chances. Backtest on 620 finished matches (six leagues, Aug 10 – Nov 24, read at kickoff, 15', 30', HT, 60', 70',
80', 85', 90'): log-loss −0.644, against −0.6465 for the score and the clock alone; calibrated to within about 2
points in every band (draws 22.4% predicted, 21.8% happened). **Expected goals** (`xgOf`): every shot in the
commentary has a spot (`fieldPositionX/Y`), so each gets an xG from its distance and angle, header or foot, a cross,
a through ball, a fast break, a corner or set piece, or a direct free kick (logistic fit on 17,751 shots; penalties
0.75). xG is shown, not used: 24 ways of letting the chances so far move the scoring rates all made the win chances
worse (S02). On the **top card**: the bar is the live chances (the odds before kickoff) with possession, shots and xG
under it; the left column is the **win probability chart** (home's band from the bottom, the draw, away's from the
top; goals and red cards marked with how many points they swung) over a **pressure strip** (each side's xG every
five minutes) and the timeline, where each goal and red card shows its swing; the pitch column switches between the
**Lineups** and a **shot map** (each shot at its spot, sized by xG, goals filled, on target ringed; remembered in
`sb.soccer`); Top players adds each player's xG. A goal the scoreboard counts before it lists it counts at the
current minute. Extra time is modelled when a match goes there (a draw after it is a coin flip on penalties); a
two-legged tie's aggregate isn't. **Banners and alerts** (`SB.soccer.alerts`, under the Clutch time and Big nights
switches): level or one goal in it from 80' ("Level late", "Late drama"), an equalizer or go-ahead goal from 75'
("Late equalizer", "Late goal", which replaces the late-drama banner, with the swing), extra time, penalties and
hat-tricks; never for the top game, quiet on first load and a day change. The watch index is unchanged.

**Soccer BONES and xBONES** (`SB.soccerWP.credit` in `js/soccerwp.js`, since Nov 25; TESTS.md S04): soccer's own
BONES, on the same idea as the other sports': each action's swing in the soccer win chances (a side's chance to win
plus half its chance of a draw), credited only to the players responsible and divided by the square root of its
leverage (how much a goal could move the chances right then, against a goal at 0-0 at kickoff between even sides;
0.05–8, as `js/engine.js` caps it). **BONES** is what happened: a goal's swing goes 75% to the scorer and 25% to the
assist (all of it unassisted); a miss costs nothing, since the score-only chances don't move on one. **xBONES** is
the chances: every shot is worth its xG times the swing a goal would have made right then, shooter 75%, the pass that
set it up 25% ("Assisted by" in the commentary, on chances as well as goals). In both: keepers answer only for shots
on target, against how often a shot on target like it goes in (`onTarget`: 0.06 xG on target scores 26%), so a save
earns that chance × the swing, a goal costs the rest, and an average keeper nets about zero (+2.5 a match over 629
matches); a penalty is worth 0.75 of a goal's swing to the player who won it and costs the player who conceded it the
same, then BONES gives the taker the other 0.25 if he scores and takes 0.75 if he misses (a save earns the keeper
that); a red card (or second yellow) costs the player its swing; an own goal costs the whole swing. Tackles and
interceptions aren't in ESPN's feed. Over 629 matches a match hands out about +40 BONES (median); the best single
games are around +50–70 (Sinayoko's 2 goals and 2 assists in a 4-3, +64; nine-save shutouts, +65–69). The **switch**
(BONES / xBONES, remembered in `sb.soccer`) is in the top card's Top players heading and on Rankings; the top card
shows the top five on it (and the lowest when it's below zero), and the pitch's hover cards show the same number.
**Rankings** lists soccer players with everyone else (`SB.soccer.playersOf`: `imp` is the soccer metric that's on,
whichever of BONES and MOUSSA is on for the other sports), under a Soccer sport chip; their rows say the competition
and the metric, show the shirt number under a headshot (ESPN has one for about a third), and don't open the player
drawer (it has no soccer). While Rankings is open, every live or finished match's summary loads (once a minute while
live, hourly once final), not just the top game's.

**Standings** (`#standings`, `js/standings.js`, since Nov 22; more sports below): ESPN's standings by **division,
conference or league** (records, seeds with tiebreakers, last ten, streak; a line under the 6 seed and a dashed one under
the 10th) and its injury report, refetched every 10 minutes (since Nov 28 every 2 in the last half hour before
tip-off and every minute in the last 10, so a late change reaches the locked picks; each pick stores when its report
was read, `injAt`, shown in its tooltip), plus the team numbers behind the picks: **Diff** (point
differential a game), **MOUSSA/g** or **BONES/g** (since Nov 26, the toggle's metric: the team's metric a game minus
its opponents', the metric's own differential; TESTS.md T31; every column sorts: click a header, again to flip, # for
the table's own order), **xW MOUSSA / xW BONES** (each game's metric gap between the teams, through one logistic fit of
results on that gap, summed into expected wins; BONES swing-only, since its game floor goes to the winner), **xPts /
xPts allowed** (expected points of the shots taken or allowed, `js/xpts.js`, plus free throws made), **xNet**, **Shot
luck** (points a game from making, and opponents missing, more than expected; T17 says mostly luck so far) and **Top
injury out** (the best player listed Out by the toggle's metric per 36, 100+ minutes). Below: **the bracket if the
playoffs started tonight**: ESPN's seeds, the play-in (7 v 8, 9 v 10, then the 7-8 loser v the 9-10 winner) and
every series projected by the toggle's pick model (higher seed home in 1, 2, 5, 7; players listed Out left out),
favorites advancing. Each game's team shooting is cached as `_teams` (`SB.bones.teamShots`; `CACHE_VERSION` 32: it is
deliberately not keyed by team id, because every row reader takes a key with an entry at `[3]` for a player, and team 3
is New Orleans).
**Proj** (since Nov 25): the projected record. Every regular-season game left (ESPN's monthly scoreboards) gets the
toggle's pick model's home win chance (`SB.bones.predict`, the bracket's model); a player listed Out sits until his
return date (two weeks without one); the NBA Cup's knockout games, listed against "TBD" until the groups finish, are
played at the team's average chance. The season is played out 1,000 times from this morning's records (games finished
before today; today's slate is simulated), with random draws seeded by the date, and a team's Proj is its average
(hover: the 10th-90th percentile wins, and the odds of finishing top 6 and top 10 in the conference, ties broken at
random). It runs in memory once per page load and day; nothing is saved. The bracket switches between **Current
records** (ESPN's seeds) and **Projected records** (seeded by projected wins in each conference, projected records
shown); the switch isn't remembered across reloads.

**More sports on Standings** (since Nov 28; memory only, nothing saved). The sport switch is **NBA | NFL | NHL | College
football | Premier League | Champions League** (NFL and Champions League since Nov 29).
- **NFL** (since Nov 29, `js/standings-nfl.js`): ESPN's standings by **Division**, **Conference** (by ESPN's playoff
  seed, the line after 7) or **League**: W, L, T, Pct, PF, PA, Diff, division and conference records, streak, every
  column sorting. **Rating**: points better than an average team on a neutral field, least squares on this season's
  margins (capped at 24, a 3-game pull toward average, home edge fit alongside; `SB.proj.marginRatings`), the win
  chance logistic in the rating gap with its spread fit out of sample (71% of winners from week 4 on, Nov 29).
  Since Nov 30 (N06) the rating carries the NFL stat's quarterback layer, once the picks load: the margin rating
  plus the team's usual starter (most starts; on IR, PUP or suspended, the named one) against its earlier starters,
  and in each team's next game the starter the picks name from the depth chart and injury report (**QB ±N** beside
  the rating: that game's starter isn't the usual one, worth N points; the tooltip has both). Win chances then use
  the picks' scale (7.75).
  **Proj**, **Playoffs**, **Div**, **Bye** (the 1 seed) and **SB**: the games left played out 1,000 times (a margin
  normal around the rating gap; a game being played keeps its score), the field from each run (4 division winners
  seeded 1-4, 3 wild cards; ties by record, head-to-head, division record within a division, conference record, coin
  flip: simpler than the NFL's), then the playoffs computed exactly with the reseeding (1 v the lowest seed left).
  **The bracket**: today's seeds (ESPN's, with the real tiebreakers) or the projected ones (each division's likeliest
  winner seeded by projected wins, then the three likeliest playoff teams left), each game's chance from the ratings,
  the favorite moving on. **Week N**: every game this week, each team with its chance of making the playoffs going
  into the week (the season run again from the records and ratings before the week, every game this week played both
  ways in every run); before kickoff what a win or a loss would change it by, after the game the change it got (its
  **pWPA for the week**: a team at 60% that would be at 70% with a win shows +10% after winning), during it the live
  chance mixing the two. Hover for the before and after and the Super Bowl chance. Each card ends with the NFL
  stat's pick: before kickoff its chance now, after it the pick locked at kickoff with ✓ or ✗.
  **In the playoffs** (since Jan 2, `simulatePost`): the field is ESPN's seeds, finished games show their scores in the
  bracket, and every way the rest can go is worked out exactly (no simulated seasons). The week cards become the round's,
  with each team's chance of winning the Super Bowl in place of its playoff chance, which also gives the stakes on the
  cards, in Focus mode and in the recap their title numbers; **If QB sits** shows the change in Super Bowl chance.
  **If QB sits** (since Nov 30): each team's season run again with a backup-level passer (no history: the league
  − 0.2 a dropback, the QB layer's backup) for its usual starter in every game left and the playoffs, the same
  random numbers, as the change in its playoff chance (hover for both, and the Super Bowl). One team at a time while
  the page is idle, filling in a few seconds after the table.
- **NHL** (`js/standings-nhl.js`): ESPN's standings by **Division**, **Wild card** (each division's top 3, then the
  conference's wild-card race with the line after 2) or **League**: GP, W, L, OTL, PTS, P%, RW, GF, GA, Diff, L10,
  streak; every column sorts. **Proj** (projected points, hover for the 10th-90th percentile), **Playoffs** and **Div**
  (chances of making the playoffs and of winning the division): the rest of the season (ESPN's monthly scoreboards
  through April) played out 1,000 times with independent Poisson goals, each team's attack and defense its goals for
  and against a game pulled toward the league average by 40 games (hockey scoring is mostly luck over a few weeks: a
  team's goal differential a game spreads about 0.35 between teams against 2.3 of game-to-game noise, which weigh the
  same at about 40 games; at 10, a hot start projected Carolina to 128 points), home ice 1.04 as in the live model,
  3-on-3 overtime then a shootout coin flip, the loser keeping a point. A game being played keeps its score and plays
  out the time left. Ties go to games played, then regulation wins, then a coin flip. **Cup** (since Nov 29): each
  run's playoffs (the better division winner against the second wild card, the other against the first, 2 v 3 in
  each division, then the division finals, conference finals and the final; the better record at home in games 1,
  2, 5 and 7), every series' chance computed exactly from the same goal model, overtime sudden death.
- **College football** (`js/standings-cfb.js`): the playoff picture. **The playoff field**: 12 teams, the five
  best-ranked conference champions plus the best-ranked teams left, seeded straight by the committee's ranking (top 4
  get byes; 5-12 play on the higher seed's campus): the format from 2025 on, assumed unchanged for 2026. The champions
  are each conference's **Current leader** (ESPN's conference order) or its **Projected champion** (most likely in the
  simulation); each game's chance is from the ratings and the favorite moves on, with the first four teams out listed.
  **The Top 25** (the committee's, the AP poll before its first): record, conference record, rating, title-game and
  champion chances and this week's game (result, live score, or the chance to win it). **Conference races**: every
  conference's contenders. Ratings: points better than an average FBS team on a neutral field, least squares on every
  FBS game's margin (capped at 28, a 2-game pull toward average, home edge fit alongside, FCS opponents as one team).
  The win chance is logistic in the rating gap, its spread fit out of sample (from week 5 on, each week's games
  predicted from the weeks before: 65% of winners on Nov 28). The conference games left and the title games are
  played out 1,000 times; title-game slots ESPN has filled are kept, an open one goes to the best conference record
  in that run (divisions: each division's best), a two-way tie to head-to-head, anything else to a coin flip.
  **Title games** (since Nov 29): the conference title games as cards; click a team to make it the champion (again
  to undo, or Clear picks) and the bracket, the races and the Top 25's odds re-run with it. Each side shows its chance
  before kickoff and its chance of the playoff with a win and with a loss. The rankings stay as they are today, so
  only the automatic bids move. The five best-ranked champions get the automatic bids; a champion outside the Top 25
  is placed by our rating, our guess at the committee's order (noted on the card and under the bracket). The Top 25 gains **Playoff** and **Title**: in each run the field is rebuilt from
  that run's champions (today's rankings) and the bracket's chances are computed exactly.
- **Premier League** (`js/standings-epl.js`, columns added to soccer's table): **Proj** (projected points), **Title**,
  **Top 4** (as many Champions League places as the table's zones mark) and **Down** (the bottom 3): the fixtures
  left played out 1,000 times with independent Poisson goals, each club's attack and defense pulled toward the league
  average by 8 matches (goals a match spread about 0.4 between clubs against 1.2 of noise), 1.1x goals at home and
  1/1.1 away; a match being played keeps its score and plays out the minutes left; ties on points to goal difference,
  then goals scored.
- **Champions League** (since Nov 29, `js/standings-ucl.js`, columns added to soccer's table): **Proj**, **Top 8**
  (straight to the round of 16), **Top 24** (on to the knockouts) and **Win**: the league-phase matches left played
  out 1,000 times with the Premier League's model on league-phase goals alone (8 matches a club, clubs from different
  leagues: the roughest of the projections), then the knockouts, each run with its own draw and every tie's chance
  computed exactly. **The knockouts**: a bracket from today's table or the projected one, as UEFA draws it: 9/10 meet
  23/24 in the playoff, 11/12 meet 21/22 and so on, the winners meet the top 8 (the 15/16-17/18 winners face 1 and 2,
  down to the 9/10-23/24 winners facing 7 and 8); the draw only decides which of each pair goes where and which half
  of the bracket it lands in, and after that the bracket is fixed (1/2 meets 7/8 in the quarterfinals, 3/4 meets 5/6).
  Two legs, the better place at home second, extra time then penalties; the final one match. **Redo the draw** draws
  it again.

**Stakes** (since Nov 29, `js/stakes.js`): what a game is worth to each team's season. Every projection above plays
each of today's games both ways (and drawn, in soccer) in every run, with everything else in that run left as it was
(the playoffs too: they're computed exactly per run, so no bracket luck creeps in), which gives each team's chance of
the playoffs and the title if it wins, loses or draws. Shown in Focus mode (**What's riding on it**), as a chip on
today's cards when a result moves a team's title odds 3+ points or its playoff odds 15+ ("Title odds ±4"; hover for
whose), and under a soccer top match (**At stake**: each club's place and title chances now, with each result on
hover). The NFL's comes from the week's start (so a game's stakes are what it does to the team's chance going into
the week, as in Standings › NFL's Week list); the NBA's comes from its projection (now with the play-in, the playoffs and the title in each run: **Proj**'s
hover gives the playoff and title chances); there's no college basketball projection yet.

**Projection backtests** (since Nov 29, `js/projtest.js`, not run yet; see TESTS.md): a finished season cut at a
date, the table rebuilt from the results before it and the projection run on the rest, graded on points (mean
absolute error) and each yes/no (Brier score, log-loss, calibration) against a naive guess. Variants plug in (a
shrink, a home edge, or other ratings: `SB.projTest.fromStat` builds them from shots).

**Which MOUSSA is which** (since Dec 13, TESTS.md T50). The names changed hands; the code's version numbers, row slots
and stored keys didn't, so every record stays with the formula that earned it. `SB.impact.NAMES` is the only place a name is set.

| Version | Name | Picks | Rows | On the pages |
|---|---|---|---|---|
| 1 | BONES | `sb.bonesPicks` | [0] [5] | yes |
| 2 | MOUSSA V1 (was MOUSSA, Nov 21 to Dec 13) | `sb.moussaPicks` | [6] [7] | no: still built and still locking its picks, as the baseline |
| 3 | **SPENCER** (was MOUSSA V2, Nov 26 to Dec 13) | `sb.moussa2Picks` | [8] [9] [10] | yes |
| 4 | **MOUSSA** (built as MOUSSA V3) | `sb.moussa3Picks` | [11] [12] | yes |

`SB.impact.SHOWN` lists the ones on the pages, in order; `VERSIONS`, all four. A browser that had MOUSSA on (2) gets
the new one. Notes below from before Dec 13 say MOUSSA for version 2, and V2 for SPENCER. The recap shows a night before Dec 13 with the
MOUSSA of the time, and old best bets stay in the Models ledger under MOUSSA V1.

**MOUSSA** (since Nov 21; until then "BONES v2"): **M**argin-**O**nly **U**ncertainty **S**wings, **S**plit by **A**ction,
named for our second patron saint, Moussa Diabaté. It's no longer framed as a version of BONES but as its own metric beside
it. Settings › Player value is a **BONES | MOUSSA** toggle (BONES by default, `sb.bonesV`, `SB.impact.name()`), with the
same chips on Rankings and in the player drawer. **WPA is gone from the app** (Nov 21): no columns, captions or labels; the card's biggest plays, chart bubbles and Rankings › Plays use MOUSSA's own swings when it's on (basketball), and the NFL drive and play cards show the team's win-probability change in %. The header badge reads MOUSSA
and links to the **FAQ** (`#faq`, `js/faq.js`: what each is for, how it's built, the rules they're held to), which settings
also links. Every label (cards, picks, leaders, Rankings, the drawer, season standings, the Bone Zone's skull) names
whichever is on; single-play swings always say BONES. **Picks for both**: `SB.bones.models()` builds both models at once
(`SB.impact.withVersion`), and the pick tracker locks a pick from each before every NBA tip-off into its own store
(`sb.bonesPicks`, `sb.moussaPicks`; `SB.bones.picksOf(v)`); a final settles both. The morning recap shows both records,
the games where they split and who was right. **The Bone Zone** has its own check buttons (since Nov 26 **MOUSSA check /
SPENCER check** only: BONES left the zone, which now compares MOUSSA and SPENCER; with BONES on in settings it opens on
MOUSSA). **Since Dec 23 BONES makes no shown NBA picks**: cards, the recap, the "upset" filter, the Models page, projected
records and the bracket use `SB.impact.pickV()`, SPENCER when it's switched on and MOUSSA otherwise. BONES stays a player rating, and
its picks, like MOUSSA V1's, are still locked and settled unseen)
(starting from the toggle; each check is counted once and kept until a setting changes the numbers): the skull grades the
chosen metric (rows read under it with `SB.impact.withVersion`; its team-vs-margin check uses MOUSSA's own rows, which
have no floor). Asking about upcoming games lists **both** metrics' calls for every game, the checked one brighter, and
marks a **Split** (blue) wherever they pick different winners; the skull names the splits ("whichever is right there is
the one that's learning something"). **Best bets** (since Nov 23, NBA): above the list, each metric's one bet for the
night: among the first day with games left to tip, the moneyline side with the highest expected return per $100 from
the metric's own win chance (chance × profit if it wins − (1 − chance) × 100), against the first sportsbook in the game
summary's pick center. The card shows the price, the metric's chance and the chance the price implies; a game holding a
best bet is tagged in the list; the skull reads out the checked metric's. With no positive return anywhere it says so.
Since Dec 27 each NBA card has an **injury line** per team: the players with 15+ usual minutes (`INJ_MIN`) who are out,
those who are unsure (day-to-day or questionable), and the bet's win chance if a team's unsure players all sit, marked
"no edge left" when that's at or under the price's chance. Display only: the bets are chosen as before.
Since Dec 28 a third NBA bet is tracked beside the capped and uncapped ones: the biggest edge at odds **under +300**
(`ODDS_CAP`, TESTS.md T28), key `night|metric|o`. The card names it when it differs, with its own record from Dec 28, and
the Models ledger has a column for it. The capped bet is still the best bet.
Since Nov 25 the best bet skips edges over $50 per $100 (`EDGE_CAP`, TESTS.md T27–T28): graded at DraftKings' closing
price, the biggest edges lost money for both metrics, and the cap did better on nights predicted only from earlier
ones (within noise). The card names the bigger edge it left out, and (until BONES left the zone on Nov 26) BONES's card noted it hadn't beaten the
closing line this season. Each night's capped and uncapped bets per metric are tracked in this browser
(`sb.bestBets`): saved each time the skull's forecast is read, and since Nov 28 also by the board while it's open
(`SB.boneZone.bets.refresh`: since Dec 5 from 18 hours before the night's first tip, hourly, then every 30 minutes
in the last 6 hours and every 10 in the last hour; until then only the last 6 hours, so a morning visit logged the
picks but not the bets), so they follow the lines. A night's bets all **lock together at its first tip-off** (the card says when);
a night first read after that isn't recorded. Settled at the final, with the record under each card; settling also
saves the side's **closing moneyline** (`close`), and the Models page's ledger shows **closing line value** (the
closing price's implied chance minus ours, in points: positive means we beat the close).
**NFL best bet** (since Nov 30): under the skull's NBA picks, the same card for the NFL stat (margin + quarterback,
`js/nflstat.js`): the highest expected return on the moneyline among the next day of kickoffs, capped at $50 (the
uncapped one named when it differs), locked at that day's first kickoff, tracked as `day|nfl|c` / `u` with
`lg: 'nfl'` (settled from the NFL scoreboard, closing price from the game summary) and on the Models ledger as
"NFL stat". It's read whenever the NFL picks refresh (game days, js/nflstat.js) and when the forecast opens. The
Bone Zone's fine print and its "The numbers" tables were removed on Nov 30: the Models page grades the models.
This is the one place the app shows odds. Max expected return leans toward long shots wherever a metric is
under-confident in favorites (BONES's first one was Utah at +554), so it doubles as a calibration check. Below, "v1"
is BONES and "v2" is MOUSSA.

**BONES v2** (beta, basketball; settings › **BONES v2**, off by default, `sb.bonesV`): the same play credits, but on a
**score-only win probability** instead of ESPN's. ESPN's opens every game with team strength priced in (San Antonio
opened at 80% on average, Nov 20), so v1 measures wins over that expectation: the Spurs, +11.3 a game, earned +8 BONES a
game against Memphis's +20 (opening at 52%); team BONES tracked point differential at r .76; and the BONES picks were timid
in mismatches (67% where the line said 87% and favorites won 94%). v2 uses the engine's model from the score, the clock and
**who has the ball** (worth half an average possession each way, `possPts` / 2: a 2-point make nets +0.86 in the NBA, a
miss and the other team's rebound −1.14), 50% at tip for everyone; no game floor. Without the ball the line never moved on
a miss, a stop or a turnover (60.1% of winners), and a full possession each way drifted every possession against the
offense (both teams near −50 a game). The view keeps both: `impRaw`/`defBones` (v1) and `impN`/`defBonesN` (v2); saved
rows add `[6]` v2 and `[7]` its defensive part (`CACHE_VERSION` 26), and `SB.impact.rowImpact`/`rowDefense` read whichever
is on, so the board, Rankings, the season pages, the drawer, the model and the Bone Zone all follow the switch. The chart
draws the score-only line dashed under ESPN's (blue while v2 is on, with an ESPN / Score only key); the header shows a
**BONES v2** badge and every BONES label reads "BONES v2" (single-play swings stay v1's and say "BONES v1"). Football and
hockey are unchanged for now. Backtest, Nov 20 (148 games): v2 74.3% of winners, log-loss −0.581 (second half 74.3%,
−0.539); v1 67.6%, −0.640; point differential 65.8%, −0.620; against the closing line, overall −0.581 vs the line's −0.571,
close games (under 4.5) −0.620 vs −0.659, expected blowouts (10+) 78% confidence vs 87% (v1 67%); team v2 vs point
differential r .92 (San Antonio 6th → 1st). LAC at SA, Nov 19: v1 SA 53%, v2 SA 72% (line SA −15.5).
Two v2 fixes after the first edge cases (Nov 20, `CACHE_VERSION` 28): (1) the model also carries **a possession's own
spread** (`POSS_SD` 1.3 points: it scores 0, 2 or 3, not its average). Without it the model turned certain as the clock ran
out, since time's spread goes to zero while the ball's +0.57 doesn't: the Clippers were 99.4% up 2 with Miami's ball and a
second left, so Klay Thompson's game-winner (Nov 4) was a 94-point swing and +163 BONES (now 85% → 37%, +17.6; his game
+189 → +43), and a tie with 1.8 seconds left was 87% for the team with the ball, so Aaron Wiggins's turnover (Nov 13) cost
−38 (now −12; his game −28.5 → −2.2). (2) v2 keeps **its own running score** from the scoring plays (when they add up to the
final), since the feed's running score can lag a row: Trae Young's three moved it 41 → 42 and Ronald Holland II's miss on
the next row carried it to 44, so v2 charged the miss with the rest of the basket (Holland −25.2 on 2 points). After both:
backtest 77.0% of winners (log-loss −0.588; second half 77.0%, −0.558); the season's best v2 nights are the 50-point games
(Cunningham 52 +92, Wembanyama 52/24 +86, Doncic 52 +82) and the worst about −14.
(3) A **loose ball after a miss** is worth half a possession × (2·OREB − 1) to the shooting team (`oreb`: NBA 0.27,
college 0.30; about −0.31 in the NBA), not nothing: counted as 0, a miss cost only −0.57 (really about −0.88), a
defensive rebound earned 0.57 (about 0.26) and an offensive rebound 0.57 (about 0.88) (`CACHE_VERSION` 29). NY at TOR,
Nov 17: v1 had Brunson first (46.4) and Towns at 28.6, because ESPN's probability hardly moves on a miss (Brunson's 12
misses cost him +0.4 in v1; the value lands on the defensive rebound) or an offensive rebound (Towns's 6 were worth 0.6).
v2: Towns 51.0 (7 of 9, offensive rebounds +18.3, assists +9.1) and Brunson 27.7 (makes +42.4, misses −32.4). Backtest after:
74.3% of winners, log-loss −0.567 (best yet; second half 73.0%, −0.555).
**SPENCER** (**S**wings **P**er **E**vent, **N**o **C**redit for **E**njoying the **R**ide; named for our third patron saint, Cam Spencer;
MOUSSA V2 until Dec 13) pays only for the plays themselves, where MOUSSA also pays for being on the floor. (Since Nov 26, `SB.impact` version 3, TESTS.md T33): a third metric beside BONES and MOUSSA, built
from an outside review of the metrics. The first MOUSSA's score-only swing and leverage weight with different credit rules
(`SB.impact.V3`, each switchable for tests): the passer's share of a make grows with how easy the shot was
(5%–50%); a miss 21s+ into a possession is split with the other four; a turnover the defense forced without a
steal (since Nov 27, T34: offensive fouls and charges, split 50/50 with the five defenders; shot-clock and 8/5-second
violations, filed with no player, credit the five defenders their half) counts for the defense; shot defense at full value plus a quarter of rim results. Zero-sum
rebounding (the five on the other side charged what a rebound gains) was part of it until Nov 28, when T35 found V2
better without it on both seasons; it stays a switch (`V3.on.reb`, split by position: `V3.rebBlame`,
`V3.rebTable`, how often each position gets each kind of miss) for later tests. Ratings are per weighted possession on the floor (row [10]), not per minute (only the rating's
denominator: since Nov 27 every grouping, such as 250+ minutes or the top-injury cutoff, uses real minutes), and the backtest fits a
back-to-back term (`predict(..., ctx)`; it fits to about zero). A possession that ends twice on the same clock (an
offensive foul's two rows, an and-one's make and free throw) is marked `possDup` on the tape; `V3.possOnce` ('fouls'
or 'all') counts it once: 'all' since Dec 3 (TESTS.md T38: better last season, worse this one within noise).
`V3.toKind` picks which offensive fouls credit the defense: 'fouls' (every one, T34), 'charges' (the tape marks
`play.charge` on a charge's two rows) or 'none'. 'charges' since Dec 4 (T39: this season better beyond noise, last
season worse; the user's call, as push-offs are called differently this season; cache version 37). Rows carry [8] [9] [10] since cache version 33.
It has its own picks store (`sb.moussa2Picks`), Bone Zone check and best bet, a column in the drawers, and the
first xW column on Standings while it's on. `SB.bones.pastSeason(2025)` reads last season's games into memory
(nothing saved) for backtests. Last season it beat MOUSSA V1 beyond noise; this season it's ahead within noise. The **Models** page reads last
season on request (a button; in memory only) and grades the three on it, with 90% ranges between them.
Its best-bet ledger lists the latest capped and uncapped bets for both MOUSSAs (an uncapped bet shown when it differs
from the capped one).
**MOUSSA today** (since Dec 13, version 4, built as MOUSSA V3, TESTS.md T49 and T50) is V2's credit, play by play, with three changes; V2 itself is
untouched. (1) Everyone on the floor gets 20% of every swing while he's out there, plus for his side's gains and minus for
its losses (`SB.impact.M3.floor`), so spacing, team defense and drawing help count a little; it sums to zero between
the teams. (2) A steal counts three times its V2 credit (`M3.steal`). (3) Ratings start from last season: for his first
500 minutes' worth of weight a player is at half of last season's rating (`M3.carry`), or at 0 without one, where the others start at
70% of the league average. Last season's ratings are a frozen table, `js/moussa3-prior.js` (multiples of the league
average); **each October, add the new season's** with `SB.bones.carryTable(await SB.bones.pastSeason(year))`. Rows carry
[11] [12] since cache version 38. Last season it beat V2 and MOUSSA V1 beyond noise; this season it's level with both.
Its picks (`sb.moussa3Picks`) are in the shared ledger. The drawers, Standings, Models, the recap, the Bone Zone and best
bets all show it beside V2.
**Where it comes from** (since Nov 26, `js/breakdown.js`): a section in a basketball player's drawer that splits his
MOUSSA or SPENCER (its own switch, starting on the one in settings) over the drawer's games into the kinds of play
that earned it: made twos and threes, free-throw trips, missed shots, assists, turnovers, offensive and defensive
rebounds, steals, blocks, shot defense on the floor, fouls, and V2's team shares (opponents' rebounds, turnovers
forced, teammates' late misses). Each kind shows its total, how many plays, and a tick for the average player in the
same games scaled to his minutes, with how far he's ahead or behind it; the two biggest gaps each way are summed up in
a line. Every credit is tagged in `js/engine.js` (`creditKind`, `kindAdd`, `pl.kinds[2|3]`), so the kinds add up to
his total exactly. They aren't in the saved rows: a button replays the games' play-by-play in memory (shared between
drawers; nothing saved, no cache version change).
**Test settings** (`SB.impact.tune`, defaults 1 = unchanged): `missCost` (since Nov 24, TESTS.md T24), the share of a
missed field goal's v2 charge its shooter takes, the rest dropped; BONES's lighter charge (about 0.55) tested worse
beyond noise, so it stays at 1. `missRecovery` (null = off; T26), how often a miss comes back by its shot type, which sets
the loose ball's value in place of the flat `OREB`; no version beat the flat 27%. `orebShare` and `missShare`, the share of an offensive
rebound's and of a missed shot's v2 credit the player keeps, the rest going to his teammates on the floor (the theory:
v2 over-credits efficient rebounding bigs and over-charges creators whose misses are the cost of running an offense).
Grid-tested Nov 20 (148 games): every sharing setting made the game backtest's log-loss worse (misses at 75% −0.574, 50%
−0.582; offensive rebounds at 60% −0.568, 40% −0.569; default −0.567) and moved the lineup test (r .068 → at most .072)
within its noise (±.012). Not adopted. Note the game backtest can barely see credit moved between teammates on the
floor (team totals hardly change), so it can't settle within-team allocation either way; the shared setting would have
reordered the names (Sabonis #21 → #64, Brunson #41 → #8, Gilgeous-Alexander #23 → #5) without the data to back it.
Then an on/off test that can see the split (Nov 20, 226 games, out of sample: each game's lineup stints predicted
from ratings built on earlier games only, then each regular's predicted on-court minus off-court margin per 48 against
the actual, 215 players): the default scores r .352 (v1 .356); sharing improves it, best at offensive rebounds 40% and
misses 50% (r .443, gain +.09, 90% range +.02 to +.16), mostly from the misses. The game backtest says the opposite
just as clearly (log-loss −0.567 → −0.586, 90% range of the change −.036 to −.002). The two tests disagree, so the
defaults stay until we know why.
Nov 21, why they disagree (235 games). The price isn't it: by miss type an offensive rebound is worth (1 − the
offense's recovery rate) × the rest of the possession = 0.72 (blocked shots) to 0.91 (above-the-break threes) against
v2's flat 0.83, and repricing moves rebounders' totals by −4% to +3%. A placebo (`tune.keepFn`: the share kept on any
play) says the on/off test mostly rewards sharing as such: moving the same amount of credit from every play, flat,
gains nearly as much (r .354 → .426, against .433 for rebounds and misses) and costs the game backtest nothing
(−0.5657 → −0.5668), as does moving it from random plays (.417, −0.5665). Offensive rebounds alone (40% kept): on/off
.382 (+.004 to +.054 over the default), game backtest unchanged, and no better than a placebo of the same size. So
neither test can tell offensive-rebound credit apart from sharing in general; the backtest's objection is to sharing
misses. Not adopted.
A flat team share as a feature (every play but defensive rebounds: 10% to 50% to the other four on the floor) isn't
backed either. On/off rises steadily with the share (r .354 → .386, .418, .447, .473, .494), which is the test
rewarding plus-minus as such: it would keep climbing toward pure plus-minus. The neutral tests don't move: lineup r
.0645 → .066 at every share, game log-loss −0.5657 → −0.5666 at 20% and −0.5706 at 50% (all within noise). Lesson:
the on/off test can't judge a change that moves credit between teammates on the floor, since any such move makes
BONES more like plus-minus; use it only for changes that leave that alone.
Why the game backtest objects (hypothesis 1, confirmed): it's the games with someone missing. Rebounds and misses
shared (40%/50%), change in log-loss by game: 31 games with no rotation player out +0.008 (noise), 126 games with
someone out −0.022 (90% range −.042 to −.002). With the absence adjustment switched off (`outWeight: 0`) the gap
disappears (−0.001), and the adjustment that helps the default (−0.574 → −0.566) hurts the shared version (−0.575 →
−0.582). Misses alone behave the same way; offensive rebounds alone are noise both ways. A game where a player sits is
a with/without test of his rating, and the unshared ratings predict those games better, so the evidence there is for
keeping a missed shot's cost on the shooter.
Garbage time (hypothesis 3, rejected): 14% of all v2 credit, and 14% of offensive-rebound credit, comes from plays that
start with the score-only win probability past 90% either way; rebounders aren't above that (Diabaté 6%, Clingan 9%,
Kessler 23%, Gilgeous-Alexander 18%, Jokić 23%). Counting those plays at half, a quarter or nothing
(`tune.decidedW`, `tune.decidedAt`) makes the game backtest worse (−0.5657 → −0.571, −0.575, −0.580) and the lineup
test worse (.0645 → .0632, .0621, .0607); at 95% it's flat.
Spacing (hypothesis 5, no effect found): spacers = 5.5+ three-point attempts per 36 (the median). Share of misses the
offense gets back, by spacers on the floor: 1: 31.7%, 2: 32.6%, 3: 32.7%, 4: 33.2%, 5: 33.0%; points after a player's
offensive rebound 1.24, 1.31, 1.22, 1.20, 1.26. The specialists (Diabaté, Kessler, Sabonis, Clingan) play nearly
all their minutes with 3-4 spacers, so their own rates can't be split by it. Net of all five hypotheses (Nov 21, 15
games a team): v2's offensive-rebound credit stands; revisit with a bigger sample.
Defense beyond shot quality (Nov 22, after MEM at MIN: MOUSSA had MIN 16%, MIN won 104-95; 241 games, 42,552 shots):
on-court defense credits the expected points of the shots allowed, not whether they fell. Minnesota holds opponents
furthest below expected of any team, −0.086 points a shot (about 7 a game), while the quality of shots it allows ranks
19th, so MOUSSA rates its defense as middling. Is that a skill? Split-half repeatability is weak: team defense r .08
(odd/even games) and .17 (first/second half); a defender's on-court figure net of his team's .01 and .12 (shooters' own
shot-making, a known skill, .08 and .19 at this sample). Gobert on the floor −0.098 a shot, but Minnesota without him is
nearly as good (−0.026 relative, #52 of 172). Charging or crediting the five defenders part of each shot's result
beyond its expected points (`tune.defMake`, 0 = off) brings team totals closer to point differential (MOUSSA r .843 →
.865, .879, .887 at 25%, 50%, 100%: partly by construction) but predicts games worse: log-loss −0.578 → −0.586, −0.595,
−0.613 (90% range of the change at 25%: −.014 to −.002), lineup test flat (.0651 → .0653, .0649, .0629). BONES the same
direction. Not adopted: so far, opponents' shot-making against a team is mostly luck, as the design assumed.
A team factor (hypothesis 2, Nov 22, 163 graded games): each team's running margin above or below what its MOUSSA edge
predicted, shrunk by K games, added to the pick model at weight w. The residual doesn't repeat: first half vs second
half r −0.31 (it reverses), odd vs even games −0.07 (BONES −0.14, +0.11). Minnesota +6.1 a game, Memphis −0.7. Every
setting made MOUSSA worse (log-loss −0.578 → −0.580 at w .02 K8, −0.596 at w .1 K8, −0.619 at w .1 K3; second half the
same). BONES gained a little at small weights (−0.629 → −0.624 at w .05 K8, within noise), fitting BONES's known blind
spot for team strength. Not adopted: MOUSSA's ratings already carry what persists about a team.
Depth (hypotheses 3-5, Nov 22; backtest options `shrinkTo`, `actualMinutes`, test-only). (3) Who a player with few minutes
is pulled toward: in the second half of the season, players with under 100 prior minutes produced 8.8 MOUSSA per 36 and
100-200 minutes 10.2, against a league average of 11.4, so the average is too generous. Shrinking toward 70% of it:
MOUSSA log-loss −0.5776 → −0.5764, second half −0.5917 → −0.5881, lineup r .0651 → .0660; 50%: −0.5762; BONES the same
direction (−0.6286 → −0.6261). Every move is the right way, but all inside noise (90% range at 70%: −.003 to +.006).
(4) The minutes guess isn't the problem: with the minutes really played, −0.5776 → −0.5792. (5) Confidence by absences:
with no team missing more than one rotation player MOUSSA is underconfident (68% average confidence, 78% right, 106
games); with a team missing 3+ it's overconfident (78%, 64%, 11 games). But scales fit on the first half of the season
made the second half no better (−0.5917 → −0.5937 to −0.6102), so the pattern isn't steady enough to act on yet.
**Adopted (Nov 22): test 3**, for both metrics: `SHRINK_TO = 0.7` in `js/bones.js` (a player with few minutes, or none,
starts at 70% of the league average). Every test so far, with its basis, procedure, result and re-run queue, is
logged in **[TESTS.md](TESTS.md)**. T22 (Nov 22, `tune.offMake`, test-only): taking shooting luck away from shooters
predicts worse at every share, so offense keeps its makes in full and defense stays on shot quality. T23 (Nov 22,
`tune.shooterSkill`, `tune.skillDefense`, test-only): a shooter-aware expected value keeps skill with the shooter,
but removing the rest still predicts worse; re-run mid-season.

**Game floor** (on everywhere by default; settings › **Game floor** off = swing only): Impact pays for swings, so a
game that stayed one-sided hands out little credit and the winner's dominance never shows (GSW–SA, Nov 13: 37 in total
against a median NBA game of 165; Wembanyama's 12-12-6 with 2 blocks was +4.8). When a finished game's pool (the
positive Impact it handed out) is below its sport's floor, 75% of a median game (`FLOOR` in `js/engine.js`: NBA 123,
NFL 59, college basketball 49, college football 45, NHL 35, measured Nov 9–14), the winning team gets the shortfall,
split half by each winner's share of its positive Impact and half by playing time (basketball minutes on the floor;
football and hockey have no shift data, so that half is split evenly among the winners who played: counting credited
plays handed it to goalies and quarterbacks), with no one taking more than a quarter of it (`FLOOR_CAP`).
Split by positive Impact alone, a cupcake's tiny pool made noise huge (Nov 15: USC 122–46 UAPB had a pool of 2, and one
player went +1.4 → +36.4, #4 on the day; Derrick White in a 37-point BOS win, +6 → +31). Games above the floor are
untouched, so a thriller still pays more than a blowout. Every view keeps `impRaw` and `impFloor`; saved games store both, so the switch applies instantly to the
board, Rankings, the drawer and the season pages. Through Nov 14 it topped up 50 of 188 NBA games; Wembanyama went from
#12 to #4 in Impact/36, the top three stayed (Wembanyama in that game: +4.8 → +19.1).

**Movers** (between the chart and the table, like DARKO's widget): the six biggest risers and fallers in Impact per 36
over the last 7 or 30 days. A player's rating is their season Impact/36 to date; the change is the rating now minus
the rating when the window opened, with a sparkline of the rating game by game. It takes 2+ games in the window and
60+ minutes before it (`MOVERS`). 30 days has nobody until the season is 30 days old.
A localStorage note: a full season (1,230 games) would be ~2.5 MB of the ~5 MB a site gets.

**Top game chime and alerts** (settings): a soft chime (`js/chime.js`) and, optionally, a browser notification
(`js/alerts.js`) when a different game takes the top spot on its own. The notification shows the matchup, score and
clock, the watch index and its top two reasons, and only fires while the board is in another tab or app (at most one
every 15 seconds; turning it on asks Chrome for permission). With alerts on, a background tab keeps polling every 30
seconds (Chrome may stretch that to about a minute) instead of pausing. When every live game is in a break, a live
game still holds the top over finals and upcoming games.

**Plan** (`#plan`, `js/plan.js`) — the night's games back to back, chosen to get the most
**index × hours** out of the evening (weighted interval scheduling): watch a game start to finish, and when it
ends the next pick is starting. Lengths are typical scheduled-start-to-final-play times measured on Nov 8–11
(`LENGTH_MIN`: NBA 2h31, NHL 2h44, college 2h07, NFL ~3h15 estimated); the next game may start up to
`GRACE_MIN` (10 min) before the last is expected to end. Upcoming games use the pregame index, a live game counts
from now to its expected end, and finals drop out, so the plan re-solves as the night goes. Each pick lists what
else is on in its slot; long breaks suggest a game in progress to catch the end of; a timeline shows every game
with the picks lit, colored by sport (NBA orange, NHL blue, college violet, NFL green). **Check** a game (on its
plan row or timeline bar) to lock it in: anything that clashes with it drops out and the rest is re-picked around
it; two checked games may overlap. Checks are remembered per day (`sb.planLocks`), and **Undo** steps back one
change. The summary shows what the checks cost against the best unchecked plan. Click any game to pin it on the board.

**Stream delay** — every play carries a real-world timestamp, so the board shows the game exactly as
it stood `delay` seconds ago. "Hold" freezes the board until you move the slider back.

**Watchability** — `0.42·tension + 0.12·swings + alive·(0.16·matchup + 0.15·stars + 0.15·big nights)`.
**Swings** (`SB.tape.swingRange`): how far win probability has travelled lately, over about the last 5 game minutes (football 7). Since Dec 2 (TESTS.md I07) a play counts in full for 60% of that window and fades to nothing at 140%, so a big swing leaves the measure gradually instead of dropping out of it at once.
**Alive** (`DEAD` in `js/watch.js`) is 1 until a live game is all but over, then fades on crunch time's doubt curve to
0.4 (the trailing side at 1% or less), so a decided game stops scoring for who's playing in it (Nov 15: PIT–CIN, 18–38 in
the 4th at 99.9%, held the top for 40 minutes at 46 over a one-goal 3rd period; decided NFL games averaged 36, more than
the average live NBA game; after: 16).
Matchup uses win % shrunk toward .500, with a record's third number (NHL overtime losses, NFL ties) as
half a win; hockey then takes .05 off (`recordBias`), since overtime losses put its average team at ~.550. Stars come from ESPN's leaders (`starLists` in `js/api.js`): NBA by points + rebounds + assists
per game (top 10 = 1, next 15 = 0.6, next 25 = 0.3), NHL by points (10 / 10 / 10 at the same weights).
Hockey overtime is sudden death, so it scores full swings even when nobody has scored for minutes.
**Before kickoff (NFL)** (since Dec 2, TESTS.md I08, `PRE_PICK`): tension comes from the NFL stat's pick, how near
50% it is (on the records gap's 0.4 scale), not from similar records: it tracked how long games stayed in doubt at r
.42 / .35 against .25 / .25. A **Toss-up** chip when the pick is within 6 points of 50%. The Plan page uses it for
Sundays. Other sports keep records.
**Tension** extras (`CRUNCH`, `DECIDED` in `js/watch.js`): **crunch time** gives a close game still at 3–97% a tension
floor that rises from .6 to .95 at the final horn (a 3-point game late is must-watch even at 85%); below 10% for the
trailing side (5% until Dec 1, TESTS.md I06) it fades, to nothing at 1% (`CRUNCH.full`/`none`), instead of cutting off. Basketball uses the
NBA's clutch definition, the last 5 minutes within 5 points; football and hockey the last 2 minutes within one score
(college football 5); `crunchSec`/`crunchMargin` in `SPORT`. Past the margin the floor fades over another 60% of it
(`CRUNCH.fade`: basketball full at 5, gone at 10) instead of dropping off (PHI–BKN, Nov 16: 28 → 65 → 15 in two minutes;
at 5 → 8, DET–SA still went 77 → 58 → 79 → 57 in a minute on Nov 17). Hockey, one goal down in regulation: the doubt
counts the trailing side's chance to tie, about twice its chance to win, since the tying goal is the drama of the
extra-attacker minutes (`doubtOf`; Nov 17, DAL down one at VGK with 0:39 left was 2.9% to win, faded to 33 and lost the
top spot to a 10-point NBA game, then tied it at 0:05). In the last 2 minutes a one-goal hockey game doesn't fade at all.
Late in NBA games (since Dec 24, `STEADY`, TESTS.md I15; last 5 minutes of the fourth or overtime, margin 4+) the index
reads the average of ESPN's win chance and our score-only one: ESPN's keeps the trailing side too alive and jumps on fouls.
Also, in the last 10% of regulation a game at 98%+ stops getting credit for a close score (a kneel-down after the pick).
Hockey big nights (`HAT_TRICK`): hat-trick watch (2 goals) only in the 3rd and small (.25), since two goals are common;
a finished hat trick .6; a shutout bid only for a goalie whose team leads (at 0-0 the tie already scores).
**Gold chips** mark milestones and records and jump the index while live (summed, capped at +40;
`goldChips` in `js/watch.js`): an NBA team chasing the **3PT record (29)** — on pace for 30 (+20), 4 or fewer from
30 in the fourth (+30), tying (+30) or breaking it (+35) — a
**50-point game** (+20), a player **chasing 50** (44+ points in the fourth or overtime, +15, `FIFTY`), a player **near his first career triple-double** (+20), a player **chasing Adebayo's 83**
or **Wilt's 100** (+30 to +40), a **quadruple-double** (watch +30 once three categories are in and the
fourth is at 7; done +40) and **300 combined points** (pace +20, reached +30). "On pace", from halftime
on: count / mark ≥ minutes played / 48, from the game clock, with the bar rounded down (30 threes: 15 at
the half, 22 after the third).
**Red zone** (football): a live drive inside the opponent's 20 adds up to +6 (`RED_ZONE` in `js/watch.js`): full in a
one-score game late, fading past one score (gone at two), smaller early in the game, 70% when the leader is the one
knocking, and nothing once the game is decided. Houston at the Cleveland 11, down 3 with 9:56 left: +5.1.
**Runs** (`js/runs.js`, read off the tape): basketball, a run of 10+ points while allowing at most a quarter as
many, within 6 minutes of game time (on ~10% of the time in 24 NBA games, typically 15-2); hockey, 3+ straight
goals; football, 14+ unanswered. A live run gets a chip ("IND on a 15-0 run") and up to +5 on the index
(`RUN_BONUS`), scaled by its size, full when the running team started behind, 0.6 from a tie, 0.3 when it was
already ahead (`RUN_CONTEXT` in `js/watch.js`).
**Storylines** (`js/notes.js`): one short line of color under the top game's On court / On ice column, never a
repeat of the numbers already on the card. From the game: a comeback ("The Celtics came back from 22 down"), a team
that hasn't led, wire to wire (only if never tied after the first score), back and forth, a tight game, who's
carrying a run. From each player's season (ESPN game log, fetched once per player, top game only): an NBA debut
(hockey checks the two seasons before, since NHL rookies can have played already), a season debut, a first game
back after missed games (3+ team games, 5 in hockey, 8 for a goalie; basketball only for starters and 15+ minute
players, so DNPs don't count), a season high or matching one, a first goal of the season, a big night against
their average. The best few (within 2 of the best weight, up to 4) take turns every 15 seconds; hidden with the score.
College games add an **upset alert** bonus (up to +15) when an unranked team is within 5 of a top-10 team
in the second half; it grows with the favorite's rank and the clock, and fades as either side pulls away
(`UPSET` in `js/watch.js`).
**NBA Cup** games (ESPN's event note, e.g. "NBA Cup - Group Play") get a chip and a small bump, before, during and after:
group play +3, then single elimination: quarterfinal +6, semifinal +8, final +10 (`CUP` in `js/watch.js`).
The **Cup final** isn't a regular-season game (it counts in no standings or season stats), though ESPN files it
under season type 2 like the rest; its competition type is "CC" (Commissioner's Cup), note "NBA Cup Championship".
Since Dec 11 (TESTS.md T46) `SB.api.isCupFinal(e)` leaves it out of everything season-based: the pick model's season
and its backtests (`SB.bones.seasonGames`, `pastSeason`), Standings' records and Proj, Rankings › NBA season, the
player drawer's games and ESPN game logs. It stays on the board, in the recap and in the picks as a game.
At a **neutral site** (the Cup final and semifinals in Las Vegas, games abroad: ESPN's `neutralSite`) the picks give
nobody the home edge (since Dec 11, TESTS.md T47: `predict(..., { neutral })`), and the backtest leaves those games
out of the home record the edge is fit from.
**Stakes** (since Nov 29, every sport with a season projection, soccer's own index too; `STAKES` in `js/watch.js`):
0.25 index points per percentage point of what the result is worth, both teams added: the playoff swing in the regular
season, the title swing in the playoffs. No cap: a Super Bowl or a game 7 of the Finals (200 points of title
swing) gets +50; a game with nothing riding on it loses nothing. Since Dec 26 it fades once a live game is nearly
decided (`fadeBelow`: under a quarter of full doubt; not soccer; TESTS.md I05).
The NFL's comes from the projection run from today's records, so Sunday night's stakes know the afternoon's results
(the Week list on Standings still measures from the week's start). Nov 29: Raiders–Browns, 45 points of swing, +11
(20 → 31); Patriots–Chargers 27, +7; NBA games in November +0.3 to +2.5. No projection covers the playoffs yet, so
title swings wait for a postseason model.
**College football** (NCAAF, Top 25 only): a game shows if either team is ranked, or (since Dec 4) if it's a conference
championship, a bowl or a playoff game, ranked or not (ESPN's "Conference Championship" type or a "… Championship" /
"… Bowl" note, or the postseason). Rankings are the **College Football Playoff
rankings** once the committee has released them and the **AP poll** before that (`SB.api.rankings` reads ESPN's rankings
feed, cached an hour; ESPN's own scoreboard rank if that feed is down). The day's scoreboard asks for all of FBS so no
ranked team's game is missed. Index tilts (`SPORT.ncaaf`, `RANKED` in `js/watch.js`): **ranked vs ranked** adds +5 to +10
(more the higher the lower-ranked team is: #1 vs #2 ≈ +10, #10 vs #25 = +5; a live blowout keeps 30%), with a
"Top-10 showdown" / "Ranked showdown" chip; **close and late** counts more (early quarters count less, `lateExp`, and the
crunch-time floor covers the last 5 minutes, `crunchSec`); the **upset alert** covers any ranked favorite within one score
(8 points); overtime scores full swings, since every possession can end it. Stars are FBS passing, rushing and
receiving leaders at smaller weights than the NFL's, plus a **ranked team's own leaders** (`RANKED_STAR` in `js/main.js`:
.6 each for a top-10 team, .4 for 11–25; ESPN's team leaders before kickoff, the game's top passer, rusher and receiver
once it starts, past 75 passing or 40 rushing/receiving yards; kept per game, never added to the shared star list), since the FBS lists are mostly Group of Five volume (Nov 15: #19 Ole Miss at Oklahoma had none; at the
half it went from 33 to 41). Plan length is an estimated 3h30.
NFL big nights are tiered to be as rare as the NBA's (recalibrated Nov 23, TESTS.md I01): 400 passing yards, 5 TD
passes or 200 from scrimmage 1; 4 TD passes, 175 from scrimmage or a back's or receiver's 3 TDs .7; 150 from scrimmage or
350 passing .45; a passer's 3 total TDs .4; 125 from scrimmage .3; 300 passing .2; 100 from scrimmage .15.
Live games rank first, then upcoming, then finals. Upcoming games go by index until one is within 45 minutes of its
start; then they go by start time, with the index breaking ties among games starting within 10 minutes of each other
(`SOON_MIN` in `js/main.js`; Nov 15 the 7:20 PM PIT–CIN sat on top from 11:37 to noon with eight noon games about to start). Click a tile to pin it to the top. Per-sport tuning
(margins, record weighting, what counts as a big night) lives in `SPORT` and the `performance` functions in `js/watch.js`.

**Models** (`#models`, `js/models.js`, since Nov 26; `g then m`): BONES, MOUSSA and SPENCER graded side by side,
one widget per question (MOUSSA V1 is off the page since Dec 13). **What we're tracking** (the three, and when this browser started locking each one's picks);
**Log-loss** (the game backtest's right % and log-loss, season and second half, against point differential; the
locked picks' record and log-loss; the record when a locked pick went against the market's favorite); **The race**
(games above .500 through the season, from the backtest or the locked picks); **Calibration** (backtest picks grouped
by confidence, said against won, and whether each model's 65%+ picks run timid or overconfident); **Tonight they
disagree** (tonight's locked picks, splits first, or the latest night with picks when there are no NBA games; and each
pair's record on the season's split games); **Players they disagree on** (the widest gaps between the models' ranks,
all three or MOUSSA vs SPENCER, for players with 250+ minutes; since Nov 28 a **Per minute | Season total** switch,
remembered in `sb.modelsRank`: per minute (the default) ranks each model's rating a minute, as its picks use it,
among the 250+-minute players (`SB.bones.perMinuteRanks`); season total ranks every NBA player who has played, where
each metric's average level makes big-minute players swing furthest. The player drawer shows both, its NBA rank and
a **Per minute** rank, so a row's #rank matches the drawer it opens in either view); the **Best-bet ledger** (the Bone
Zone's tracked bets, capped and uncapped, with units and the latest bets; tonight's bet stays in the zone); and the
**Test schedule** (TESTS.md's re-run queue, fetched live, dated re-runs counting down and the rest waiting on data).
All of it reads what the app already keeps (`SB.bones.models()`, the three pick stores, `SB.boneZone.bets`, TESTS.md);
nothing new is saved.
**The Bone Zone** (`#bonezone`, `js/bonezone.js`): is MOUSSA real yet (MOUSSA or SPENCER; BONES until Nov 26)? A floating 3D skull (Three.js r128, loaded from cdnjs
only when the page opens) reads out a reliability check on this NBA regular season in speech bubbles, from the same
per-game cache as the season pages. Players with 8+ games and 15+ minutes a game; everything per 36 minutes.
**Consistency**: odd games vs even games (and the whole-season reliability by Spearman-Brown, 2r/(1+r)); **holding up**:
first half of a player's season vs second half; **winning**: a team's swing-only BONES in a game vs its final margin,
and per game vs point differential over the season (without the game floor, which is paid to the winner and made the
check partly true by construction: .65/.81 with it, .42/.42 without, Nov 16). The numbers are counted again when the
Game floor switch changes and after 6 hours; finished games are saved only once their tape has the closing play. Points run through the same checks for scale.
Grades: .70+ solid, .50 getting there, .30 shaky, below that mostly noise. (The skull reads them out; the table
that showed them left on Nov 30.)

**Expected points per shot** (`js/xpts.js`, NBA and men's college, one table each): every shot's cell is its zone (from the feed's court coordinates: the
hoop sits at x 25, y 1 in feet, and distances match the play text's to within half a foot: rim, paint, midrange, corner
three, above-the-break three, deep), its shot family (dunk, layup, putback, floater/hook, off-the-dribble jumper,
catch-and-shoot jumper, from the feed's shot type) and time into the possession (transition under 7 seconds, early, mid,
late 21+). The feed has no shot clock: time into the possession runs from the last make, defensive rebound, turnover or
made last free throw, and an offensive rebound sets it to 10 (the 14-second reset); some resets aren't logged, so it's
only good for coarse buckets. Each level is pulled toward the one above (league → zone → zone+family → cell) by 30 shots.
The baseline is this season through Nov 16 (205 games, 36,299 shots: rim 1.31 points a shot, corner three 1.09, above the
break 1.04, paint 0.87, midrange 0.84, deep 0.81; transition 1.20, late 0.92). Every final the board loads after that
is counted (`sb.xpts.v1` in localStorage, once per game, never shown), but expected points come from the baseline alone,
so every browser and every cached game scores a shot the same way; fold the counts (`SB.xpts.liveCounts()`) into a new
baseline when `CACHE_VERSION` bumps. (Until Nov 19 they went straight into the table, so the same game's BONES depended on
which browser computed it and when.) It can't see contests or closeouts.
College (since Nov 19, `CACHE_VERSION` 22) has its own: hoop at x 25, y 0; coarser shot types (JumpShot, LayUpShot,
DunkShot, TipShot); possession buckets for a 30-second clock (7 / 17 / 25); baseline ESPN's Top 25 slate through Nov 18
(136 games, 16,692 shots, 1.02 points a shot: rim 1.37, corner three 1.09, midrange 0.68, late 0.82); `sb.xpts.ncaam.v1`.
Before it, college defense was make-or-miss against the NBA's 1.08, while college shots average about 1.04, so every
college defense got about +4.7 BONES a game for nothing. The board also counts every basketball final it sees.
Backtest, Nov 17 (with the home prior / without / second half): make-or-miss defense 62.2% / 66.1% / 67.2%;
expected-value defense 64.6% / 66.1% / 68.8% (log-loss −0.648 / −0.645 / −0.616, the second half level with point
differential's −0.616); no defense credit 67.7% / 65.4% / 70.3%. Better than make-or-miss, still a shade behind none.

**Ask the skull** reads NBA games in the next 36 hours with BONES and nothing else. Team strength is each player's
BONES a minute (shrunk toward 70% of league average over his first 500 minutes; 150 until Dec 9, TESTS.md T45) times his average minutes over the team's last 10
games, counting only the games he played (since Nov 25, TESTS.md T30: a game missed injured counted as a zero and
under-projected him on his return; log-loss better for both metrics, within noise). Players listed out or doubtful are
removed (out counts as 92% gone since Dec 4, T30's log: 8 of 94 listed out played), questionable players count at half and day-to-day at 30%. Since Nov 25 each pregame report is logged as the
picks lock (`SB.bones.injuryLog`, `sb.injuryLog`: status and usual minutes per listed player, until tip-off), and
`SB.bones.injuryLog.grade(minUsual)` compares each status's guess with who played and how much, to set the
day-to-day share from data once a couple of weeks are in. Their
minutes go to whoever took them in the games they've already missed (each teammate's average without them minus with
them; Nov 16: Jaylen Clark's minutes to Terrence Shannon Jr., projected 17, played 35), or evenly with fewer than two
games each way; then everyone is scaled back up to 240 (42 at most). **Home court**: the NBA's long-run edge (2.5 points,
`HOME_LOGIT` 0.175 in log-odds) blended with this season's real home record, which counts as much as its games against
400 games of prior (`homeEdge`). Nov 19: home teams 111–111, so an edge of 0.11 (52.8%). **Correction:** until Nov 19 the
backtest took the lower team id as home (it read the home team from an object keyed by team id, which JavaScript orders
numerically), so the home prior was graded on a random side and every "home teams have won 52.8% / 54.2%" figure here was
the lower-id team's record. With real home teams (Nov 19, 144 games): BONES with the home edge 66.7% (log-loss −0.644),
without 63.9% (−0.643); point differential 65.5% (−0.625); second half BONES 68.1% (−0.628) vs 64.8% (−0.637).
A logistic slope turns the BONES gap into a win chance.
**The honest backtest** (`SB.bones.backtest` in `js/bones.js`): every game this season replayed and called from only what
was known before it (ratings and minutes to date; who sat that night taken as known, standing in for the injury report).
The slope and the record the skull quotes come from it. It's graded against plain point differential per game to date,
the baseline to beat, and a blend of the two. Since Nov 19 the blend's weights are fit on the middle third of the games
and graded on the last third (fit on the first half, it learned from weeks when BONES had no minutes to read). Nov 19,
144 games: the middle third (48) still gave BONES no weight and fit point differential too steeply, so on the last third
the blend's odds were worse than a coin flip (log-loss −0.739); BONES alone was best there (60.4%, −0.658, against point
differential's 61.7%, −0.677). 48 games is too few to fit two weights, so the blend is now one number, the share of
BONES (`mix`; each predictor keeps its slope, fit before the last third). Nov 19 it still chose 0% BONES, because the
thirds disagree (log-loss by share of BONES, 0 / 25 / 50 / 75 / 100%: first third −0.627 / −0.619 / −0.618 / −0.626 /
−0.641; middle −0.562 / −0.573 / −0.590 / −0.613 / −0.644; last −0.697 / −0.674 / −0.661 / −0.655 / −0.659). Point
differential won the middle third and was worse than a coin flip on the last; 50/50 is never the worst. As of
Nov 17: BONES 83 of 127 (65.4%), point differential 84 of 125 (67.2%); second half 68.8% vs 69.8%, and the blend took no
BONES. (The earlier quoted record graded team BONES per game, a simpler predictor than the one making the picks.)
After home court, replacement minutes and on-court defense (Nov 17, `CACHE_VERSION` 18): 79 of 127 (62.2%; 66.1%
without the home prior, which flips near-even calls in a season where home teams win 52.8%), log-loss −0.655 against
−0.643 before. A little worse so far, kept in to watch. The favorite comes from the
pre-game line's favorite flag (summary `pickcenter`), or from ESPN's matchup predictor before a line is posted. It's
used only to spot disagreements: no odds are shown. An **upset pick** is BONES taking the non-favorite at 53% or better;
anything under 53% is a toss-up.

Testing options (`backtest(games, { shrink, recent, outWeight, replacement })`): `shrink` and `recent` stand in for
`SHRINK_MIN` and `RECENT`, `outWeight` counts only that share of what absences cost. It also returns `bands` (how often
the favorite won at each confidence level) and `rows` (each graded game: BONES and point-differential gaps, final
margin, rotation players, `ROTATION_MIN`+ a game, each side was missing). Nov 18, 210 games, 132 graded, each setting
fit on the first half and graded on the second (current: 42 of 66, log-loss −0.6175):
- Confidence bands roughly hold: 50–55% won 55%, 55–60% 55%, 60–65% 77%, 65–70% 48%, 70%+ 81% (22–32 games each).
- `shrink` 0–600 × `recent` 5 to the whole season: 42–44 of 66, log-loss −0.613 to −0.626. Best (300, whole season)
  −0.6125, within noise.
- Blending point differential: fit on the first half it takes no BONES (PD alone: 45 of 66, −0.634). A 50/50 mix
  went 46 of 66, −0.617, but that was chosen by looking at the second half, so it isn't an honest result.
- Short-handed teams: with 2+ more rotation players out than the opponent they won 14 of 24 against 9.4 expected
  (+5.2 points a game over projection); fully healthy teams won 55 of 120 against 63.6. Counting absences at half
  weight scored −0.6159 on the second half, but the first half picks zero weight, which scores −0.621.
No change made: nothing beat the current settings on an honest second-half test. Worth rerunning as games come in,
the short-handed effect most of all.

**Pick tracker** (`SB.bones.picks`, localStorage `sb.bonesPicks`): each NBA game's last pre-game BONES pick is locked at
tip-off. If the board is first opened mid-game, the pick is made then from the game file's injury report and flagged late.
Picks are settled at the final; finals the board missed are looked up when the board loads and every half hour after
(`settleOld`; before Nov 18 only the skull did this, so picks from nights the board was closed early sat ungraded). Live cards show
"BONES: PHX · on track / neck and neck / in trouble" (pick side's live win probability ≥ 60% / between / ≤ 40%), finals
show "called it ✓" or "missed ✗", and the skull opens with the latest night's record and the running total. Replay
mode never locks or settles a pick.

**Lineup edge** (live NBA, top of "On court"): each team's five on the floor, with their season BONES per 36 added up
(a player with no season counts at league average). The gap is shown as expected points per 48 minutes: the edge times the backtest's fit of stint scoring on edge
(`per48PerEdge`, 0.83 on Nov 18, so +10 BONES per 36 reads about +8 per 48), with what the last change of either five
did to it. The raw per-36 sums stay underneath.
The Bone Zone tests it on every stint this season (same ten players on the floor; NBA games cache their stints as
`_lineups`, `CACHE_VERSION` 16), with ratings as of before each game: as of Nov 17, 7,061 stints, minute-weighted r .06;
a 10–20 edge was worth +10.3 points per 48 minutes and a 20+ edge +16.2, and fives ahead by 10+ outscored the other five
in 57% of stints. A real signal, but one stint is a few possessions, so a single one is mostly noise.

## NFL predictive stat (in progress)

`js/nflstat.js` (since Nov 30; TESTS.md N01–N02), console only for now. BONES stays the universal
big-moments stat; each sport gets its own predictive stat built through backtests (the NBA's is MOUSSA). Football's
starts from expected points:
- **Loader** (`SB.nflStat.loadSeason(year)`): a regular season's games (weekly scoreboards, every play from the
  game summaries) as compact snaps: offense, down, distance, yards to the end zone (read from the play's "SEA 49":
  ESPN's `yardsToEndzone` counts from the home goal line on punts and field goals), seconds left in the half,
  scores after the play, ESPN's win chance, pass or run, turnover; plus the last listed spread and moneylines.
  Memory only. `loadPost(year)` is the same for the playoffs, kept apart so the rankings and backtests stay the regular season's.
- **Expected points** (`fitEP`): per down, piecewise linear in yards to the end zone, plus the distance to gain,
  fit on the next score in the half. **EPA** (`epaOf`): the points after a run or pass (its own score, or the next
  snap's EP, the sign flipped on a change of possession) minus before.
- **Ratings and the backtest** (`run`, `gaps`): week-by-week predictions from earlier weeks, point margin against
  EPA versions and the closing spread. As of Nov 30 point margin is as good as any EPA rating, and the spread is
  ahead of both (N02).
- **The quarterback layer** (N04, adopted; `model: 'qb'`): the passer on every dropback read from the play text; a
  game's starter is its passer with the most dropbacks. Each passer's EPA a dropback (last season at half weight),
  shrunk by 200 dropbacks toward a backup's level (league average − 0.2, measured: passers with under 300 dropbacks
  a season run 0.09–0.22 below; since Dec 1, N07, a team's planned starter, the one who started its first game,
  toward league − 0.1 instead), and the team's margin rating moved by today's starter minus its earlier
  starters' average, × 35 dropbacks. Better than margin on both seasons and level with the closing spread.
  `SB.nflStat.tune.qbRuns` (off; N15, rejected Dec 4) also counts a quarterback's runs, read from the rusher on run
  plays (`rush`, row index 16) when he passed for that offense in the same game.
  Test switches on a `model: 'qb'` variant of `run` (all off, all rejected Dec 8): `half` / `qbHalf` (recency
  half-lives for the team margin and the QB's dropbacks, N18), `qbDef` (dropbacks net of the defense faced) and
  `qbCap` (a cap on a team's QB move, N19).
- **Live win chance** (N09, since Dec 2; `runWP`, `wpOf`, `live.wpFn`): lead + 0.865 × the ball's expected points + 1.6 ×
  the pre-game line (margin + QB, from the pick) × the share of the game left, over a spread of 19.5 × √(share left +
  0.0053). It beats ESPN's feed on every snap of both seasons (+0.003 / +0.018 log-loss), so js/engine-nfl.js uses it
  for every NFL game with a pick: the chart, the index's tension, swings and crunch time, and football BONES credits.
  A game without a pick, and college football, keep ESPN's. Timeouts and quarter ends don't move it. Down 1-3 with the
  ball inside 20 seconds, the chance is the field goal's from there (N20, since Dec 22; `lastKick`).
- **Weeks ahead** (N06; `runAhead`, `ahead`): the QB layer for the season projection, each week a cut and every game
  after it predicted, graded by horizon. Knowing who starts helps at every horizon; guessing doesn't, so the
  projection names the starter for a team's next game only and uses its usual starter after that.
- **Live picks** (N05; `SB.nflStat.live`, shown under the playoff bracket on Standings › NFL, and since Nov 30 on the NFL cards where the NBA's BONES pick goes: the hatched bar and "NFL stat: TB 59%" before kickoff, the top card's prediction panel with the margin and both starters, then the locked pick's "on track" / "called it ✓"; and on each Week card): last week (to settle), this week and
  next, each game's pick and chance beside the market's (moneylines, margin taken out) and the spread, with both
  starting QBs ("new" when he isn't the team's last starter). Today's starter: the first QB on ESPN's depth chart
  that the game's injury report doesn't rule out. The 2025 expected-points surface and passer totals are fixed in
  the file, so the page reads only this season (about 180 game summaries, in memory). The app refreshes them on NFL
  game days (every 3 hours, 30 minutes in the 6 before a kickoff, 10 in the last hour); each pick locks at its
  kickoff in localStorage `sb.nflPicks` and is settled at the final.
- **The playoffs** (N21, since Jan 2): the picks, the live win chance and the NFL best bet go on through the Super Bowl as
  weeks 19–22 (`ROUNDS`: wild card, divisional, conference championships, Super Bowl), each round predicted from every game
  before it. ESPN files them as season type 3, weeks 1, 2, 3 and 5; the Pro Bowl (4) and games whose teams aren't set yet
  are skipped. A playoff overtime is 15 minutes, not 10 (`otFor` in js/engine-nfl.js).

## Not built yet

- Career milestones, debuts and returns from injury in the index (needs a player-history source).
- MLB.

Feature ideas and what was decided about each are in [IDEAS.md](IDEAS.md).

## Hockey notes

- **Win probability** is our own model (`js/engine-nhl.js`, constants at the top): each team scores at a steady rate set by its points % and home ice; a power play multiplies the rates for its remaining time; a team down 1 or 2 pulls its goalie for the last 90/120 seconds. The chance of winning is the chance of leading after regulation plus the chance of a tie times the overtime odds. On 25 games (Nov 7–10) it was well calibrated at the ends: under 10% → home won 0%, over 90% → 92%.
- **Shootouts**: the feed's scores switch to the shootout tally in period 5. The engine keeps the game tied at the end-of-overtime score, shows the tally in the status (`SHOOTOUT 1-0`), gives the winner +1 at the end (the official final), and doesn't count shootout goals as goals or its odd play types as penalties.
- **WPA** goes to the players named on goals (scorer 45%, assists 10% / 5%, the goalie beaten 40%) and penalties (the penalized player). Saves don't move win probability, so a shutout goalie's WPA is 0.
- **Impact** adds shots that didn't go in, valued at expected goals × what a goal would swing right now: a save is split between shooter and goalie, a block between shooter and blocker, a miss is the shooter's. A missed or blocked attempt costs the shooter half the chance that went begging (`MISS_SHARE`; at full cost Impact fell with every attempt, punishing shooting). A goalie's share counts at 60% in Impact (`GOALIE_IMPACT`; at full credit goalies spread 3.2× wider than skaters and topped their game 43% of the time). Shares are balanced so an average night nets out near zero (on Nov 7–10: goalies at .880–.920 averaged about +1, at .920+ about +15, under .880 about −9).
- Player stats are rebuilt from the play-by-play (so the stream delay holds); on 25 games they matched ESPN's box score on all 3,704 goals, assists, shots, hits, saves and goals-against. Power-play chances match on 45 of 50 team-games (the rest are off by one).
