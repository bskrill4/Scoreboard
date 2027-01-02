# BONES & MOUSSA test log

Every test we've run on the two player metrics: why we ran it, how, what it found, and what we did.
The rule since Nov 20: **no change to either metric unless a backtest backs it, and never tuning toward the
consensus top players.** Tests marked **Re-run** were inconclusive because the season is still young; check
them again once the sample grows.

Numbers are as of the date each test ran (the season grows daily, so baselines drift a little between tests).
"Log-loss" is the game backtest's: closer to 0 is better, a coin flip is −0.693. "90% range" is a bootstrap
range for the change; when it includes 0, the change is within noise.

**Names (since Dec 13, T50).** MOUSSA is now the formula T49 built as MOUSSA V3. In every test up to T49, "MOUSSA" is
the first one, now MOUSSA V1. MOUSSA V2 ("V2") is **SPENCER** since the same day: the name only, its formula, picks and
record are the same. Tests from T51 on use the new names.

## How we test

| Test | What it measures | Notes |
|---|---|---|
| **Game backtest** (`SB.bones.backtest`) | Every game this season predicted from ratings and minutes as of that morning (who sat is taken as known), graded on winners and log-loss | The main judge. Also reports the second half of the season and the lineup test |
| **Lineup test** | Across every stretch with the same ten players on the floor, how well the two fives' rating gap (per 36) predicts the scoring margin (minute-weighted r) | Small but real signal (r ≈ .06) |
| **On/off test** | Each regular's team margin per 48 with him on vs off the floor, against what the ratings predict, out of sample | **Can't judge any change that moves credit between teammates on the floor**: any such move makes a rating more like plus-minus, which on/off rewards by construction (T13, T14) |
| **Split-half repeatability** | Does a measure in odd games predict even games, or the first half of the season the second? | Separates skill from luck. Reference: shooters' own shot-making, a known skill, ran r ≈ .08–.19 at 15 games a team |
| **Placebo** | Make the same-sized change at random, and see whether the test rewards it just as much | Tells whether a test can see the specific thing being changed |

## Status at a glance

| # | Date | Test | Result | Status |
|---|---|---|---|---|
| T01 | Nov 17 | On-court defense credit (ablation) | Hurt when it used makes and misses | Rebuilt on expected points (T02) |
| T02 | Nov 17 | Defense on expected shot value | Better than make/miss defense | **Adopted** |
| T03 | Nov 19 | BONES + point-differential blend | Share swung with the stretch. Dec 23 re-run, two seasons: about 45% BONES, better than BONES alone on both (+0.0277 beyond noise, +0.0153 within it), still behind MOUSSA | **Closed** (the user's call, Dec 23): BONES makes no shown NBA picks |
| T04 | Nov 20 | Blowouts vs the betting line | BONES too timid in mismatches | Led to MOUSSA |
| T05 | Nov 20 | MOUSSA (score-only win probability) | 74.3% vs 67.6% of winners | **Adopted** as its own metric |
| T06 | Nov 20 | Share offensive-rebound / miss credit (game backtest) | Every share worse | Rejected |
| T07 | Nov 20 | On/off: BONES vs MOUSSA, four players | Towns, Miller under; Diabaté over | Informational |
| T08 | Nov 20 | Share credit, judged on the on/off test | On/off better, backtest worse | Explained by T13, T15 |
| T09 | Nov 21 | Spike window (BONES) | Same-clock beats 20s | **Adopted** (NBA) |
| T10 | Nov 21 | Offensive-rebound price by miss type | Flat price is right | Rejected |
| T11 | Nov 21 | Placebo for the on/off test | Rewards any sharing | On/off test limited |
| T12 | Nov 21 | Offensive rebounds alone vs placebo | No better than random | Rejected |
| T13 | Nov 21 | Flat team share as a feature | On/off climbs forever; others flat | Rejected |
| T14 | Nov 21 | Why the backtest objects to sharing | Games with absences | Confirmed |
| T15 | Nov 21 | Garbage-time credit | Not inflating rebounders | Rejected |
| T16 | Nov 21 | Spacing and offensive rebounds | No team-level effect | **Re-run** (player level) |
| T17 | Nov 22 | Defense beyond shot quality | Weak repeatability; hurts backtest | Rejected for now; **Re-run** |
| T18 | Nov 22 | Team factor | Doesn't repeat; hurts | Rejected |
| T19 | Nov 22 | Perfect minutes guess | No gain | Rejected |
| T20 | Nov 22 | Shrink thin benches toward 70% of average | Right way on every measure, within noise | **Adopted** (both); **Re-run** to confirm |
| T21 | Nov 22 | Confidence vs players out | Real pattern; fix didn't hold out of sample. Dec 2 re-run with last season (169 games with 3+ out): calibrated there, and no scale fit on one season helps the other | Rejected (no confidence scale); **Re-run** at the season's end |
| T22 | Nov 22 | Take shooting luck away from shooters | Worse at every share; it is all of Memphis's edge | Rejected |
| T23 | Nov 22 | Shooter-aware expected value, then remove the rest | Skill is real but small; still worse | Rejected; **Re-run** mid-season |
| T24 | Nov 24 | MOUSSA's charge for a missed shot (BONES charges about half) | BONES-sized charge worse beyond noise; heavier within noise | Kept as is; **Re-run** |
| T25 | Nov 24 | Is getting your misses back a shooter's own trait? | No (r .03); it's shot type and teammates (team r .34) | Shooter rate rejected; shot-type price proposed |
| T26 | Nov 24 | Price each miss by its shot type's recovery rate | Neutral to slightly worse, all within noise | Rejected; **Re-run** |
| T27 | Nov 25 | Both metrics against the betting market, and best bets by size of edge | MOUSSA level with the market; the biggest edges lose | Informational; led to proposals |
| T28 | Nov 25 | Best-bet rules: cap the edge, or pull toward the market (earlier nights only) | Cap at 50% better in 90%, within noise; BONES has no edge over the market | **Adopted** (cap at $50, tracked); kept Dec 22 (capped +2.4 units, uncapped −3.9) |
| T29 | Nov 25 | Recency weighting (older games count less) | No half-life helps; the recent slump gets worse | Rejected |
| T30 | Nov 25 | Day-to-day guess, and minutes averaged over games played | Played-only better for both, within noise; day-to-day needs forward data. Dec 4 re-run: day-to-day players lost 30.1% of their usual minutes (n 50), the guess is 30%; Out lost 91.6% (n 94) | **Adopted** (played-only, both); day-to-day 30% confirmed; Out 92% (the user's call, Dec 4); **Re-run** |
| T31 | Nov 26 | Does MOUSSA favor teams that win close over teams that win big? | Team MOUSSA follows Diff (r .98); the pick model under-rates defense-first teams (Boston), but that doesn't predict misses yet | Informational |
| T32 | Nov 26 | Team defense: players share their opponents' MOUSSA kept below average | Neutral at 10%, worse beyond; second half worse at every share | Rejected; **Re-run** with T17/T18 |
| T33 | Nov 26 | MOUSSA V2: an outside review's ledger fixes, as a third metric | Last season +0.014 a game beyond noise; this season −0.023 within noise | **Built** beside MOUSSA; settled Dec 13 (better on both seasons: +0.0148 beyond noise, +0.0048) |
| T34 | Nov 27 | Which turnovers V2 credits to the defense | Charges/offensive fouls + shot-clock calls beat the old list on both seasons; charges split the seasons | **Adopted** (V2); **Re-run** with T33 |
| T35 | Nov 28 | Who pays for a lost rebound in V2's zero-sum rebounding | By position: +0.0028 last season, −0.0016 this one; dropping zero-sum entirely is better on both | **Zero-sum dropped from V2** (kept as an option); **Re-run** |
| T36 | Nov 29 | Back-to-backs by travel (home/away yesterday and today), 3 games in 4 nights, days of rest | No split helps out of sample on either season or either MOUSSA; second-night teams win about what the model expects | Rejected; **Re-run** |
| T37 | Nov 29 | Do teams fall apart without their lead guard by more than the model predicts? | No: teams without a lead guard land within 1 point of the model's win chance (±2.9); creators of any position −3 ± 2.6, within noise | Rejected (informational); **Re-run** |
| T38 | Dec 3 | One possession ending twice on the same clock (an offensive foul's two rows, and-ones) counted once in MOUSSA V2 | Last season +0.0005 / +0.0006 a game, beyond noise; this season −0.0019 (fouls, beyond noise) / −0.0013 (all); players move 0.2 per 36 at most; MOUSSA and BONES untouched | **Adopted** ('all', the user's call); **Re-run** |
| T39 | Dec 4 | MOUSSA V2 crediting the defense for drawn charges only, not every offensive foul | Last season −0.0026 (beyond noise, worse), this season +0.0073 (beyond noise, better); the T34 split again | **Adopted** (charges only, the user's call, Dec 4: push-offs are called differently this season); **Re-run** |
| T42 | Dec 4 | MOUSSA V2's guard tilt: its assist-by-difficulty and late-clock-miss parts re-run, each switched off | Assist: last season +0.0016 (helps, beyond noise), this season −0.0028 (hurts, beyond noise). Late misses: +0.0020 (beyond noise) / −0.0002 (noise) | Both kept (assist: the user's call, Dec 4); **Re-run** |
| T43 | Dec 5 | Do MOUSSA's low-minute bigs (R. Williams, Bamba, Kalkbrenner, Sharpe) rate high because they face bench units? | Opponent fives barely differ (sd 1.7 on a 60 sum a 36); a player's rating vs his opponents' r .10 (better players face better fives); Kalkbrenner/Sharpe −0.7 sd, worth ~0.2 of a 23 rating | No bias found; no change |
| T44 | Dec 6 | Teams missing a high-usage creator the model rates only middling (the user's read of Celtics–Pistons, Dec 5) | Last season: sat creators rated in the lower half, −0.8 / −4.1 / −1.7 ± 3.7 win % against the model (BONES / MOUSSA / V2), the upper half +2.1 to +2.7. This season (n 13–16) +21 to +27 ± 10–13, the other way | Rejected (informational); **Re-run** |
| T45 | Dec 9 | Why MOUSSA had ATL 69% (BONES 61%) over BOS in the Cup semifinal, Dec 8, against the market's 37%; then how hard thin samples are shrunk (`SHRINK_MIN`, 150 minutes) | No bug: ATL's absences applied, ids right, not neutral (home edge as usual). MOUSSA rated ATL above BOS at full health (60%), and McCollum and Dort (9.0 / 8.8 a 36) giving way to higher-rated Kispert, Ejiofor and Daniels added 9 points; actual minutes change it by under 1. Shrink 300–1000: better on both seasons, last season beyond noise (500: +0.0032 / +0.0037 / +0.0028), this season +0.0025 to +0.0040 within noise; doesn't change this game | No bug; `SHRINK_MIN` 500 **Adopted** (the user's call, Dec 9); **Re-run** |
| T46 | Dec 11 | The NBA Cup final left out of the season (ESPN files it as a regular-season game; it isn't one) | Marked by competition type "CC" / note "NBA Cup Championship": exactly the three finals in three seasons. Last season's was in the backtests: without it 1,151 games, log-loss +0.0001 / +0.0001 / +0.0001 (BONES / MOUSSA / V2), slope unchanged; its players move up to 0.6 a 36 (M. Robinson) | **Data fix** (no backtest gain needed); no re-read |
| T47 | Dec 11 | No home edge at a neutral site (the Cup final, the semifinals in Las Vegas, games abroad) | 6 neutral games in two seasons (5 last season, 1 this one): last season −0.10 log-loss in all (−0.0001 a game), this season +0.06; the season's home record without them barely moves (0.210 → 0.209, 0.111 → 0.114). Tonight BOS 44.5 → 41.7% (BONES), 31.5 → 29.1% (MOUSSA), 30.8 → 28.5% (V2); no pick flips | **Correctness fix** (the user's call, Dec 11); too few games to judge |
| T48 | Dec 13 | Are the models overconfident against the market in high-stakes games? (MOUSSA lost both Cup knockouts it saw far above the line) | Last season's 98 stakes games: gap from the market the size of ordinary games' (MOUSSA 10.8 points against 10.1). Last spring's playoff favorites won 13–14.5 points less than every model said, but over five postseasons that isn't steady. A 7–8-man rotation: no gain over five postseasons (+0.0028 / +0.0007 / 0.0000). This season's Cup is 7 games | No change; **Re-run** after the playoffs |
| T49 | Dec 13 | MOUSSA V3: V2 plus a share of what happens while a player is on the floor, steals worth more, and a start from last season | Last season +0.0190 a game over V2, +0.0338 over MOUSSA (817 winners of 1,151 against 791 / 772), beyond noise. This season level with V2 (−0.0002) and +0.0047 over MOUSSA, within noise (191 of 285 against 189 / 192). Six seasons pooled +0.0145 over V2, beyond noise | **Built** beside the others (version 4); V2 untouched; **Re-run** |
| T50 | Dec 13 | Can V3 replace MOUSSA, or does MOUSSA still know something V3 doesn't? | Mixing MOUSSA into V3's picks: +0.0006 a game over six seasons, within noise. On 859 games they called differently, V3 right on 522, MOUSSA 337; this season 21 and 22. MOUSSA's ratings repeat a little better | **Done** (the user's call): V3 is MOUSSA; the first one is MOUSSA V1, off the pages, still logging picks |
| T51 | Dec 23 | Do low-minute players' MOUSSA ratings hold up in the next half? | They fell 2.2 a 36 more than the other top-50 players, [−5.8, +1.4] | Informational; **Re-run** |
| I15 | Dec 24 | ESPN's win chance in an NBA game's last two minutes, for the index | 227 games: averaging it with ours beats it beyond noise (+0.003 to +0.014); when ESPN gave the trailing side 10–20%, it won 7.6% | **Adopted** (margins of 4+, last five minutes); **Re-run** |
| T52 | Dec 26 | Do steal-heavy players' MOUSSA ratings hold up in the next half? | They fell 0.4 a 36 more than the other top-50 players, [−3.2, +2.6] | Informational; **Re-run** |
| N01 | Nov 30 | NFL expected points from ESPN's plays | Fit on 34k snaps; two feed problems fixed (try booked a row late; punts' field position from the home goal line); net EPA tracks margin at r .935 | **Built** |
| N02 | Nov 30 | NFL team ratings: EPA per play against point margin and the spread | No EPA version beats margin on either season (net EPA −0.006 / −0.011); the closing spread beats both by ~0.03 a game | Rejected (margin stays); **Re-run** |
| N04 | Nov 30 | NFL quarterback layer: margin moved by today's starter against the team's earlier starters | Helps on both seasons (+0.017 / +0.033 a game, last season beyond noise); level with the closing spread | **Adopted** (the NFL stat's base); **Re-run** |
| N05 | Nov 30 | Live NFL picks: today's starter from the depth chart and injury report, locked at kickoff | Week 13 (14 games): 8–6, the market's favorite 9–5; log-loss −0.144 a game against the market [−0.242, −0.058], all 6 games 5+ points off the market went its way; margin alone −0.030; the QB layer cost most where it moved 3+ points | **Built**; week 13's flag lifted Dec 22 (45 games: −0.021 [−0.070, +0.026], within noise); graded weekly |
| N07 | Dec 1 | QB rating: garbage-time dropbacks at partial weight; a planned starter's own prior instead of a backup's | Garbage time: no gain (0.000 / −0.001 at half weight). Planned starter at league −0.1: +0.0038 / +0.0035 a game over N04, both seasons, within noise | Garbage time rejected; planned prior **Adopted** (−0.1); **Re-run** |
| N08 | Dec 2 | NFL rest: short weeks, long rest and byes on top of margin + QB | Short weeks untestable (every Thursday game had both teams short); bye and long rest flip sign between seasons and hurt the other season | Rejected; **Re-run** |
| N11 | Dec 3 | Receivers: who's targeted, what a target is worth, and teams missing their top targets | Target share repeats (r .55–.86), value a target barely (r .08–.27); teams missing 20%+ of their targets do what margin + QB expects; no term helps the other season | Rejected (as a pick term); target parsing **built**; **Re-run** |
| N12 | Dec 3 | A receiver rating on target share (plus a little efficiency beside teammates) | Fit on 2024, r .376 / .329 for next-half production on 2025 / 2026 (share alone .369 / .317) | **Built** (Rankings › NFL › Receivers); **Re-run** |
| N13 | Dec 3 | Receiving corps from N12's ratings in the picks: its level, today's corps, the change from usual | No version helps the season it wasn't fit on (−0.0019 to 0.0000); teams 2+ points under their usual corps do what margin + QB expects | Rejected; **Re-run** |
| N14 | Dec 3 | Receiver share counting every team game from his first target to his last (zero-target games), not only the games he was targeted | Mixed: .370 / .337 against .379 / .329 (N12's target), .447 / .391 against .450 / .376 (per team game); the added games are mostly injuries | Rejected; caveat in the Share column |
| N15 | Dec 4 | NFL QB layer counting a quarterback's designed runs (and scrambles logged as runs) with his dropbacks | Mixed: 2025 +0.0009 / +0.0031 / +0.0033 (35 / 38 / 40 plays), 2026 −0.0002 / −0.0008 / −0.0008; the 38-play gain on 2025 beyond noise | Rejected; `tune.qbRuns` switch; **Re-run** |
| N09 | Dec 2 | Our own live NFL win chance: lead + the ball's expected points + the pre-game line (margin + QB) fading with the clock | Beats ESPN's on both seasons, every snap (+0.003 / +0.018 log-loss, the second just short of noise); without our line it's worse early; the betting spread as the line does worse than ours | **Adopted** (engine, where a game has a pick); **Re-run** |
| N10 | Dec 2 | Fourth downs: go, kick or punt priced in expected points | Conversion, field-goal and punt fits agree across seasons within a few points (1,426 tries, 1,678 kicks, 3,237 punts) | **Built** (Focus mode; descriptive) |
| N16 | Dec 7 | NFL best bet: is the uncapped bet (no $50 edge cap) worth keeping? | Backtest on closing moneylines: where the two differ the uncapped bet is +8.1 / +0.8 units (11 / 4 slates, avg +450 to +500), noise; the model gives the market's 75%+ favorites 75% / 81% against the market's 81% / 83% (they won 81% / 79%) and loses to the market there on both seasons. Live: 1 differing slate (MIA +1060, lost, beat the close by 90 cents) | Kept, shown as a shadow (the user's call, Dec 7: capped is the basis); **Re-run** |
| N17 | Dec 8 | NFL pick confidence on lopsided games: a lighter or heavier ridge on the margin ratings, and win-chance curves that let big gaps go further | Ridge 1 / 2: +0.0062 / +0.0029 on 2026, −0.0047 / −0.0016 on 2025 (ridge 5 the reverse); every curve worse on both seasons (−0.0025 to −0.0065), the two seasons fit opposite shapes | Rejected; **Re-run** |
| N18 | Dec 8 | NFL recency: recent games weigh more in the team margin and in each QB's dropbacks (half-lives 4–12 weeks) | Team margin: −0.016 to −0.005 on 2026 (beyond noise at every half-life), +0.002 on 2025; QB dropbacks: +0.0005 / +0.0005 at 6–8 weeks, nothing | Rejected; `half`, `qbHalf` switches; **Re-run** |
| N19 | Dec 8 | NFL QB layer: passers rated net of the defenses they faced, and a cap on a team's QB move | Defense-net: −0.0005 / −0.0008 (shrink 300); cap 4 / 6 / 8 points: +0.004 / +0.003 / +0.002 on 2026, −0.016 / −0.008 / −0.003 on 2025 (beyond noise) | Rejected; `qbDef`, `qbCap` switches; **Re-run** |
| N20 | Dec 22 | Our live NFL win chance in the last seconds | Eleven general fixes lost out of sample; pricing the last field goal for a team down 1–3 inside 20 seconds: +0.162 a snap on 2022–23, unseen [+0.076, +0.257], ahead in all five seasons | **Adopted** (after a 4% floor added on 2024) |
| N21 | Jan 2 | The NFL stat in the playoffs: picks and live win chance on five postseasons (65 games), nothing refit | 45 of 65, +0.019 a game over margin alone and level with the spread; live chance +0.020 a snap over ESPN's | **Adopted**; **Re-run** after the Super Bowl |
| S01 | Nov 25 | Soccer expected goals from the commentary's shot spots | Log-loss −0.281 out of sample vs −0.329 flat; sums to the real goal total | **Adopted** (shown) |
| S02 | Nov 25 | Soccer live win chances: what moves the scoring rates | Red cards and trailing-side push help on both halves; xG so far hurts in all 24 versions | **Adopted** (reds, trailing push); xG rejected; **Re-run** |
| S03 | Nov 25 | Soccer win chances: calibration and gain over score + clock | Within ~2 points in every band; better in 92% of resamples, within noise | **Adopted** |
| S04 | Nov 25 | Soccer BONES and xBONES: keeper credit and the shape of the numbers | Charging keepers for every shot's missing xG made them −60 for 3 conceded; on-target rate fixes it (net +2.5 a match) | **Adopted** (on probation; no backtest yet) |
| C01 | Dec 6 | College football: our projected playoff field against the committee's final bracket | Same 12 teams, same fifth champion (Boise State); 7 of 12 seeds differ: title-game winners moved up (Wake Forest 7 → 4 and a bye, Indiana 11 → 9), losers down (Texas 3 → 5, Texas Tech 9 → 10) | Informational; led to C02 and playoff-game stakes (both taken up, the user's call) |
| C02 | Dec 6 | College football: re-rank after title weekend (winner up, loser down, more for an upset) before seeding | Fit on 2015–2025: out of sample the seed error falls from 1.25 to 0.74 places a team (+0.51, 90% +0.27 to +0.76), byes missed 9 → 5, field misses 7 → 4; better in 8 of 11 seasons, worse in 1. 2026 (held out): byes right, error 1.09 → 0.73 | **Adopted** (winner −2.5, loser +1.5, upset ±2); **Re-run** next December |

## The tests

### T01: On-court defense credit, ablation (Nov 17)
**Basis.** The prediction model trailed plain point differential. Which pieces of BONES help, and which hurt?
**Procedure.** Game backtest (127 games) with each piece switched off in turn: on-court defense credit,
replacement minutes, home-court prior.
**Result.** The on-court defense credit was what hurt, costing about 4 points of accuracy and 0.013 log-loss.
It credited defenders for whether opponents' shots went in, which is largely luck. Replacement minutes were
neutral overall, best in the second half. The home prior was about neutral.
**Status.** Defense rebuilt on expected shot value (T02).

### T02: Defense on expected shot value (Nov 17)
**Basis.** If opponents' makes are mostly luck, credit defenders for the *quality* of shots they allow.
**Procedure.** Built an expected-points table for every shot (`js/xpts.js`: zone, shot type, time into the
possession); defenders on the floor are credited by expected points allowed, against the league average.
**Result.** Better than make/miss defense, roughly level with no defense at the time.
**Status.** **Adopted** (NBA, then college).

### T03: BONES blended with point differential (Nov 19)
**Basis.** Point differential was the number to beat. Would a mix of the two predict better than either alone?
**Procedure.** One mixing weight, fit on the middle third of the season, graded on the last third.
**Result.** The best weight swung a lot from stretch to stretch at about 48 games a third. 50/50 was the
robust fallback.
**Status.** The user kept picks on BONES alone. **Re-run** with more games.

### T04: Blowouts against the betting line (Nov 20)
**Basis.** BONES under-favored strong teams (Spurs at the Clippers).
**Procedure.** Expected blowouts (line 10+): BONES's confidence against the line's and against results.
**Result.** BONES gave 67% where the line gave 87%, and favorites won 94%. Cause: ESPN's win probability opens
with team strength priced in, so BONES measures wins *over expectation*, and strong teams' players are
deflated. Adding the opening edge back raised team BONES vs point differential from r .76 to .95.
**Status.** Led to MOUSSA (T05).

### T05: MOUSSA, credit on a score-only win probability (Nov 20)
**Basis.** Remove ESPN's pregame prior: every game starts at 50%.
**Procedure.** Our own win probability from the score, the clock and who has the ball (half a possession each
way; a loose ball after a miss valued by the offensive-rebound rate; its own running score). Game backtest.
**Result.** 74.3% of winners, log-loss −0.567 (second half −0.555), against BONES's 67.6% and −0.640, point
differential's 65.8% and −0.620, and the betting line's −0.571. Team totals track point differential at r .92.
**Status.** **Adopted**, first as "BONES v2", then on Nov 21 as its own metric, MOUSSA, beside BONES.

### T06: Share offensive-rebound and miss credit with teammates (Nov 20)
**Basis.** The user's hunch that MOUSSA overpays efficient rebounding bigs (Sabonis top 25) and over-charges
creators for misses (Brunson).
**Procedure.** `SB.impact.tune.orebShare` / `missShare`: the share the rebounder or shooter keeps, the rest to
the four teammates on the floor. Grid on the game backtest and the lineup test.
**Result.** Every sharing setting was worse in log-loss (default −0.567; misses 75% −0.574, 50% −0.582;
offensive rebounds 60% −0.568). Lineup r .068 → at most .072, within noise.
**Status.** Rejected.

### T07: On/off for four players (Nov 20)
**Basis.** Towns and Brunson (stars), Miller and Diabaté (starters): does each one's rating match how his team
does with him on vs off?
**Procedure.** Actual on-off margin per 48 against the on-off predicted from lineup ratings; 90% ranges by game.
**Result.** Towns underrated by both metrics (actual +18, predicted +4). Brunson about right in MOUSSA. MOUSSA
underrated Miller (+6 vs −7) and overrated Diabaté (−14 vs −1). Across 216 regulars, BONES r .51, MOUSSA .465.
**Status.** Informational. The on/off test was later found unfit for sharing questions (T11, T13).

### T08: Sharing judged on the on/off test (Nov 20)
**Basis.** T06 seen through the on/off test instead.
**Procedure.** Same grid, on/off test out of sample.
**Result.** On/off liked sharing (r .352 → .443 at 40% rebounds / 50% misses, beyond noise), while the game
backtest disliked it just as clearly (−0.567 → −0.586). The tests conflicted.
**Status.** Explained by T11 (the on/off test rewards any sharing) and T14 (the backtest's objection comes from
games with absences).

### T09: Spike window, BONES (Nov 21)
**Basis.** Hunter (30 points) was charged for none of three misses. BONES's one-row spike fix cancelled any
swing undone by the next row within 20 seconds, which caught real events from different possessions (a
turnover, then the other team's miss 19s later; a basket, then the opponent drawing a foul). That was 16% of all
swing, about half of it across possessions.
**Procedure.** Rebuilt every game with windows of 20s, 5s, 2s and the same clock; game, lineup and on/off tests.
**Result.** Same clock: log-loss −0.637 → −0.624 (90% range of the change +.003 to +.023), on/off r .348 → .357,
lineup .057 → .060. 2s and 5s about the same.
**Status.** **Adopted** for the NBA (`spikeSec: 0`). College keeps 20s until it has its own test. MOUSSA never
used the spike rule.

### T10: Price of an offensive rebound by miss type (Nov 21)
**Basis.** Rim misses come back to the offense more often, so rebounding them might be worth less, separating
floor-sweepers (Diabaté, Daniels) from rim bigs (Kessler, Clingan).
**Procedure.** For 23,737 misses: how often the offense recovered, and points scored in the rest of the
possession after a player's offensive rebound. Value = (1 − recovery rate) × points after.
**Result.** 0.72 points (after a blocked shot) to 0.91 (after a missed above-the-break three), against MOUSSA's
flat 0.83. Rim misses come back more often but lead to more points (putbacks 1.39), so the two effects nearly
cancel. Repricing moved every rebounder by −4% to +3%. A possession after an offensive rebound averages about
1.26 points, more than MOUSSA's 1.14.
**Status.** Rejected; the flat price is right.

### T11: Placebo for the on/off test (Nov 21)
**Basis.** Did on/off prefer rebound and miss sharing *specifically*, or sharing of any kind?
**Procedure.** Move the same amount of credit from every play (flat), from random plays, or only from makes,
turnovers and fouls (`tune.keepFn`).
**Result.** A flat share got nearly the same on/off gain (r .354 → .426, against .433 for rebounds and misses)
at no cost to the game backtest; random plays .417. Only sharing makes and turnovers hurt on/off.
**Status.** The on/off test can't judge credit moved between teammates on the floor.

### T12: Offensive rebounds alone, against a placebo (Nov 21)
**Basis.** The user's real question was about offensive rebounds, not misses.
**Procedure.** The rebounder keeps 40%, against placebos moving the same amount.
**Result.** On/off .382 (better than the default's .354, beyond noise), game backtest unchanged (−0.567), and no
better than the placebos (.359–.372) beyond noise.
**Status.** Rejected; the data can't tell offensive-rebound credit apart from sharing in general.

### T13: A flat team share as a feature (Nov 21)
**Basis.** T11's flat share passed both tests. Is a small team share worth adding?
**Procedure.** 10–50% of every play (except defensive rebounds) to the other four on the floor.
**Result.** On/off rose with every step (.354 → .494 at 50%) and would keep climbing toward pure plus-minus;
the lineup test stayed flat (~.066) and the game backtest drifted worse (−0.5657 → −0.5706).
**Status.** Rejected.

### T14: Why the game backtest objects to sharing (Nov 21)
**Basis.** Hypothesis: sharing blurs who's missing, which the pick model leans on.
**Procedure.** Split the backtest into games with a rotation player out (126) and full-strength games (31); rerun
with the absence adjustment off (`outWeight: 0`).
**Result.** Rebound and miss sharing: −0.022 in games with someone out, +0.008 (noise) at full strength; with the
absence adjustment off the gap disappears. Games a player missed favor keeping a miss's cost on the shooter.
**Status.** Confirmed. This is the strongest evidence against shifting miss blame off creators.

### T15: Garbage-time credit (Nov 21)
**Basis.** Do rebounders (bench bigs) pile up credit in decided games?
**Procedure.** Share of each player's credit from plays starting past 90/10 win probability; then count those
plays at half, a quarter or nothing (`tune.decidedW`, `decidedAt`).
**Result.** 14% of all credit and 14% of offensive-rebound credit come from decided games; rebounders aren't
above that (Diabaté 6%, Kessler 23%, Gilgeous-Alexander 18%, Jokić 23%). Down-weighting made both the game
backtest (−0.5657 → −0.580) and the lineup test (.0645 → .0607) worse.
**Status.** Rejected.

### T16: Spacing and offensive rebounds (Nov 21)
**Basis.** The user's theory: shooters pull defenders out, so offensive rebounds are partly a lineup's product.
**Procedure.** Tagged every miss with the offense's floor-spacers (5.5+ threes per 36, the median); recovery
rate and points after by spacer count; each rebounder's rate by spacers beside him.
**Result.** The offense recovers 31.7–33.2% of misses whatever the spacing; points after don't rise with it. The
specialists (Diabaté, Kessler, Sabonis, Clingan) play nearly all their minutes with 3–4 spacers, so their own
rates can't be split. Only Gobert has a real split (9.4% with 0–1 spacers, about 12.5% with more).
**Status.** No effect at the team level. **Re-run** at the player level once specialists log minutes with fewer spacers.

### T17: Defense beyond shot quality (Nov 22)
**Basis.** MEM at MIN (MOUSSA had Minnesota at 16%; Minnesota won 104–95). The user's case: Gobert and
Minnesota's scheme make opponents miss, which MOUSSA treats as luck.
**Procedure.** 42,552 shots: actual minus expected points, by defending team and by defender on the floor
(net of his team). Split-half repeatability. Then credit the defenders 25/50/100% of it (`tune.defMake`).
**Result.** Minnesota holds opponents furthest below expected of any team (−0.086 a shot, about 7 points a game)
while ranking 19th in shot quality allowed. Repeatability is weak: team r .08 (odd/even) and .17 (first/second
half); defenders net of team .01 and .12. Gobert −0.098 on the floor but only −0.026 better than Minnesota without
him; Wembanyama is the one big individual signal (−0.264). Crediting it made predictions worse at every share
(−0.578 → −0.586 at 25%, beyond noise; −0.613 at 100%), though team totals matched point differential better.
**Status.** Rejected for now. **Re-run** in a few weeks: if Minnesota keeps forcing misses, repeatability will
climb and this could flip. The user expects there's real scheme value here.

### T18: A team factor (Nov 22)
**Basis.** Minnesota beats MOUSSA's expected margin (+6.1 a game) and Memphis trails it. Is there a team
quality the player ratings miss?
**Procedure.** Each team's running margin above or below its MOUSSA prediction, shrunk by K games, added to the
pick model at weight w; repeatability of the residual.
**Result.** Doesn't repeat (first half vs second half r −0.31, odd/even −0.07). Every setting made MOUSSA worse
(−0.578 → −0.580 to −0.619). BONES gained a little at small weights (−0.629 → −0.624, within noise).
**Status.** Rejected.

### T19: A perfect minutes guess (Nov 22)
**Basis.** Memphis's projection missed (Mashack played 22, not 9). How much do minutes errors cost?
**Procedure.** Backtest with the minutes each player really played (`actualMinutes`).
**Result.** No gain (−0.5776 → −0.5792); +0.012 in games with a team missing 3+, on only 11 games.
**Status.** Rejected; the minutes guess isn't the bottleneck.

### T20: Shrink thin benches toward 70% of average (Nov 22)
**Basis.** Players with few minutes were pulled toward the league average, but low-minute players produce less
(second half of the season: under 100 prior minutes 8.8 MOUSSA per 36, 100–200 minutes 10.2, league average 11.4).
**Procedure.** Shrink target 100/85/70/50/0% of average, shrink strength 75/150/300 minutes (`shrinkTo`).
**Result.** At 70%: MOUSSA −0.5776 → −0.5764 (second half −0.5917 → −0.5881), lineup .0651 → .0660; BONES
−0.6286 → −0.6261. Every measure moved the right way for both metrics, but within noise (90% range −.003 to +.006).
**Status.** **Adopted** for both (`SHRINK_TO = 0.7` in `js/bones.js`). **Re-run** to confirm as the sample grows.

### T21: Confidence vs players out (Nov 22)
**Basis.** Absences open big rating gaps, so the model may get more confident just when it knows less (Memphis
with seven out at 84%).
**Procedure.** Calibration by the most rotation players out on one team; a confidence scale fit on the first
half of the season, graded on the second.
**Result.** With 0–1 out MOUSSA is underconfident (68% confidence, 78% right, 106 games); with 3+ out it's
overconfident (78%, 64%, 11 games). But no fitted scale helped the second half (−0.5917 → −0.5937 at best).
**Status.** Real pattern, not steady enough. **Re-run** when more games have 3+ out.
**Re-run (Dec 2).** Prompted by Jazz at Warriors (Dec 1): Golden State without Curry, Porzingis, Moody and Butler;
MOUSSA had Utah 77%, V2 Golden State 51%; Utah won. This season still has only 16 games with a team missing 3+
rotation players, so last season (1,130 graded games, 169 with 3+ out) is the real sample. Calibration by the most
players out on one team (confidence / share right / log-loss):

| | 0–1 out | 2 out | 3+ out |
|---|---|---|---|
| MOUSSA, this season (233) | 68% / 69% / −0.571 (156) | 71% / 75% / −0.569 (61) | 75% / 69% / −0.677 (16) |
| MOUSSA, last season (1,130) | 65% / 67% / −0.622 (611) | 67% / 66% / −0.603 (350) | 70% / **73%** / −0.574 (169) |
| V2, this season | 68% / 70% / −0.588 | 69% / 67% / −0.599 | 73% / 69% / −0.653 |
| V2, last season | 67% / 67% / −0.609 | 69% / 71% / −0.580 | 72% / **71%** / −0.553 |

Last season the models were, if anything, a little underconfident with 3+ out, not over. A scale on the win
chance's logit by players out (0–1, 2, 3+), fit on one season and graded on the other (log-loss a game):
MOUSSA fit on last season → this season +0.0005 [−0.0010, +0.0020] (the fit: 1.05 / 1 / 1, no adjustment); fit on
this season (3+ at 0.5) → last season −0.0041 [−0.0082, +0.0003]; this season's first half → second −0.0264
[−0.0480, −0.0046]. V2: +0/−0.0002, −0.0029, −0.0170. One overall scale: 1.00 on both seasons.
**Status (Dec 2).** **Rejected:** with last season's sample the overconfidence with 3+ out isn't there, and every
scale fit on this season's handful of shorthanded games hurts elsewhere. Side note: V2 handles shorthanded games
better than MOUSSA on both seasons (3+ out: −0.553 vs −0.574 last season, −0.653 vs −0.677 this one), the
opposite of the Jazz–Warriors split; one game. The backtest knows who played; live picks only know the injury
report (T30's log will tell how often that differs). **Re-run** at the season's end.

**Re-run (Dec 27).** Prompted by TOR–ORL (Dec 26; the user's bet): nine players listed Out, four of them rotation players. This season to
date, 387 graded games, by the most rotation players out on one team (confidence / share right / log-loss):

| | 0–1 out (245) | 2 out (112) | 3+ out (30) | 2+ out on both teams (22) |
|---|---|---|---|---|
| MOUSSA | 67% / 68% / −0.596 | 66% / 61% / −0.663 | 72% / **80%** / −0.506 | 68% / 64% / −0.587 |
| SPENCER | 66% / 67% / −0.605 | 66% / 60% / −0.649 | 72% / 77% / −0.551 | 69% / 64% / −0.572 |

Every gap between confidence and share right is within noise (MOUSSA at 2 out: [−13, +3] points). MOUSSA's locked picks agree: 11 games
with 3+ out, 74% confident, 10 right. Knowing each player's real minutes doesn't help: MOUSSA's log-loss is −0.600 / −0.684 / −0.512
with them, against −0.596 / −0.663 / −0.506 with projected ones. In TOR–ORL MOUSSA locked Orlando at 71%; the players' real minutes
gave 67% (Porter 5 minutes for a projected 25, Quickley 35 for 23, Walter 37 for 22).
**Status (Dec 27).** No change; still due at the season's end.

### T22: Shooting luck kept by shooters (Nov 22)
**Basis.** MOUSSA's bracket had Memphis beating San Antonio about 70% in a series. Memphis is the league's luckiest
shooting team (+6.4 points a game above its shots' expected points, #1), San Antonio among the unluckiest (−3.2, #26).
Shooters keep every make in full, while defenders get only shot quality (T17), so offensive luck counts and defensive
luck doesn't. Should shooters keep less of it?
**Procedure.** `tune.offMake`: the share of each shot's result beyond its expected points that its credited players
(shooter, and passer on an assist) keep: 100% (now), 75%, 50%, 25%, 0%; plus symmetric versions (offense and defense
both at 50%, both at 100%). Game backtest and lineup test; split-half repeatability of shooters' luck.
**Result.** Shooters' luck repeats a little: r .17–.19 between halves (100+ players with 60+ shots each half), a bit
more than defense did in T17. But taking it away hurts at every share, in step: MOUSSA log-loss −0.5764 → −0.5805
(75%), −0.5969 (50%), −0.6252 (25%), −0.6548 (none); lineup r .066 → .065, .061, .051, .037; BONES the same.
Symmetric: −0.6135 (both 50%), −0.6108 (both 100%). The current setting, offense in full and defense on shot quality,
is the best tested. It is all of Memphis's edge: keeping half, Memphis 74.1 vs San Antonio 81.0 (Memphis 37% at home,
not 63%); keeping none, 64.6 vs 83.0. Spencer 16.3 → 10.4 → 4.4 per 36, Jerome 13.7 → 10.7 → 7.7, Castle 11.1 → 12.5.
Likely reason: the expected-points table doesn't know who's shooting, so a shooter's "luck" includes his real
shooting skill, which carries forward; opponents missing against a defense (T17) doesn't.
**Status.** Rejected. Memphis's projection rests on whether its shooting is real; across the league, trusting shooting
results has predicted better. Follow-up idea, **T23**: a shooter-aware expected value (each shot's expected points
adjusted by the shooter's own regressed accuracy from earlier games), so skill stays with the shooter and only the
rest is treated as luck.

### T23: Shooter-aware expected value (Nov 22)
**Basis.** T22's likely catch: the expected-points table doesn't know who's shooting, so "luck" includes real shooting
skill. Give each shot an expected value that knows the shooter, keep the skill with him, and treat only the rest as luck.
**Procedure.** Each shooter's points a shot above the table, twos and threes apart, from earlier games only, regressed
by K shots (`tune.shooterSkill`, rebuilt game by game in time order, so nothing peeks ahead). Checked the estimate on
the next shots, then the game backtest and lineup test with the shooter keeping his skill plus 0/25/50% of the
remaining luck, with and without crediting defenders against the shooter-aware value (`tune.skillDefense`).
**Result.** Past shooting does predict future shooting: regressed by about 250 shots, the estimate is well calibrated
(slope 0.83 at K 200, 1.47 at K 400) and trims the per-shot error slightly. But at this sample the regression leaves
little as skill. Spencer's threes are +0.58 points a shot above the table over 62 attempts, +0.12 of it as skill; Curry
+0.34 over 95, +0.09. So removing the rest behaves almost exactly like T22: keeping 50% of luck −0.5764 → −0.5947
(T22: −0.5969), 25% −0.6200, none −0.6484; lineup r .066 → .061, .052, .040; BONES the same. K 150 or 500 changes
nothing. Skill used only for defense: neutral (−0.5763).
**Status.** Rejected for now. Raw shooting results predict later games better than a shooter-skill model built from
them, which suggests a make also carries shot quality the table can't see (how open the shot was, who created it):
real value, not luck. **Re-run** mid-season, when each shooter's estimate rests on 300+ shots and the regression
leaves more of it as skill.

### T24: How much a missed shot should cost (Nov 24)
**Basis.** Jayson Tatum has the league's biggest gap between the two metrics: BONES 22.4 a game (#3), MOUSSA 11.0
(#73). Rebuilt play by play over his 15 games, about 7.4 of the 11.4 is missed shots and turnovers: MOUSSA charges
a missed field goal −2.3 (per 100) on average, BONES −1.3, because ESPN's win probability barely moves on a miss
while MOUSSA's model counts it as the ball given away (a make of 2 nets +0.86 points, a miss about −0.88, against an
average possession of 1.14). The other 4.0 is BONES's game floor (Tatum #1 in the league). The same split runs
league-wide: MOUSSA marks down volume shot-creators (Tatum, Acuff, Miller, Lillard, Quickley, Brunson, Trae Young)
and marks up efficient bigs (Diabaté, Sabonis, Clingan, Carter, Queta). Which charge is right?
**Procedure.** `tune.missCost` (1 = off): the share of a missed field goal's MOUSSA charge its shooter takes, the
rest dropped (not passed to anyone). Every game this season rebuilt from its play-by-play at 1.5, 1.25, 1.1, 1, 0.9,
0.8, 0.7, 0.55 (about BONES's charge), 0.4, 0.2 and 0, then the game backtest (180 graded games) and lineup test.
A rebuild at 1 reproduced the saved rows exactly. 90% ranges by bootstrapping games (2,000 resamples).
**Result.**

| Miss charge | Winners | Log-loss | Second half | Last third | Lineup r |
|---|---|---|---|---|---|
| 1.5 | 70.6% | −0.5852 | −0.6097 | −0.6639 | .052 |
| 1.25 | 71.1% | −0.5798 | −0.5997 | −0.6417 | .059 |
| 1.1 | 72.2% | −0.5801 | −0.5961 | −0.6297 | .062 |
| **1 (now)** | 72.2% | −0.5817 | −0.5952 | −0.6233 | .063 |
| 0.9 | 74.4% | −0.5844 | −0.5944 | −0.6188 | .064 |
| 0.8 | 75.0% | −0.5881 | −0.5952 | −0.6160 | .065 |
| 0.7 | 74.4% | −0.5925 | −0.5965 | −0.6140 | .065 |
| 0.55 (≈ BONES) | 72.2% | −0.6002 | −0.6000 | −0.6140 | .065 |
| 0.4 | 71.7% | −0.6085 | −0.6047 | −0.6163 | .063 |
| 0 | 65.6% | −0.6302 | −0.6202 | −0.6290 | .059 |

Against the current charge, per game: 0.55 −0.0184 [−0.0355, −0.0007] (better in 4% of resamples), 0.8 −0.0064
[−0.0144, +0.0020] (11%), 1.1 +0.0017 [−0.0028, +0.0060] (72%), 1.25 +0.0019 [−0.0087, +0.0127] (61%). Charging
misses as lightly as BONES does is worse beyond noise; a lighter charge picks a few more winners (75% at 0.8) but
with worse odds; a slightly heavier one is a hair better in log-loss, within noise. The measures disagree near 1:
the full-season log-loss leans heavier, the last third and the lineup test lean lighter (0.7–0.8).
**Status.** Kept as is (MOUSSA's full charge). Tatum's MOUSSA rating is what a full charge for his misses says; BONES's
lighter charge is a likely reason MOUSSA has predicted better. Follow-up idea: charge BONES's misses the same way
(it credits on ESPN's line, so this setting can't test it). **Re-run** in mid-December: move only if one side of 1
wins on log-loss beyond noise.

### T25: How often a shooter's misses come back (Nov 24)
**Basis.** The user's idea after T24: missed shots are volume players' big cost, but some players' misses come back
to their own team more often (and threes may differ), so they don't really give the ball away. A shooter's own
recovery rate could set how much of a possession each of his misses costs.
**Procedure.** 24,712 missed field goals this season (258 games) with the rebound that followed. Recovery rate by
shot cell (points, zone, shot family). Each shooter's rate against what his shots' cells predict, split by odd and
even games (83 shooters with 40+ misses in each half; 53 with 25+ missed threes); the same for teams.
**Result.** The offense gets back 32.8% of misses (threes 31.4%, twos 34.2%; rim layups 39%, putbacks 44%, blocked
shots 42%, mid-range jumpers 25%, corner and above-the-break threes 29–30%). Beyond shot type, a shooter's rate
doesn't repeat: r .03 (all misses), .01 (threes). A team's does: r .34 across 30 teams, which is who's on the
floor to chase the ball (and that rebounder already gets the credit). Across 46 shooters with 120+ misses the
spread beyond shot type is 4.3 points against 3.8 from chance alone, about 2 points of real difference, most of
it teammates. Tatum's teammates get back 30.4% against 27.9% expected (rates without his own rebounds).
Two side findings: MOUSSA prices every miss's loose ball at a 27% recovery (`OREB`), below the 32.8% measured, the
same for every shot; and the recovery rate does depend on shot type.
**Status.** A shooter's own rate: rejected, it's noise plus teammates. Proposed as **T26**: price each miss's loose
ball by its shot type's recovery rate (and check `OREB` against the measured rate), judged on the game backtest.

### T26: A miss priced by how often its shot type comes back (Nov 24)
**Basis.** T25: a shooter's own recovery rate is noise, but shot type isn't. Putbacks (someone is already in the paint
going for it), blocked shots (they go anywhere) and rim layups come back far more often than mid-range jumpers, and
threes more than middies (more room to crash). MOUSSA prices every miss's loose ball the same, at a 27% recovery
(`OREB`), below the 32.8% measured.
**Procedure.** `tune.missRecovery` (null = off): a function of the missed shot's cell (points, zone, family; blocked
shots their own cell) giving the share the offense gets back, which sets the loose ball's value, half a possession ×
(2·rate − 1). Rates from all 24,600 misses this season, pulled toward the league rate by 30 misses; deep heaves (61%,
an end-of-quarter artifact) set to the league rate. Four versions against the current flat 27%: **uniform** (flat at
the measured 32.8%), **cells** (each cell's own rate), **shape** (each cell's difference from the league, around the
current 27%: shot type alone, no change in level), **cells early** (rates from the first half of the season only, so
later games are out of sample). Every game rebuilt from its play-by-play; the base rebuild reproduced the saved rows.
**Result.** Rates: putbacks 43%, blocked 42%, rim layups 38%, floaters 32–34%, threes 29–30%, mid-range pull-ups 25–27%.

| Version | Winners | Log-loss | Second half | Last third | Lineup r | Change per game [90% range] |
|---|---|---|---|---|---|---|
| **Flat 27% (now)** | 72.2% | −0.5817 | −0.5952 | −0.6233 | .063 | |
| Uniform 32.8% | 73.9% | −0.5847 | −0.5929 | −0.6184 | .064 | −0.0030 [−0.0073, +0.0015] |
| Cells | 73.3% | −0.5845 | −0.5934 | −0.6215 | .063 | −0.0027 [−0.0062, +0.0008] |
| Shape only | 72.8% | −0.5820 | −0.5962 | −0.6272 | .062 | −0.0002 [−0.0030, +0.0027] |
| Cells, early rates | 73.9% | −0.5839 | −0.5925 | −0.6203 | .063 | −0.0022 [−0.0057, +0.0015] |

All within noise. Shot type alone (shape) changes nothing: players move 0.4 a game on average (Wembanyama 25.7 →
24.2, Gilgeous-Alexander 16.1 → 14.8, Tatum 11.0 → 9.9; rim misses get cheaper, but so does the offensive rebound
after them, and mid-range misses cost more). Raising the level (uniform, cells) makes every miss cheaper; like the
lighter charges in T24 it picks a few more winners and gives slightly worse odds over the season, though slightly
better in the second half (Tatum 11.0 → 12.5).
**Status.** Rejected for now: no version beats the flat 27% beyond noise. The flat price stays (T10 found the same
for the rebound side). **Re-run** with T24 in mid-December; the second half leaning toward the measured 32.8% is
worth watching.

### T27: The metrics against the betting market (Nov 25)
**Basis.** MOUSSA went 0-3 on Nov 24 and both best bets (Washington +351) lost. Is MOUSSA worse than the market,
and are its best bets (the biggest gaps from the price) where it's right or where it's blind?
**Procedure.** DraftKings' closing moneylines from each game's ESPN summary (`pickcenter`), margin removed, for the
183 games the backtest grades. Compared on winners and log-loss; a market + model blend fit on the first half and
tested on the second; and every bet the model priced positive (each side of each game), grouped by its expected
return, plus each night's single best bet, graded at the real prices.
**Result.** Market 127/183 (69.4%), log-loss −0.5842. MOUSSA 131/183, −0.5882 (level with it); BONES 116/183,
−0.6339. Second half alone: MOUSSA −0.6038, market −0.6380. Blending overfit: fit on the first half (market weight
1.45, MOUSSA 0.25) it scored −0.6848 on the second, worse than either alone; over the whole season the best blend
was about equal weights (−0.5722, in-sample). Bets by expected return:

| Expected return | MOUSSA | BONES |
|---|---|---|
| 0–20% | 74 bets, 42 won, −6% | 72 bets, 34 won, −12% |
| 20–50% | 47 bets, 26 won, **+37%** | 52 bets, 25 won, +29% |
| 50%+ | 34 bets, 10 won, **−15%** | 49 bets, 7 won, **−38%** |
| Nightly best bet | 25 nights, 9 won, +0.8 units | 25 nights, 4 won, −10.8 units |

The best bet is usually a 50%+ edge, the bucket that loses for both. Caveats: the backtest knows who sat (the market
does too at close), its slope is fit on the whole season, and these are small samples (MOUSSA's 34 big-edge bets).
Nov 24 itself: the market had Orlando 58% and Denver 71%, the same sides as MOUSSA; both lost by 18–19.
**Status.** Informational. Proposals: grade picks against the closing line, and test a best bet chosen after
pulling the model toward the market, or capped at a 50% edge (fit only on earlier nights).

### T28: Best-bet rules, out of sample (Nov 25)
**Basis.** T27: the nightly best bet is usually an edge of 50%+, the bucket that lost for both metrics.
**Procedure.** Each night predicted only from earlier nights (30+ graded games first, so 20 nights and 140 games):
the slope refit on earlier games, and a market + model blend weight chosen on earlier games. Rules for the
night's best bet, each graded at DraftKings' closing price: **now** (the biggest positive edge); **cap** at 50%,
30% or 20% (the biggest edge at or under it); **blend half** (the model pulled halfway to the market, in log-odds);
**blend rolling** (the weight earlier nights chose). 90% ranges by bootstrapping nights (profit) or games
(log-loss), 4,000 resamples.
**Result.**

| Rule | MOUSSA best bets | MOUSSA all positive bets | BONES best bets | BONES all positive bets |
|---|---|---|---|---|
| **Now** | 8/20, +1.8 units | 122, +9% | 3/20, −8.1 units | 131, +1% |
| Cap 50% | 13/20, **+11.2** | 97, +18% | 8/20, **+5.1** | 94, +16% |
| Cap 30% | 9/20, −4.8 | 81, +2% | 7/19, −1.0 | 69, +5% |
| Cap 20% | 14/20, +2.7 | 63, +9% | 10/18, +3.0 | 49, +6% |
| Blend half | 8/20, +1.8 | 101, +15% | 3/20, −8.1 | 123, −1% |
| Blend rolling | 7/18, +2.0 | 69, +10% | no bets | no bets |

Cap 50% against now, per night: MOUSSA +0.47 units [−0.10, +1.13] (better in 90% of resamples), BONES +0.66
[−0.11, +1.42] (92%). Within noise, and not monotone (30% is worse than both 50% and 20%). The 50% line also came from
T27 on these same games, so it hasn't been tested on games that weren't used to pick it. Blending doesn't change which
bet is biggest, so it picks the same best bet. As a probability it helps: log-loss per game against the model alone,
MOUSSA blend half +0.013 [−0.007, +0.033] (85%, within noise), BONES +0.038 [+0.017, +0.058] (beyond noise). The market
alone matches MOUSSA (0.000) and beats BONES (+0.051 [+0.011, +0.091]); earlier nights now give BONES a blend weight
of 0. In other words, BONES has shown no edge over the closing line.
**Status.** **Adopted** by the user's call (Nov 25), on probation: the Bone Zone's best bet skips edges over $50
(`EDGE_CAP` in js/bonezone.js), names the bigger edge it left out, and notes on BONES's card that it hasn't beaten the
closing line. Both the capped and the uncapped bet are tracked per metric from Nov 25 (`sb.bestBets`, in the
browser that opens the skull's forecast before tip-off). **Re-run** after 15 tracked nights: undo the cap if the
uncapped bets have done better on those nights.

### T29: Recency weighting (Nov 25)
**Basis.** MOUSSA went 18 of 33 against about 23 expected over Nov 21–24. Are teams and players changing faster than
a season-long rating follows?
**Procedure.** `opts.halfLife` (days, off by default) in the game backtest: before each game, every player's BONES
and minutes, and the league's, are scaled by 0.5^(days since the last game / half-life). Half-lives 90, 60, 40, 30,
21, 14 and 7 days, both metrics; log-loss for the season, the second half, the last third and the 56 games since Nov
17; 90% ranges by bootstrapping games.
**Result.** Nothing helps beyond noise, and the recent stretch gets worse the more weight recent games get:

| Half-life | MOUSSA log-loss | MOUSSA since Nov 17 | BONES log-loss | BONES since Nov 17 |
|---|---|---|---|---|
| **Off** | −0.5882 | −0.6372 | −0.6339 | −0.6735 |
| 60 days | −0.5877 | −0.6431 | −0.6334 | −0.6772 |
| 30 days | −0.5879 | −0.6490 | −0.6334 | −0.6804 |
| 14 days | −0.5901 | −0.6652 | −0.6346 | −0.6897 |
| 7 days | −0.5968 | −0.6919 | −0.6390 | −0.7027 |

Per game against off: 60 days +0.0005 [−0.0028, +0.0036], 7 days −0.0086 [−0.0306, +0.0141] (MOUSSA). The slump
isn't teams changing; recent form predicts worse than the whole season.
**Status.** Rejected. (`opts.halfLife` stays as a test setting.)

### T30: Day-to-day players and how minutes are averaged (Nov 25)
**Basis.** The model counts a day-to-day player as 30% likely out (`OUT_SHARE`). Tonight that's Wembanyama and Fox:
does the guess cut stars too much? The game backtest knows who sat, so it can't judge the guess itself.
**Procedure.** (1) Past injury reports: game summaries fetched after the fact carry today's list, not the pregame
one (players listed Out there played 32% of those games), and ESPN's per-player injury history came back empty, so
there's no record of past pregame statuses to grade. (2) Tonight's SA @ POR under each guess. (3) A second cut found
along the way, which the backtest can judge: a player's minutes are his average over the team's last 10 games,
counting a game he missed as a zero. `playedOnly` (off by default) averages over only the games he played, when he
played at least that share of them (0 = any).
**Result.** (2) Wembanyama's last 10 (26, 24, 25, 32, 21, 35, 34, 33, 32, 0) average 26 minutes with the missed game
as a zero, before the day-to-day cut. Portland's chance tonight: both playing MOUSSA 56% / BONES 67%; as listed
(30% each) 62% / 71%; both out 76% / 78%. The market says 43%.
(3)

| Minutes average | MOUSSA winners | MOUSSA log-loss | 2nd half | BONES winners | BONES log-loss | 2nd half |
|---|---|---|---|---|---|---|
| **Zeros counted (now)** | 131/183 | −0.5882 | −0.6038 | 116/183 | −0.6339 | −0.6453 |
| Played only (any) | 127/183 | −0.5791 | −0.5889 | 119/183 | −0.6269 | −0.6362 |
| Played only, 30%+ of games | 127/183 | −0.5853 | −0.5946 | 119/183 | −0.6316 | −0.6409 |
| Played only, 50%+ | 125/183 | −0.5886 | −0.6041 | 118/183 | −0.6336 | −0.6471 |
| Played only, 70%+ | 127/183 | −0.5919 | −0.6067 | 114/183 | −0.6358 | −0.6491 |

Played only (any), per game against now: MOUSSA +0.0090 [−0.0015, +0.0195] (better in 92%), BONES +0.0070
[−0.0012, +0.0145] (92%). Same direction for both metrics, in both halves, and steady across the thresholds (the
looser, the better). Within noise. MOUSSA picks 4 fewer winners with better odds.
**Status.** **Adopted** by the user's call (Nov 25), on probation like T20: minutes now average over games played
(`PLAYED_ONLY_DEFAULT = 0`; `opts.playedOnly: null` runs the old way). Both metrics' backtests move to the new
numbers (MOUSSA 127/183, −0.5791; BONES 119/183, −0.6269). Tonight Wembanyama is back to 29 usual minutes (Fox 27);
MOUSSA has Portland 63%. Day-to-day guess: the injury log started (`SB.bones.injuryLog`, each pregame report as the
picks lock); grade it with `SB.bones.injuryLog.grade(15)` (players who usually play 15+ minutes) in about two weeks.
**Re-run** mid-December with T20: undo played-only if counting zeros pulls ahead.
**Re-run, Dec 4 (the injury log).** `SB.bones.injuryLog.grade(15)`: 56 games logged Nov 25 – Dec 4, players who
usually play 15+ minutes, graded on the minutes they played.

| Listed | Players | Played | Usual minutes lost | Guess |
|---|---|---|---|---|
| Day-to-day | 50 | 34 (68%) | 30.1% | 30% |
| Out | 94 | 8 (8.5%) | 91.6% | 100% |

Day-to-day is right on the guess. Eight listed Out played real minutes (Reaves 36, Hart 35, G. Allen 26, Harper
24, Edey 22, D. Robinson 21, M. Robinson 20, Watford 18): the report changed after it was logged, or ESPN's list
lagged. **Status.** Day-to-day stays 30%. Out set to 92% (`OUT_SHARE.out = 0.92`, the user's call, Dec 4: the log's
91.6%); a player listed Out still counts as ruled out everywhere the model asks who's missing (`OUT_FULL`). **Re-run**
mid-December with more games.

### T31: Does MOUSSA prefer teams that win close to teams that win big? (Nov 26)
**Basis.** The user's theory after MOUSSA's 8-1 night: MOUSSA rewards teams that play hard and fast and don't blow
opponents out. The three best point differentials (San Antonio, Minnesota, Boston) seem less loved than teams below
them, though Memphis (also high) is loved.
**Procedure.** (1) Team MOUSSA a game minus its opponents' (new Standings column, MOUSSA/g) against point
differential and win percentage, 30 teams. (2) The pick model's own team rating at full health (each player's
MOUSSA a minute × projected minutes) against differential. (3) Whether the gaps carry: opponents' MOUSSA in the
first half of the season against the second half, and against how each team did against the pick model's
predictions in the second half.
**Result.** (1) MOUSSA/g follows differential closely: r .976 (win percentage .959). The theory doesn't hold at the
team level: San Antonio is #1 (+30.4), Minnesota #4. The biggest gaps from differential: Lakers +7.3, Magic +5.3
above; Raptors −10.1, Grizzlies −5.2, Celtics −4.9 below. (A first pass on raw team totals, not net of the opponent,
suggested the opposite; raw totals aren't zero-sum and mislead.) (2) The pick model is where the "darlings" are:
at full health r .87 with differential, and it rates Philadelphia (+15 points of win chance above its differential),
Denver (+12), the Lakers and Cleveland (+10) high, and Boston (−22), Golden State (−11), Minnesota (−10) and Dallas
(−8) low. Boston's gap is defense: its opponents earn 58 MOUSSA a game against a league average of 76 (61 in the
first half, 55 in the second), and player ratings credit defense only through shot quality, so that suppression
belongs to no Boston player. Minnesota (Gobert) is the same kind of team. (3) League-wide it doesn't carry yet:
opponents' MOUSSA repeats weakly between halves (r .07), and neither it nor own MOUSSA predicts second-half results
against the pick model (r .05).
**Status.** Informational. The theory's real version is "MOUSSA's player ratings miss team defense", which T17 and
T18 tested and rejected at this sample. Boston is the clearest case; re-run T17 and T18 with this angle in
mid-December. MOUSSA/g added to Standings.

### T32: Team defense credited to the players on it (Nov 26)
**Basis.** T31: the pick model rates Boston 22 points of win chance below its point differential, and the gap is
defense: Boston's opponents earn 58 MOUSSA a game against a league average of 76, and no Celtic is credited for it.
An early re-run of T17 and T18 aimed at exactly that.
**Procedure.** `opts.teamDefense` (a share; off by default) in the game backtest: after each game, each team's
players get that share of how far the opponents' total fell below the league's average team total so far, split by
minutes played (so it enters their rating to date like any other credit). Shares 10%, 25%, 50%, 75%, 100%, both
metrics, 192 graded games; 90% ranges by bootstrapping games.
**Result.**

| Share | MOUSSA winners | MOUSSA log-loss | 2nd half | Last third | Lineup r |
|---|---|---|---|---|---|
| **0 (now)** | 135/192 | −0.5777 | −0.5914 | −0.6263 | .062 |
| 10% | 138/192 | −0.5769 | −0.5926 | −0.6223 | .063 |
| 25% | 135/192 | −0.5776 | −0.5962 | −0.6207 | .065 |
| 50% | 131/192 | −0.5820 | −0.6046 | −0.6217 | .065 |
| 100% | 132/192 | −0.5945 | −0.6203 | −0.6301 | .065 |

Per game against 0: 10% +0.0008 [−0.0034, +0.0052], 50% −0.0043 [−0.0226, +0.0141], 100% −0.0168 [−0.0439,
+0.0109]. BONES the same shape (10% +0.0010, 100% −0.0049). The lineup test and the last third lean the other way,
slightly, at every share, within noise; the season and its second half get worse past 10%. Same as T17 and T18: a
team's defensive suppression doesn't carry from game to game well enough (opponents' MOUSSA between halves r .07,
T31) to help predict.
**Status.** Rejected for now (`opts.teamDefense` stays as a test setting). **Re-run** with T17 and T18 in
mid-December: what would change our mind is the second half improving, not just the lineup test.

### T33: MOUSSA V2, an outside review's proposals as a third metric (Nov 26)
**Basis.** An outside review of our write-up (Gemini, "The Missing Half of the Ledger", T33–T41 in its numbering)
argued that MOUSSA's two open problems, invisible team defense (Boston 22 points of win chance below its
differential) and rim-runners ranked over creators, come from the ledger itself: own-team MOUSSA averages +79 a
game (positive-sum rebounds and defense credited without a matching charge), non-steal turnovers forced by the
defense credit no one, shot-quality defense is paid at half, a flat 80/20 assist split under-pays playmakers on
easy shots, and per-minute ratings let pace and blowout leverage tilt a positive-mean stat. The user asked to see
all of it in action, as its own metric, and to test it on last season too.
**Procedure.** MOUSSA V2 (`SB.impact` version 3; the V3 block in `viewAt`, rows [8] [9] [10]): MOUSSA's
score-only swing and leverage weight, plus six credit changes (`SB.impact.V3.on`, each switchable) and two model
changes:
- **assist** (review's T39): the passer's share of a make = 20% + 0.6 × (shot_xPTS − average), 5%–50%.
- **late** (T40): a miss 21s+ into the possession (no shot clock in the feed) split 50% shooter, 50% the other four.
- **to** (T33): a turnover without a steal that the defense plausibly forced (shot clock, offensive foul or
  charge, 5/8 seconds, bad pass, lost ball) split 50% committer, 50% the five defenders. Travels, 3 seconds,
  double dribbles and backcourt stay on the committer.
- **shotD** (T34): on-court shot defense at 100% of (average − shot_xPTS), not 50%.
- **rim** (T35): plus 25% of (shot_xPTS − points scored) on rim shots only.
- **reb** (T36): zero-sum rebounding; the five on the other side are charged what a rebound gains.
- **Per possession** (T37): a rating is credit ÷ the possessions a player was on the floor for, each weighted by
  a point's worth then × the leverage weight; expressed in minutes at the league's average rate, so the pick
  model is unchanged otherwise.
- **Rest** (T41): a back-to-back logit, fit after the slope.

Backtested on this season (192 graded games) and on last season's regular season (1,213 games, 1,130 graded;
`SB.bones.pastSeason(2025)`, read into memory only, nothing saved), against MOUSSA; each change alone, then
together. 90% ranges by bootstrapping games.
**Result.** All changes off reproduces MOUSSA exactly. Log-loss change per game against MOUSSA (+ is better):

| Change | Last season (1,130) | This season (192) |
|---|---|---|
| Assist by difficulty | +0.0018 [+0.0005, +0.0031] | −0.0010 |
| Late-clock miss sharing | +0.0018 [+0.0008, +0.0028] | +0.0004 |
| Forced turnovers | +0.0011 [−0.0009, +0.0033] | **−0.0123 [−0.0214, −0.0027]** |
| Shot defense at 100% | +0.0036 [+0.0014, +0.0059] | −0.0007 |
| Rim-only results | +0.0021 [+0.0008, +0.0034] | 0.0000 |
| Zero-sum rebounding | +0.0032 [−0.0035, +0.0094] | −0.0126 [−0.0316, +0.0074] |
| Per possession alone | +0.0037 [−0.0035, +0.0105] | +0.0051 [−0.0132, +0.0241] |
| **MOUSSA V2, all of it** | **+0.0139 [+0.0038, +0.0230]** (99%) | **−0.0234 [−0.0509, +0.0034]** (8%) |

Last season: MOUSSA V2 69.1% of winners against MOUSSA's 67.3% (BONES 67.1%), log-loss −0.5952 against −0.6091,
lineup r .076 against .072. This season: 132/192 against 135, −0.6010 against −0.5777. The rest term fits to
almost nothing in both (−0.08 last season, −0.04 this; on MOUSSA, +0.0001 a game). The pick model's gap from point
differential (win chance against an average team): Boston −22 → −10, Golden State −11 → +5, Minnesota −10 → −4,
Philadelphia +15 → −1, Denver +12 → −3; its overall fit to differential r .872 → .852. Rankings shift partly the way
the review predicted: Tatum #62 → #32, Jokić #11 → #7, Sabonis #8 → #11, Kessler #10 → #14; Gobert #71 → #104
(zero-sum rebounding charges his teams' offensive-rebounds allowed).
Two of the review's premises didn't hold: the offensive-rebound clock "bug" was already fixed (an offensive
rebound resets the possession clock to 10 seconds in, the 14-second reset), and back-to-backs carry no fitted
value. Note on samples: the expected-points table is built from this season's first 205 games (through Nov 16), so last
season is out of sample for every shot-quality piece and this season mostly in sample. The larger, cleaner test is
last season's.
**Status.** **Built as its own metric**, MOUSSA V2, beside BONES and MOUSSA (settings toggle, rankings, drawers,
Standings, the Bone Zone's picks, check and best bet, the morning recap); MOUSSA itself is unchanged. The two
seasons disagree: 1,130 games say V2 is better beyond noise, 192 say worse within noise (forced turnovers worse
beyond noise this season). **Re-run** mid-December on both seasons; what would decide it is this season's half
agreeing with last season's.

### T34: Which turnovers MOUSSA V2 should credit to the defense (Nov 27)
**Basis.** T33: MOUSSA V2's forced-turnover credit was the one change worse beyond noise this season (−0.0123 a
game). What does its text match actually catch?
**Procedure.** Every turnover row this season by ESPN's type, and which ones the rule credited. Then four lists,
each alone (on MOUSSA) and inside MOUSSA V2, on both seasons: **old** (the T33 list); **fouls** (offensive fouls
and charges only, the ones the defense draws); **team** (shot-clock, 8- and 5-second violations, which the feed
files with no player, so the old rule never reached them: `toTeamRe`, the five defenders get the share); **fouls +
team**.
**Result.** Of about 3,000 turnovers the old rule credited this season, 1,642 were out of bounds (984 bad passes,
459 lost balls, 199 steps out), mostly unforced, and 1,280 offensive fouls and charges; the 409 shot-clock
violations were never credited (no player). Log-loss per game against MOUSSA:

| List | Alone, last season | Alone, this season | In MOUSSA V2, last season | In MOUSSA V2, this season |
|---|---|---|---|---|
| Old (T33) | +0.0011 [−0.0011, +0.0034] | −0.0123 [−0.0217, −0.0031] | +0.0138 | −0.0234 |
| Fouls | +0.0030 [+0.0016, +0.0043] | −0.0103 [−0.0160, −0.0048] | – | −0.0239 |
| Team | +0.0005 [+0.0001, +0.0009] | +0.0002 [−0.0016, +0.0020] | +0.0121 | −0.0151 |
| **Fouls + team** | **+0.0035 [+0.0021, +0.0048]** | −0.0101 [−0.0162, −0.0040] | **+0.0148 [+0.0048, +0.0241]** | −0.0238 |
| None (V2 without it) | | | +0.0112 | |

Fouls + team beats the old list on both seasons. The out-of-bounds turnovers weren't the problem; charges and
offensive fouls split the seasons (better beyond noise last season, worse beyond noise this one). The team
turnovers are neutral to slightly better on both.
**Status.** **Adopted for MOUSSA V2** (`V3.toRe` offensive fouls and charges, `V3.toTeamRe` shot clock and 8/5
seconds); MOUSSA unchanged. MOUSSA V2 on last season: +0.0148 a game against MOUSSA (Models page, read on
request: +0.0150 [+0.0057, +0.0248]). **Re-run** with T33 in mid-December: if this season keeps disagreeing on
charges, drop them and keep the team turnovers.

### T35: Who should pay for a lost rebound? (Nov 28)
**Basis.** T33/T31 follow-up: MOUSSA V2's zero-sum rebounding charges all five on the floor equally for every
rebound the other team gets, so wings and jump shooters who aren't expected to crash pay for their bigs (DeRozan,
Josh Green, Jaquez −1.3 to −2.2 per 36 against the average). The user's two ideas: (1) split the charge by how
likely each player was to get that kind of miss (shot type, distance, position); (2) don't charge a jump shooter
for the defense getting his miss.
**Procedure.** Every miss this season (26,951) with its rebound, lineups replayed from the substitutions; for
each side (the shooting team, the defense), shot zone (rim, paint, mid-range, three) and position (G, F, C; the
shooter on his own miss), how often a player on the floor got it. Then `V3.rebBlame`: **equal** (now), **shooter**
(equal, but a jump shooter pays nothing when the defense rebounds), **position** (each by his expected rate from
the table, `V3.rebTable`). Plus **no zero-sum** (V2 without it). Both seasons; last season is out of sample for the
table.
**Result.** Per player on the floor:

| Miss | Guard | Forward | Center | Shooter |
|---|---|---|---|---|
| Defense, mid-range | 10.0% | 15.0% | 21.7% | |
| Defense, three | 10.1% | 13.6% | 17.6% | |
| Offense, rim | 2.5% | 5.1% | 12.3% | 11.4% (non-jumper) |
| Offense, three | 3.7% | 5.9% | 8.8% | 1.3% (jumper) |

A jump shooter gets his own miss back 1.8% of the time, anything else 10.2%; 13.8% of misses go to a team
rebound. Log-loss per game against equal:

| Split | Last season (1,130) | This season (203) |
|---|---|---|
| Shooter exempt | +0.0013 [+0.0008, +0.0018] | −0.0003 [−0.0012, +0.0006] |
| By position | +0.0028 [−0.0005, +0.0062] | −0.0016 [−0.0079, +0.0047] |
| No zero-sum at all | +0.0022 [−0.0019, +0.0063] | **+0.0150 [+0.0012, +0.0280]** |

Against MOUSSA, last season: equal +0.0148, shooter +0.0161, position +0.0177, no zero-sum +0.0170.
**Status.** **Zero-sum rebounding dropped from MOUSSA V2** by the user's call (Nov 28): V2 is better without it on
both seasons. It stays a switch (`V3.on.reb`), with the position split as its default (`rebBlame: 'position'`, the
best split last season), so a fully zero-sum MOUSSA can be tested again. CACHE_VERSION 35 re-reads this season.
**Re-run** with T33 in mid-December: what would bring it back is zero-sum (by position) beating V2 without it on
both seasons.

### T36: Back-to-backs, split by travel (Nov 29)
**Basis.** The user, after Philadelphia lost by 38 at Houston on the second night of an away-to-away back-to-back
(MOUSSA's uncapped best bet at +411): do back-to-backs cost a team, and do the cases differ: home both nights,
away then home, home then away, away both nights? Today only MOUSSA V2 carries a back-to-back term (one flag, T41 in
T33's numbering), fit to about zero (−0.08 last season, +0.04 this one); MOUSSA has none.
**Procedure.** Each graded game of the backtest (last season 1,130, this season 208; each team's strength from who
actually played, as the backtest always does) with, for both teams: second night or not, yesterday's and today's
venue, third game in four nights, and days of rest (0, 1, 2, 3+). Each feature is a logit on top of the model's own
(home minus away), fit by penalized logistic regression on one season and scored on the other, for MOUSSA and
MOUSSA V2. Log-loss per game against no rest term, bootstrap 90% ranges.
**Result.** How second-night teams did against the model (MOUSSA V2; win %, actual minus expected, ±1 SE):

| Case | Last season | This season |
|---|---|---|
| Any second night | n405, −1.0 ± 2.4 | n67, +0.7 ± 6.0 |
| Home both nights | n120, −5.2 ± 4.5 | n21, −3.3 ± 10.7 |
| Away, then home | n76, +1.1 ± 5.6 | n14, +13.5 ± 13.1 |
| Home, then away | n75, −1.4 ± 5.7 | n9, +13.7 ± 16.3 |
| Away both nights | n134, +1.8 ± 4.2 | n23, −8.6 ± 10.2 |
| Third game in four nights | n598, −1.2 ± 2.0 | n103, +1.7 ± 4.8 |

Out of sample (log-loss per game against no rest term):

| Split | MOUSSA: last season's fit on this | this season's fit on last | V2: last on this | this on last |
|---|---|---|---|---|
| One flag | −0.0003 | −0.0004 | −0.0003 | −0.0002 |
| Four travel cases | −0.0004 | −0.0024 | −0.0003 | −0.0024 |
| Four cases + 3 in 4 | −0.0011 | −0.0034 | −0.0012 | −0.0035 |
| Days of rest | −0.0014 | −0.0012 | −0.0017 | −0.0007 |
| Flag + 3 in 4 | −0.0007 | −0.0011 | −0.0009 | −0.0011 |
| Home both nights only | −0.0002 | +0.0007 | +0.0002 | +0.0006 |

The only case with the same sign in both seasons is home both nights (−0.25 to −0.30 last season, −0.13 to −0.15
this one); alone it is worth under a thousandth of a game, within noise. Every richer split loses out of sample:
the cases flip between seasons.
**Why so little.** The backtest knows who played, so a star resting on the second night is already priced in.
What's left (tired legs) is small at this sample. The live picks only know the injury report, so a rest day
announced late is the part a back-to-back could still cost us. T30's injury log will show how often that happens.
**Status.** Rejected: no rest split for either MOUSSA. V2's one flag stays as it is (it fits near zero and
changes nothing). **Re-run** in mid-December with T33, on both seasons: what would change our mind is a split
that helps out of sample on both. Not tested: travel distance and time zones (needs arena locations).

### T37: Lead guards' absences (Nov 29)
**Basis.** The user's theory (Nov 28): MOUSSA under-credits lead guards like Cade Cunningham, because a first
option's misses cost him while his team collapses without him, value no play is credited with. If so, teams
without their lead guard should do worse than the model expects (it removes him and fills his minutes with
the players who played).
**Procedure.** Lead guard: each team's assist leader among guards (26+ minutes, under 6.5 rebounds and 4.5+
assists a game; last season 30+ games, this season 8+), 24 teams last season, 27 this one. For every graded
game in his time with the team: did he play, and how did the team do against the model's win chance? Controls:
each team's assist leader of any position, its leading rebounder, and its top scorer other than the playmaker.
**Result.** Win %, actual minus expected when the player sat (±1 SE):

| Player sitting | MOUSSA last season | V2 last season | This season (both) |
|---|---|---|---|
| Lead guard | n272, +0.1 ± 2.9 | n272, +1.1 ± 2.9 | n20, +4 to +5 ± 10.7 |
| Assist leader, any position | n329, −3.6 ± 2.6 | n329, −2.8 ± 2.6 | n23, +7.6 ± 10.0 |
| Top scorer (not the playmaker) | n426, −2.2 ± 2.3 | n426, −2.4 ± 2.3 | n41, −5 ± 7.5 |
| Leading rebounder | n296, −0.6 ± 2.8 | n296, 0.0 ± 2.8 | n31, +1 to +3 ± 8.6 |

Detroit without Cade Cunningham last season: 17 games, 1.2 wins better than the model expected.
**Status.** Rejected (informational). Teams without their lead guard do what the model says. If anything, missing
creators and scorers of any position cost a little more than predicted (about −3), and bigs don't. That's within
noise, and it points at the replacement minutes, not at guards. **Re-run** at season's end with T33: what would
change our mind is lead guards' absences costing 3+ points of win chance beyond the model on both seasons.

## Watch index

### I01: The NFL against the NBA and NHL at equal game states (Nov 23)
**Basis.** Nov 22's replay suggested close NFL games rate below close NBA games (second-half one-score NFL games averaged
37.9, NBA within 5 points 50.3) and lopsided ones above (NFL 17+ points 17.6, NBA 20+ 6.8): "NFL scoring left behind".
**Procedure.** Every live game scored every 2 minutes through five replayed days (Nov 1, 8, 15, 16, 22), through the
board's own model builder: 9,813 snapshots (NFL 4,565, NBA 2,461, NHL 1,757, college 1,030). Compared by the trailing
side's win chance (under 5%, 5-15%, 15-30%, 30-50%) and share of regulation played.
**Result.** At equal win chance and time left the NFL matches the NBA within about 3 points everywhere a game is live
(e.g. trailing 30-50%: first half NFL 34.5 / NBA 33.9; third quarter 41.5 / 44.4; early fourth 54.3 / 56.9; last 8%
68.2 / 68.5). The Nov 22 gap was a mix effect: a one-score NFL game is often less in doubt than its margin looks. The
real excess is decided games (trailing under 5%, second half): NFL 17.0, NBA 12.4, NHL 15.8. The "alive" fade is the
same (0.51 in each); the difference is big-performance credit, 3.5 index points in a decided NFL game against 1.1 in
the NBA. 21% of NFL snapshots carry a performance score of 0.7+ (NBA 1%, NHL 1%) and 34 of 49 NFL games reach 0.5 at
some point (NBA 20 of 35): 3 total TDs or 150 scrimmage yards scores 0.7, as much as an NBA 40-point night is 0.8.
**Status.** **Adopted** (Nov 23): NFL performance tiers recalibrated toward NBA rarity (`performanceNFL` in
`js/watch.js`): a passer's 3 TDs 0.7 → 0.4, 150 scrimmage yards 0.7 → 0.45, 125 → 0.3, 100 → 0.15, 300 passing
yards 0.35 → 0.2, 350 → 0.45, 4 passing TDs 0.8 → 0.7; new tiers for 5 passing TDs (1), 175 scrimmage yards (0.7) and a
back's or receiver's 3 TDs (0.7, still rare). Re-scored on the same 9,813 moments: NFL snapshots at 0.7+ 20.9% → 5.8%,
at 0.5+ 24% → 5.8% (NBA 11.7%, NHL 5.7%), games reaching 0.5 34 → 13 of 49. Index: decided second halves 17.0 → 16.1
(NHL 15.8, NBA 12.4), trailing 5-15% 33.3 → 31.7, 15-30% 39.9 → 38.8, 30-50% 47.8 → 46.7 (NBA 50.3); first halves move
less than a point. The decided-game drop is small because the "alive" fade already halves performance there; the rest
of the NFL's excess over the NBA is stars and small bonuses, and it now sits with the NHL. Raw snapshots kept in the
test browser (`localStorage['tmp.idx']` before, `['tmp.idx2']` after) to re-score further changes against.

### I02: Crunch time in overtime (Nov 24)
**Basis.** Nov 23: Phoenix led 120-117 with 25 seconds left in overtime at New Orleans and rated 41; a 4-point NFL
game with 10 minutes left (53) held the top spot. Crunch time only ran in regulation.
**Procedure.** Crunch time counts down to the end of the overtime period too (`otSec`: NBA and college basketball 300,
NFL 600; hockey and college football overtimes are sudden death, scored apart). Re-scored the overtime from the replay.
**Result.** OT 1:47, up 6: 35 → 50. OT 0:25, up 3: 41 → 61. Decided moments stay low (OT 0:43, up 5 at 98%: 29).
**Status.** **Adopted.**

### I03: Soccer pre-match index (Nov 24)
**Basis.** The first Champions League day rated matches on each club's record in the competition (4 games): Napoli at
Man City 25, PSV at Real Madrid 26, Betis at Benfica 13.
**Procedure.** Evenness from the betting odds (home / draw / away, margin removed); quality from each club's domestic
league table (points a game, shrunk, times a league weight), the competition record as the fallback.
**Result.** Today's nine now 15-38, ordered by how even and how good: Porto at Feyenoord 38 (29/26/45), Dortmund at
Arsenal 38 (66/20/14, Big match), Villa at Galatasaray 35; Napoli at City 22 (75/15/11), PSV at Real 26 (84/10/6).
**Status.** **Adopted.** Re-check after a few European nights: does the board's order match the matches worth watching?

### I04: Soccer finals against the other sports (Nov 25)
**Basis.** The first Champions League nights' finished matches rated far above the rest of the board: on Nov 24
Arsenal 1-1 Dortmund 81, City 2-2 Napoli 78 and four 1-0s at 54–60 all sat above every basketball and hockey game
(a 5-point college game 49, Boston's 15-point win 45). A final's index came from the final score alone, so a 1-0
settled in the 2nd minute rated the same as one won in stoppage time.
**Procedure.** 307 finished matches (Premier League, Champions League, La Liga, Serie A, Bundesliga, Oct 1 to Nov
24) against 78 NBA, NHL and NFL finals on five board days (Nov 15, 16, 22, 23, 24). New final closeness
(`finalClose`): each minute's margin score, weighted by (minute / full time)², averaged over the match, plus the
minute of the last goal that changed the result; a bonus when that came at 80'+ in a match ending level or by one.
The weights (`WATCH.final`: tension, quality, late bonus) fit so soccer's 25th/50th/75th/90th/97th percentiles
match the other sports'.
**Result.** Before: soccer finals 23/47/62/70/78 (median 13 higher; draws median 70, one-goal games 59, two-goal
25), against the others' 27/35/46/56/65. After (tension 0.36, quality 0.26, late bonus 10): 26/36/45/56/63.
Nov 24 now: City 2-2 Napoli (equalizer 86') 62, Arsenal 1-1 Dortmund 59, Bodø 1-0 LASK (90+2') 55, then the
college games at 49 and 48 and Boston-Washington and Vegas-Edmonton at 45, then Galatasaray 1-0 Villa (77') 44,
Feyenoord 0-1 Porto (2') 44, Como 1-0 AEK 43, Real 5-1 PSV (1-1 until 50') 42. Stoppage-time goals count as the
last minute (a first draft dropped them: Bodø's winner read as 0-0). Live and pre-match indexes are unchanged.
**Status.** **Adopted.** Re-check the live soccer index against the others the same way once a few weekends of
live readings can be compared.

**Dec 24 re-run (live readings).** 86 finished matches (50 Premier League, 36 Champions League; Nov 24 to Dec 23) rebuilt minute
by minute from their goals and cards, against 69 NHL and 126 NBA games at the same share of the game, stakes off. Median index:

| Share played | Soccer, one goal | Hockey, one goal | Soccer, level | Hockey, tied | Soccer, all | Hockey, all | NBA, all |
|---|---|---|---|---|---|---|---|
| 50% | 38 | 27 | 42 | 38 | 38 | 27 | 32 |
| 65% | 43 | 31 | 49 | 46 | 43 | 26 | 29 |
| 75% | 49 | 36 | 54 | 50 | 48 | 25 | 25 |
| 90% | 62 | 34 | 68 | 57 | 59 | 28 | 21 |
| 98% | 65 | 58 | 75 | 72 | 64 | 50 | 12 |

One-goal matches run 11 to 13 points over hockey's through three quarters, 28 over at the 81st minute. Level matches are 3 to 11
over. A one-goal weight of 0.5 instead of 0.78 gives about 28/31/36/47/48, on
hockey's through 75%, over it at 90% and under at 98%. Finals use the same table and are on scale now (24/35/44/57/66/75), so they would keep 0.78.
**Replay** (13 days, Nov 28 to Dec 23, all sports). The top spot moves off a one-goal match in 173 minutes, 139 of them to a level match.
With another sport live, soccer held the spot in 506 of 898 minutes, down from 540. Of 21 goals from the 75th minute on that tied a
match or won it, the match had the top spot just before in the same 7 either way.
**Status.** **Adopted** (the user's call, Dec 24): `WATCH.liveMargin` in js/soccer.js, one goal 0.5. Finals keep 0.78.

### I05: Playoff and title stakes in the index (Nov 29)
**Basis.** Games with a lot riding on them ranked low: Nov 29, Patriots–Chargers (25 points of playoff swing for New
England) sat at 6 and Raiders–Browns (40) at 20.
**Procedure.** The stakes' swing (js/stakes.js: each projection plays the game both ways in every run), both teams
added, as index points: 0.25 a percentage point. Your call, not a backtest: no cap (a Super Bowl or game 7 should
be able to reach the top on stakes alone), no fade in decided games (the rest of the index already follows the game),
no penalty for a game with nothing at stake; the playoff swing in the regular season, the title swing in the playoffs.
**Result.** Nov 29, 3 PM: Raiders–Browns 20 → 31 (45 points of swing as the early games finished), Patriots–Chargers
6 → 13, Seahawks–49ers +6, Giants–Colts (live) +6; NBA +0.3 to +2.5. A decided game keeps its bonus.
**Status.** **Adopted.** **Re-run** on replayed NFL Sundays (the week-start projection works for any past week): how
often the top spot changes and whether a decided high-stakes game ever holds it over a close one.

**Dec 26 re-run (trigger met).** Christmas night, LAR–SEA carried 25 stakes points (a win took Seattle's playoff chance from 42% to
92%, the Rams' from 3% to 52%). Down 10 with 1:58 left it rated 42, 25 of it stakes, and held the top spot over DEN–GS 21–26 in the
first quarter (41). Twelve nights with logged stakes (Dec 6 to 25, 5,247 minutes with two or more games live):

| Version | Top spot changes | What it does |
|---|---|---|
| Cap at 15 | 7 minutes | all LAR–SEA: 4 decided, 3 give a tied third quarter's spot to OKC–MIN's finish |
| Fade with the doubt | 37 | takes NE–KC off the top at 13–20 and 16–20 with 1:42 left; New England won 23–20 |
| **Fade only under a quarter of full doubt** | **16** | all decided games; the side ahead won every one |

The last was chosen after seeing the second. On eight nights not used to choose it (Dec 5 to 18, 3,194 minutes, 92 of 162 games with
logged stakes) it changes 6 minutes, all hockey games three goals apart in the third; no comeback lost.
**Status.** **Adopted** (the last version; the user's call, Dec 26): `STAKES.fadeBelow` in js/watch.js. Soccer keeps the full bonus.

### I06: Crunch time fades from 10%, not 5% (Dec 1)
**Basis.** Nov 30, OKC at BKN: down 8 at 2:15 (Brooklyn 2%) the game rated 30; a free throw made it 5 with 53
seconds left (5.4%) and it rated **75**, above every close finish of the night; a basket later, down 8 at 1.2%, it
rated 22. Within the margin late, the trailing side at 5%+ got the whole crunch floor, so a game all but over could
take the top spot for a possession.
**Procedure.** `CRUNCH.full` 0.05 → 0.10: the floor (and, through the same doubt curve, the alive factor that fades a
decided game's quality, stars and big lines) now fades from 10% down to nothing at 1%. Your call (an index setting,
like I05), checked on replays of Nov 28–30 (34, 24 and 15 games), minute by minute, before and after.
**Result.** OKC–BKN's peak 75 → 58. The top spot changed in 38 of 1,863 minutes, each from a nearly decided game to a
closer one: Nov 29, PHX down 5 at UTAH with 32 seconds left (64) → SEA–SF, 3 points with 3 minutes left (50); DEN
down 7 at TOR with 3:44 left → ORL–DET, 3 points with 1:46 left; Nov 30, LAL down 6 at HOU with 1:48 left → the
Panthers–Buccaneers third quarter. Other peaks moved 1–3 points (NYG–IND 61 → 58). No close finish lost its spot.
**Status.** **Adopted.** **Re-run** after a few nights: a real comeback (the trailing side at 5–10% that came back)
losing the top spot to a duller game.

### I07: Swings fade instead of dropping out (Dec 2)
**Basis.** Dec 1, MIN at ANA, 4–3 Minnesota in the 3rd: the index went 49 → 39 in 30 seconds with 4 minutes left and
nothing happening, just as the game reached its best stretch. The swings part (12% of the index) was the high-to-low
range of win probability over a hard window (the last 5 game minutes; football 7), so the go-ahead goal counted in
full until it was 5 minutes old, then vanished at once. Every big swing did this 5 minutes later.
**Procedure.** `SB.tape.swingRange` (js/engine.js), used by the basketball, hockey and football engines: a play
counts in full for 60% of the window, then fades to nothing at 140% (on average the same window); its distance from
the current win probability is scaled down as it ages. Your call (an index setting, like I05 and I06), checked on
replays of Nov 29–Dec 1 (24, 15 and 28 games), minute by minute, before and after.
**Result.** MIN–ANA, 11:26–11:33: 50, 50, 49, 49, 49, 49, **39**, 39 before; 48, 48, 45, 45, 45, 44, 43, 38 after.
The top spot changed in 37 of 1,514 minutes, nearly all between games within a point of each other (FLA–NYI 29 for
MEM–PHI 29, CAR–TB 44 for LAL–HOU 44). Drops of 8+ points in a minute: 40 → 42, 28 → 26, 48 → 43 (most are real:
a goal, a basket, a game being decided).
**Status.** **Adopted.** **Re-run** after a few nights: a game that just had a big swing losing the top spot to a
quiet one sooner than it should.

### I08: The NFL's pre-game closeness from the pick (Dec 2)
**Basis.** Before kickoff the index's tension (up to 0.4 of its 0.42 weight) is a guess at a close game, from how
similar the two records are. The NFL stat's pick says it directly: a 50% game is the likeliest close one. The Plan
page builds Sunday around these pre-game numbers.
**Procedure.** `SB.nflStat.runPre()`: every game from week 4 on, both seasons. Records as of that morning, scored the
index's way (wins plus 2 of each as a prior, the NFL's `recordPrior`); the pick from the weeks before (margin + QB,
N04/N07). Graded on how close the game turned out: its average leverage (1 − |2 × ESPN's win chance − 1| over every
snap: how long it stayed in doubt) and whether it ended within 8. Correlation of each guess's closeness (−gap) with
each, and the difference bootstrapped by game.
**Result.**

| Target | This season (130 games) | Last season (223 games) |
|---|---|---|
| Time in doubt: records / pick | .25 / **.42**, +0.16 [+0.04, +0.29] | .25 / **.35**, +0.11 [+0.01, +0.21] |
| Within 8 at the end: records / pick | .03 / .15, +0.12 [−0.02, +0.27] | .08 / .17, +0.08 [−0.02, +0.19] |

**Status.** **Adopted** (js/watch.js `PRE_PICK`): an NFL game with a pick takes its pre-game closeness from
|pick − 50%| on the records' 0.4 scale; others keep records. A "Toss-up" chip when the pick is within 6 points of
50%. Sunday Dec 6 at noon: JAX–CHI (50%) 37, ahead of SF–NYG 33; the Plan builds the day on JAX–CHI, CAR–MIN,
HOU–PIT. **Re-run** at the season's end.

### I09: A finish bonus outside the matchup terms (Dec 7)
**Basis.** Dec 6, 4 PM NFL window: PHI 38–39 ARI with 1:16 left rated 56–64, under BUF–NE (65–73) with 7–9 minutes
left. Crunch time lives inside tension (capped at 1, weight 0.42), so a finish gains only a few points on a close
mid-4th game, while quality, stars and stakes handed BUF–NE about 24 points (quality .84 vs .15, stars .44 vs 0,
stakes 6.9 vs 0.6).
**Procedure.** `crunchOf(g)` split out of `tension()` and exposed as `parts.crunch` (0 outside crunch time; up to
0.95 × doubt × nearness at the horn). A test switch `CRUNCH.bonus` adds bonus × crunch index points outside the
matchup, stars and stakes terms (default 0: no change). Replays with `SB.watch.rate` wrapped to capture every live
game's index and parts: Dec 6 5:46 PM to the end (519 snapshots with 2+ live games, 30×) and Dec 5 1:53 PM to 1 AM
(1,158 snapshots, 60×). Each bonus scored offline from the captured parts. A finish = crunch ≥ 0.7.
**Result.**

| Bonus | Dec 6: finish not on top (of 114) | Dec 6: top changed | Dec 5: finish not on top (of 145) | Dec 5: top changed |
|---|---|---|---|---|
| 0 | 32 | — | 1 | — |
| 5 | 21 | 16 | 0 | 1 |
| 10 | 17 | 39 | 0 | 6 |
| **15** | **11** | **50** | **0** | **8** |
| 20 | 8 | 58 | 0 | 8 |
| 25 | 6 | 64 | 0 | 9 |

Every distinct top change at 15 is a game in crunch time (most often its last 2 minutes) taking over from a mid-game
one: PHI–ARI over BUF–NE at the finish; NSH–STL 3–4 late over mid-game NBA; LAC–MIN 102–101 over a tied OTT–MTL second
period; OTT–MTL 2–1 late over SNF early; WPG–VGK 2–3 late over a tied COL–NYR. Two flips were between two finishes
(LAL–OKC 106–107 vs NCSU–TENN 76–76), both fair. The 11 left at 15 on Dec 6 are LAL–OKC's last minutes holding off
NCSU–TENN's (a finish under a finish with stars). At 20, SNF tied 10–10 in the 4th loses to BUF–SEA's last 2 minutes
in hockey, the first change that looks like a judgment call; at 25 finishes start reordering among themselves.
**Status.** **Adopted** at 15 (the user's call, Dec 7; js/watch.js `CRUNCH.bonus`, 0 turns it off). Re-run on
three nights (below): kept at 15 (the user's call, Dec 10). **Re-run** at the season's end.

**Re-run, night 1 (Dec 7, live at 15).** 6 PM to the end, 280 snapshots at 60×. Three finishes: CBJ–TB (2–2 into
overtime), CHA–TOR (Barnes's 54; 111–110 with ~3 minutes left), GS–NO (Curry's 47; 120–119). All three held the top
spot through every snapshot of their finish (25 of 25); at 0 they'd have lost 4, CHA 86–95 TOR mid-4th (Barnes chasing
50) over CBJ–TB tied in regulation's last 2 minutes. No near-decided finish took the top spot. Two more nights to go.

**Re-run, night 2 (Dec 8, replayed at 30× with the bonus set to 0 and added back).** 5:30 PM to the end, 1,027
snapshots with two or more games live, 68 with a finish (crunch ≥ 0.7). Both NBA Cup semifinals were one-sided (BOS
by 14, SA by 18), so the finishes were hockey and college: NSH–CGY 5–6, PHI–WPG 3–4, VGK–MTL 4–3, CHI–PIT 3–4, USC–USD
63–59, SEA–SJ 4–4 into overtime. At 15 every finish held the top spot (68 of 68); at 0, 8 were lost and at 5, 5 (those
read were NSH–CGY's last 2 minutes under UGA–DUKE tied mid-second-half, with the #3 and #13 prospects). One top change at 15 went to a game
not yet in a finish: NSH 5–6 CGY at crunch 0.66 (just under 2 minutes, one-goal) over UGA 43–44 DUKE by 54 to 53, fair.
No near-decided finish took the top spot. The afternoon's Champions League games aren't covered (soccer has its own
index; no crunch bonus) and ended before the first evening tip. One more night to go.

**Re-run, night 3 (Dec 9, replayed at 60×).** No NBA games (between the Cup semifinals and the final); six evening
games, all decided early (NJ 7–1, DAL 3–0, LA 6–3, WVU by 34, USU by 13, MSU by 10). 301 snapshots, no finish:
the closest was MSU 66–61 at MD with about 4 minutes left (crunch 0.67, index 81 with the bonus, the top game
throughout). Nothing to test. **Three nights in all:** with the bonus at 15 every finish held the top spot (25 of 25
and 68 of 68); at 0, 12 would have been lost. No finish that was all but decided took the top spot.

### I10: The recap's sport adjustment at the top (Dec 8)
**Basis.** Dec 7's recap had Curry (47 PTS) and Mikheyev (2 G) tied at exactly +48.4, and Barnes (54 PTS, +25.1)
below Darren Harris (24 PTS in a 20-point college win, +28.7). The morning read blamed the small-sport fallback
(under `ADJ_MIN` = 20 regulars: raw value minus the sport's average). That read was wrong: NCAAM had 20+ regulars that
night, so all four came from the rarity rule (js/ui.js `sportAdjusted`). The best of a 4-game sport is "0.125
better players per game" in either sport, so Curry and Mikheyev get the same quantile and the raw sliver orders them.
Harris (the best of 2 college games, 0.25) is rarer than Barnes (2nd of 4 NBA games, 0.375).
**Procedure.** Rankings' Players view, Nov 25 to Dec 7 (13 nights), each night's games and players captured as the
view rendered them; the recap's leagues only (no soccer). Scored with a copy of `sportAdjusted`. The rule's own goal is
top spots in proportion to each sport's games, so each sport's top-5 and top-10 count is compared with its share of
games. Variant: no small-sport fallback (`ADJ_MIN` 1, rarity for every sport).
**Result.**

| Top 5, 13 nights | NBA | NHL | NCAAM | NCAAF | NFL | χ² (4 df) |
|---|---|---|---|---|---|---|
| Expected by games | 16.8 | 20.4 | 15.5 | 5.8 | 6.5 | |
| Current (`ADJ_MIN` 20) | 15 | 24 | 12 | 5 | 9 | 2.69 |
| No fallback (`ADJ_MIN` 1) | 16 | 23 | 12 | 5 | 9 | 2.23 |

Top 10 is just as close (NBA 33 / 33.6, NHL 42 / 40.8, NCAAM 26 / 30.9, NCAAF 11 / 11.7, NFL 18 / 13). Both are well
within noise (p ≈ .6 to .7). The fallback fired on 4 nights (a 1-game NCAAM slate three times, a 2-game NBA slate once)
and moved one top-5 slot in 13 nights. Exact ties inside the top 5: 6 in 13 nights, always the best of sports with
the same number of games, ordered by raw value.
**Status.** **Informational; no change.** The rule does what it was built to do. The ties and the Harris-over-Barnes
order are its design (rarity by place, not by margin). Making it margin-aware at the top would be a judgment about what
the recap should reward, and nothing here can test it.

### I11: Non-regulars past their sport's best (Dec 11)
**Basis.** Dec 10's recap and Rankings had the one NFL game's Jacob Thomas (MIN, one interception: +17.4 raw, +74.1
sport-adjusted) and Andy Borregales (NE's kicker, 3 field goals in a loss: +11.0, +67.7) first and second, over Keyonte
George (26 PTS, 13 AST in a one-point win: +63.2, +57.5) on a night of 1 NFL and 13 NBA games. `sportAdjusted`
(js/ui.js) placed a player above his sport's best regular at the top of
everyone's scale plus his raw gap over that regular. A regular can't be past the regulars' best, so the rule only ever
fired for non-regulars (under the sport's median involvement: a cornerback, a kicker, a third-pair defenseman), and
it skipped the rarity rule: a 1-game sport's one big play went over a 13-game sport's best night.
**Procedure.** Rankings' Players view, Nov 28 to Dec 10 (13 nights, all sports, soccer included), each night's games
captured as the view rendered them, scored on BONES with the old rule (`opts.gap`) and the new one: a player past the
sport's best (or below its worst) counts as one more of its players, above (or below) all of them, q = (n + ½)/(n + 1)
(or ½/(n + 1)), and gets the rarity place that goes with it. The rule's goal is top spots in proportion to games
(I10's measure: top 5 against games' share, χ²), plus how often a non-regular makes the top 5.

| Top 5, 13 nights | NBA | NHL | NCAAM | Soccer | NCAAF | NFL | χ² |
|---|---|---|---|---|---|---|---|
| Expected (games' share) | 15.7 | 20.2 | 10.6 | 9.1 | 4.6 | 4.8 | |
| Old (raw gap) | 14 | 21 | 11 | 7 | 5 | 7 | 1.74 |
| New (rarity) | 14 | 24 | 11 | 7 | 5 | 4 | 1.55 |

Non-regulars in the top 5: 6 of 65 (old), 4 (new; each now the best of his sport by rarity, e.g. Nov 30's Del Bel
Belluz). The top 3 changed on two nights: Dec 10 (now George, Hutson, Young; Thomas and Borregales 13th and 14th at
+29.0, tied as the NFL's best and ordered by raw) and Dec 3 (an NFL defender's +0.1 raw out of first).
**Status.** **Adopted** (the user's call, Dec 11): closer to the rule's goal, within noise (as I10's were); the Dec 10
case is a mistake in the rule, not a judgment about what to reward. `opts.gap` keeps the old rule for tests. **Re-run**
after a few NFL Sundays (football's non-regulars are the most likely to be past their sport's best).

### I12: Hockey's overtime goals and the leverage divide (Dec 13)
**Basis.** Dec 12: Ryan Nugent-Hopkins scored the only goal of a 1–0 overtime win and was 13th among the night's NHL
players (+10.7 BONES; his share of the win-probability swing was 22.6, halved by the leverage divide). Lawson Crouse's
two early goals in a 7–1 win were first (+17.3, cut only from 18.1). BONES divides a swing by the square root of its
leverage, meant to be how much one score can move win probability then against a tied start; the code estimates that
as 4·wp·(1−wp)·√(game length / time left), the same in every sport. In overtime "time left" is what's left of the five
minutes, so the estimate runs from 3.5 to its cap of 8.
**Procedure.** Every NHL game Nov 29 to Dec 12 (99; 15 won by an overtime goal, 7 in a shootout), the same plays
re-weighted four ways. "Goal's worth" replaces the estimate with the engine's own answer: how much a goal either way
moves win probability at that score and time (two average teams, even strength), over the same at 0–0 at the start
(0.183). The game floor is 75% of each version's median game, as it was first set. Ranks are among that night's NHL players.

Leverage, estimate against a goal's worth. Tied: 1.22 / 1.19 after one period, 1.73 / 1.54 after two, 2.45 / 1.88
with 10:00 left, 3.46 / 2.15 with 5:00, 6.00 / 2.39 with 1:40; overtime 3.46 / 2.73 at the start, 6.00 / 2.73 with
1:40 left. Up one: 1.18 / 1.15 after two periods, 1.32 / 1.33 late. Up two or three: within 0.04 everywhere checked.

| Version | Overtime winner's scorer: median rank | in the top 5 (of 15) | median BONES | 2 goals in a 3+ goal game: median rank (34) | Positive BONES, median game: OT / won by 3+ | Odd–even games (398 skaters) |
|---|---|---|---|---|---|---|
| Current | 11 | 4 | +9.4 | 22 | 0.61 / 0.44 | .113 |
| Goal's worth | 5 | 8 | +13.4 | 25 | 0.67 / 0.41 | .111 |
| Exponent 0.35 | 6 | 7 | +11.8 | 25 | 0.64 / 0.41 | .111 |
| Exponent 0.25 | 5 | 9 | +14.2 | 27 | 0.68 / 0.41 | .108 |

Crouse stays first on Dec 12 in all four; Nugent-Hopkins goes 13th to 11th (goal's worth), 12th and 9th.
**Status.** **Open, the user's call; nothing changed.** The estimate is right for hockey except in tied games late and
in overtime, where it overstates a goal by up to 3x and so discounts the winner too much. Repeatability can't
separate the versions, so there is no backtest for it. If one is adopted, the goal's worth version fixes the estimate
and leaves the rest of the game as it is; the lower exponents lighten the divide for every play.

**Adopted (the user's call, Dec 22): goal's worth.** A fix to an estimate that was wrong for hockey, not a backtest win.
Every NHL game Nov 29 to Dec 21 (162; 33 won by an overtime goal):

| Version | Overtime winner's scorer: median rank | top 5 | first | median BONES | 2+ goals in a 3+ goal game: median rank (53) | Top-5 spots from overtime games (of 115) |
|---|---|---|---|---|---|---|
| Old estimate | 12 | 8 | 1 | +9.2 | 21 | 52 |
| Goal's worth | 6 | 14 | 6 | +12.5 | 21 | 59 |

Overtime winners aren't crowding out the rest: 14 of 115 top-5 spots. The game floor, still 75% of a median game, goes
from 0.35 to 0.36. `leverage` in js/engine-nhl.js; `SB.nhl.oldLeverage` brings the old estimate back for tests.

## Soccer

The soccer tests use 629 finished matches (Premier League, Champions League, La Liga, Serie A, Bundesliga, Ligue 1;
Aug 10 to Nov 24): ESPN's match summaries (commentary with shot spots, the pick center's DraftKings closing odds,
620 with odds). Each match is read at kickoff, 15', 30', 45', 60', 70', 80', 85' and 90' (everything before that
minute counts) and graded on the result after 90 minutes; log-loss is the three-way result's, averaged over the nine
readings. Odd and even match ids are the two halves. Run with `js/soccerwp.js` (it loads in a plain JavaScript shell).

### S01: Expected goals from the commentary (Nov 25)
**Basis.** The live win chances needed a measure of chances made; ESPN's commentary gives every shot a spot
(`fieldPositionX/Y`, toward the goal attacked) and words for how it came.
**Procedure.** Logistic regression on 17,751 non-penalty shots: distance (per 10 m) and the angle the goal mouth fills,
header, header × distance, cross, through ball, fast break, corner, set piece, direct free kick. Fit on even match ids,
graded on odd; then refit on all. Penalties 0.75 (131 of 175 scored).
**Result.** Out of sample −0.281 against −0.329 for one flat rate. All shots' xG adds to 1,894.8 against 1,894 goals.
Goal rates by phrase as a check: six-yard box or very close range (foot) 19–48%, centre of the box 18% (headers 7%),
side of the box 6%, outside the box 4%. Goals by quarter-hour: 239, 261, 298 (with first-half stoppage), 335, 317,
445 (with second-half stoppage): 42% first half, 58% second.
**Status.** **Adopted** for display (`xgOf`): the shot map, xG totals, the pressure strip, each player's xG.

### S02: What moves the live scoring rates (Nov 25)
**Basis.** From the kickoff rates (the odds), what else in the match should change the goals still to come?
**Procedure.** Score and clock alone, then one piece at a time: red cards (the side down a man 0.6–1×, its opponent
1–1.5×), a trailing side pushing (5–30%), a Dixon-Coles low-score tie adjustment, the halves' scoring shares, expected
stoppage, and the chances so far: each side's xG against what its rate said by now, shrunk by 1–20 goals of prior,
softened (square root) or not, with half-lives of 0, 10, 20 and 30 minutes (24 versions).
**Result.** Score and clock −0.6461. Red cards 0.8× / 1.3×: better on both halves (−0.6423 / −0.6482 against −0.6437
/ −0.6485). Trailing push 10%: better on both (−0.6431 / −0.6469). Together −0.6440. Halves at 0.87 / 1.13 better than
even (−0.6457); stoppage 2.5 / 5.5 about best. Dixon-Coles: none best. The chances so far: every one of the 24
versions worse overall, the best (half-life 10, prior 10, softened) level at −0.6461; they help a little at 85' and 90'
(−0.2593 → −0.2548) and hurt from 15' to 60'.
**Status.** **Adopted:** red cards, trailing push, halves, stoppage. **Rejected:** xG in the win chances (kept off,
`W.xg`; the settings stay for a re-run). **Re-run** with a full season of matches, and try late-match xG only.

### S03: Calibration and gain (Nov 25)
**Procedure.** The adopted model's readings after kickoff (4,960 readings, 14,880 chances) in ten bands; a bootstrap of
the per-match gain over score and clock (2,000 resamples).
**Result.** Predicted against happened: 2.8/2.6, 15.0/14.0, 24.9/24.9, 34.3/33.8, 44.7/46.3, 54.8/55.8, 65.2/63.0,
74.9/77.1, 85.0/87.3, 97.1/97.1. Draws 22.4% predicted, 21.8% happened (the odds' kickoff draw 23.8%, the fit 22.0%).
Gain +0.0021 a reading [−0.0003, +0.0046], better in 92% of resamples: within noise.
**Status.** **Adopted.**

### S04: Soccer BONES and xBONES (Nov 25)
**Basis.** Soccer players on Rankings and the top card, on the same idea as BONES: each action's win-probability
swing, credited to the players responsible, divided by the square root of its leverage.
**Procedure.** `SB.soccerWP.credit` over the 629 matches' commentary (the S01 set, kickoff rates from each match's
odds). Looked at the spread per match and per player, the best and worst single games and season totals, and the
keepers' net.
**Result.** First version: a keeper lost (1 − xG) × the swing for every goal, and nothing when the goal came before
his first named save (his name only came from saves). Keepers came out at −60 for three conceded, below a two-goal
scorer's +57, and still +56 a season at the median. Fixes: keepers answer only for shots on target, against how often
a shot on target with that xG goes in (logistic on 5,757 non-penalty shots on target: logit p = 1.45 + 1.02 · logit
xG; 0–3% xG on target scores 7%, 6–10% scores 26%, 20–35% scores 62%), and each side's keeper is known from the
start (the lineup's place 1, or the first save against that side). Now the keepers' net is +2.5 a match (saves +25.4,
goals conceded −22.9); per match +40 BONES and +43 xBONES (medians); a player-game's 90th percentile +11.8 BONES and
+6.8 xBONES, the 99th +28 and +22. Best single games: Sinayoko 2 G 2 A in Paris FC 4-3 Rennes +64.3 BONES (+37.3
xBONES); Zhegrova's two goals from 0.22 xG +49.4 BONES, +7.0 xBONES; nine-save 1-0 shutouts +65–69. Season leaders:
BONES Zabiri, Haaland, Sinayoko, Malen, Mbappé; xBONES Mbappé, then keepers (Valles, Mandas, Karius), Højlund.
**Status.** **Adopted** on probation. Not yet backtested: the soccer equivalent of the game backtest (does a team's
players' BONES or xBONES predict its next results beyond the odds?) needs more matches per club.

## Projection backtests

Set up Nov 29 (`js/projtest.js`), **not run yet**. Until they run, the NHL, college football, Premier League and
Champions League projections are untested (the NBA's uses the pick model, judged by the game backtest above). The
same rule applies: no change to a projection's model unless one of these backs it.

**How.** `SB.projTest.run(league, { season, at, variants, places })` in the console. A finished season (ESPN's
monthly scoreboards; NHL conferences and divisions from that season's standings) is cut at each date in `at`: the
table that morning is rebuilt from the results before it, the matches after it are the fixtures left, and the
projection's own `simulate()` runs on them. Graded against how the season ended:
- **Points:** mean absolute error of projected against final points, beside the naive pace (points a game so far ×
  games in a season).
- **Each yes/no** (Premier League: title, Champions League places (pass `places: 5` for 2024-25), relegation; NHL:
  playoffs, division, Cup): Brier score and log-loss (chances clipped to 0.5–99.5%), beside the naive guess (1 if
  the team holds the spot that morning; the Cup, 1/32 each), and calibration in ten bands.
- **Variants** (`variants: { name: opts }`, the first is the reference): each is passed to `simulate()` (`shrink`,
  `homeEdge` / `homeIce`, or `ratings`). The report gives each one's paired Brier difference from the first with a
  90% bootstrap range (teams resampled within each date).

**First tests to run** (when we take up the other sports):
| # | Question | Run |
|---|---|---|
| P01 | Does the Premier League projection beat the naive pace and table, and is it calibrated? | `run('eng.1', { season: 2025, at: [Oct 1, Nov 1, Dec 1, Jan 1, Feb 1, Mar 1] })`, and 2024 with `places: 5` |
| P02 | The same for the NHL | `run('nhl', { season: 2026, at: [Nov 1 … Mar 1] })`, and 2025 |
| P03 | Shots instead of goals: do ratings from shots on target (soccer) or shots on goal (NHL) predict the rest of the season better, mostly early? | `variants: { goals: {}, shots: { ratings: SB.projTest.fromStat(league, 'shotsOnTarget' or 'sog') } }` |
| P04 | The shrink: is 8 matches (soccer) / 40 games (NHL) right? | `variants: { s4: { shrink: 4 }, s8: {}, s16: { shrink: 16 } }` (NHL: 20 / 40 / 80) |

Known gaps: the rebuilt tables ignore points deductions; ESPN's scoreboard score for an NHL shootout includes the
shootout goal, so the loader takes it back out; postponed matches count where ESPN finally lists them.

## NFL predictive stat

Started Nov 30 (`js/nflstat.js`): a football-only model built through backtests, apart from BONES (the
universal big-moments stat). Each sport gets its own predictive stat this way; the NBA's is MOUSSA. Week 13
(Dec 3–7) is its first live test. Run it in the console: `await SB.nflStat.run({ variants })`. Both seasons
load in memory only (this season's weeks 1–12, 178 games; last season's 272), about 40 seconds.

### N01: Expected points from ESPN's plays (Nov 30)
**Basis.** A predictive football stat starts from expected points (EP): what a down, distance and field position
are worth, so each snap gets an EPA (expected points added). ESPN's play-by-play has all three on every snap.
**Procedure.** Every snap with a down, against the next score in the same half from the offense's side
(touchdown 7, field goal 3, safety −2, the other team's negative, none 0), snaps with under 2 minutes left in a
half left out of the fit. A smooth surface: per down, piecewise linear in yards to the end zone (knots every 10),
plus the log of the distance to gain and a goal-to-go flag, least squares with a small ridge. Each season is graded
with the other season's surface.
**Two feed problems found and fixed.** (1) ESPN's row carries the score *after* the play, and the extra point is
often booked a row later; the try is folded into its touchdown (7). (2) On punts and field goals, ESPN's
`yardsToEndzone` counts from the home team's goal line whoever has the ball, which handed home offenses phantom
yards (7.4 a snap against the away side's 5.1) and home teams 8 points of fake home edge. Field position is now
read from the play's own "SEA 49".
**Result.** Last season's surface, 34,085 snaps: 1st & 10 at your own 25 is worth +1.1, at midfield +2.9, at their
25 +4.3, at their 10 +5.6; 1st & 10 at your own 1 −0.8. About 0.3–0.9 above the public models' midfield values
(scoring is up, and the end-of-half snaps that pull EP down are out of the fit). Mean EPA a run or pass +0.01
(home +0.03, away −0.01, about the real home edge); a game's net EPA follows its final margin at r .935.
**Status.** **Built** (the base for N02 and the player layer).

### N02: Team EPA ratings against point margin and the spread (Nov 30)
**Basis.** The public football analytics consensus: EPA per play predicts future games better than points,
especially early in a season. The bar to beat is our own margin ratings (`SB.proj.marginRatings`, what the NFL
standings project with); the market bar is the closing spread.
**Procedure.** Week by week from week 4, each game predicted only from the season's earlier weeks (both seasons).
A team's rating: the margin solver (ridge 3, home edge fit alongside) on each game's net EPA (home offense's EPA on
runs and passes minus the away offense's). Win chance logistic in the rating gap, its scale fit on the *other*
season. Variants: garbage time out (win chance outside 10–90%), each snap's EPA capped at ±3, turnovers at half
weight, runs at half weight, offense and defense rated apart (defense at full or 0.6 weight), ridge 6, and half
margin, half EPA. Log-loss per game against margin, bootstrap 90% ranges. The spread: ESPN's last listed line
(this season every game; last season 92 of 272).
**Result.**

| Model | This season (129 games) | Last season (223) |
|---|---|---|
| Point margin | −0.6191 (72.9% right) | −0.6581 (61.4%) |
| Net EPA | −0.0063 [−0.0206, +0.0085] | −0.0109 [−0.0248, +0.0030] |
| Turnovers at half | −0.0026 [−0.0181, +0.0132] | −0.0061 [−0.0212, +0.0101] |
| Runs at half | −0.0031 [−0.0192, +0.0138] | −0.0095 [−0.0261, +0.0067] |
| EPA capped ±3 | −0.0049 | −0.0086 |
| Offense/defense apart | −0.0063 | −0.0109 |
| Defense at 0.6 | −0.0108 | **−0.0195 [−0.0337, −0.0051]** |
| Garbage time out | **−0.0482 [−0.0808, −0.0158]** | −0.0169 |
| Ridge 6 | −0.0138 | −0.0138 |
| Half margin, half EPA | −0.0018 [−0.0106, +0.0072] | −0.0084 [−0.0175, 0.0000] |
| Closing spread | **+0.0313 [−0.0023, +0.0637]** | +0.0387 [−0.0132, +0.0916] (92) |

The same with each season's own scale, by stretch: weeks 4–9 a dead heat (turnovers at half and runs at half
+0.0005 to +0.0015 this season, the reverse last season); weeks 10 on, margin ahead of every EPA version by
0.003–0.013. The spread is ahead everywhere, by about 0.025–0.03 a game.
**Status.** **Rejected as the team rating:** no EPA version beats point margin on either season; defense-light and
garbage-time filtering hurt. Margin stays the base. What the market knows that margin doesn't is the next
question: N03 (preseason ratings from last season, for weeks 1–6) and N04 (the quarterback: a team's rating
moved by who starts at QB, the first player layer). **Re-run** with N03/N04 and at the season's end (a fuller
season makes the late-season comparison fairer).

### N04: The quarterback layer (Nov 30)
**Basis.** N02 left the spread about 0.03 a game ahead of point margin. The likeliest thing the market sees and
margin can't: who starts at quarterback. A team's margin is built with its earlier starters; when today's starter
is better or worse, the rating should move. The first player layer for football (MOUSSA's idea: a team is the sum
of who plays).
**Procedure.** The passer on every dropback (passes, sacks, scrambles) read from the play text ("T.Lawrence pass
…", also after "reported in as eligible."), 99.9% of dropbacks named. A game's starter: its passer with the most
dropbacks. Each passer's value: his EPA a dropback from every game before the one predicted (this season, plus the
season before at half weight), shrunk by 200 dropbacks toward a backup's level. The team's adjustment: today's
starter's value minus the average value of its starters in its earlier games this season, times 35 dropbacks
(points), added to the margin gap. Today's starter is the one who played (the backtest knows; live picks will
need the depth chart and injury report). Both seasons as in N02; last season's QB history from 2024 (272 games).
The backup level was measured, not fit: passers with under 300 dropbacks in a season played 0.09–0.22 EPA a
dropback below the league (2024: −0.12 to −0.15; 2025: −0.12 to −0.22; 2026: −0.09 to −0.22), so −0.2.
**Result.** Log-loss per game against margin (90% ranges); a QB change moved 49 of this season's 129 games and 89 of
last season's 223:

| Setting | This season | Last season |
|---|---|---|
| Backup at average − 0.1 | +0.0110 [−0.0055, +0.0265] | **+0.0242 [+0.0049, +0.0446]** |
| **Backup at − 0.2 (adopted)** | +0.0168 [−0.0040, +0.0366] | **+0.0334 [+0.0103, +0.0556]** |
| Backup at league average | +0.0032 | +0.0107 |
| − 0.3 / − 0.4 (×1) | +0.0190 / +0.0197 | +0.0393 / +0.0441 |
| Half weight (×0.5) / ×1.5 | +0.0087 / +0.0092 | +0.0123 / +0.0289 |
| Shrink 100 / 400 dropbacks | +0.0090 / +0.0109 | +0.0216 / +0.0226 |

Against the closing spread (same games): this season −0.0060 [−0.0369, +0.0240], last season +0.0358 [−0.0038,
+0.0766] (92 games): level with the market. Accuracy 69.8% / 66.8% (margin 72.9% / 61.4%). The biggest moves this
season: week 10, T. DeVito at J. Goff (home 52% → 76%; home won 35–10); week 10, D. Lock at F. Mendoza (home
36% → 19%; home lost 21–13); week 12, T. DeVito at D. Uiagalelei (home 33% → 56%; home lost 35–10).
A deeper backup level keeps improving both seasons (−0.4: +0.020 / +0.044), but beyond what was measured; that's
likely a team in a bad way when its backup plays (an injury rarely comes alone), and is left for a re-run.
**Status.** **Adopted** as the NFL stat's base: margin + QB (`model: 'qb'`, backup −0.2, shrink 200, ×1, 35
dropbacks). Every setting helps on both seasons, beyond noise last season. Next: N05, the live version (today's
starter from ESPN's depth chart and injury report) to lock week 13's picks; N03 (preseason ratings) after.
**Re-run** at the season's end, and the backup level once there's a third season to measure it on.

### N05: Live NFL picks, locked at kickoff (Nov 30)
**Basis.** N04's backtest knows who started. Live picks have to name the starter before kickoff, and be graded only
as they stood then (the rule MOUSSA's picks follow).
**Procedure.** `SB.nflStat.live` (the NFL standings page; the app's loop on NFL game days): this season's margin
ratings and passers' dropbacks, two pieces fixed from the finished 2025 season (the expected-points surface and
each passer's 2025 EPA and dropbacks, at half weight), today's starter from ESPN's depth chart (core API) as the
first QB the game's injury report doesn't list out, doubtful, on IR or suspended (questionable plays). Win chance
logistic in the gap, scale 7.75 (both seasons' week-by-week predictions pooled). The market: the game summary's
moneylines with the bookmaker's margin taken out. Refreshed every 3 hours, every 30 minutes in the 6 before a
kickoff, every 10 in the last hour; each pick locks at its kickoff (localStorage `sb.nflPicks`) and settles at the
final. Passer names are put in one spelling (first initial, last name: "J.J. McCarthy" and "J.McCarthy" are one
player; "Jr." dropped); N04 re-run with it: +0.0167 / +0.0332, unchanged.
**First read (Nov 30, 7:50 AM).** Week 13, model against the market's chance for the home side: KC @ LAR 45/48,
DET @ ATL 33/34, JAX @ CHI 49/62, CIN @ CLE 15/23, WSH @ TEN 29/30, GB @ NO 39/29, SF @ NYG 26/31, LAC @ TB 77/74,
MIA @ DEN 84/89, PHI @ ARI 29/39, CAR @ MIN 75/69, BUF @ NE 13/19, HOU @ PIT 44/41, DAL @ SEA 58/72. New starters
against each team's last: S. Sanders (CLE), B. Purdy (SF), J. Herbert (LAC), C. Beck (ARI).
**Status.** **Built.** Graded the Tuesday after week 13 (Dec 8): record, log-loss against the market's
chances on the same games, and which side of the market each disagreement landed on. One week is 14 games, so
it's a first look, not a verdict; the season's remaining weeks are the test.

**Week 13 grade (Dec 8).** The 14 locked picks of week 13 (Thursday's KC at LAR through Monday's DAL at SEA), each
against the market's no-vig chance at the same lock, from the shared ledger (`ledger` branch, `sb.nflPicks`). The
one week-12 pick (CAR at TB, locked before the week-13 start, lost) is left out of the weekly table.

| Week | Games | Picks right | Market's favorite right | Log-loss, ours / market | Ours against the market (90%) | Brier, ours / market |
|---|---|---|---|---|---|---|
| 13 | 14 | 8–6 | 9–5 | 0.791 / 0.647 | **−0.144 [−0.242, −0.058]** | .278 / .229 |
| To date | 14 | 8–6 | 9–5 | 0.791 / 0.647 | −0.144 | .278 / .229 |

Six games had us 5+ points off the market (CIN at CLE, JAX at CHI, WSH at TEN, MIA at DEN, BUF at NE, DAL at SEA); the
market was closer on all six. The split (week-12 margin ratings, the QB layer as what's left at scale 7.75): margin
alone would have scored 0.677 (−0.030 against the market). On the 5 games the QB layer moved 3+ points, ours 0.995,
margin alone 0.769, market 0.738; on the other 9, 0.678 / 0.625 / 0.597. The two lost 86–88% calls were QB reads:
CIN at CLE (margin 24.6% for Cleveland, the market 24.0%; the QB layer took 5.8 points more for S. Sanders, 13.3%) and
BUF at NE (margin 31.4%, market 21.4%; −9.7 points for T. DeVito, 11.6%; Patriots won 26–24). With week 13 in, the
backtest's QB layer against margin falls on 2026 from +0.0204 to +0.0105 a game (2025 still +0.037).
**Reading.** The re-run trigger ("falling well behind the market") is hit on one week, beyond noise. No change: one
week of 14 games, the QB layer still ahead of margin on both seasons' backtests, and the user's read (Dec 7) that
a week holds bad nights and cold streaks the model doesn't see. Watched weekly: the QB-moved games apart, and whether
the gap holds as weeks add up.

### N06: The quarterback layer weeks ahead, for the season projection (Nov 30)
**Basis.** The Standings › NFL projection played every game left on point margin alone, while the picks (N04/N05)
move each team by its quarterback. N04 graded one week ahead knowing who started; a season projection has to name a
starter for every game left, weeks before it.
**Procedure.** `SB.nflStat.runAhead()`: both seasons as in N04 (EP fit on the other season, QB history from the season
before at half weight). Each week W from 4 on is a cut: margin ratings and passers' history from the weeks before it,
and every game from W to the season's end predicted. Starters for those games: **latest** (each team's last starter
before W, for every game), **usual** (its most starts so far), **next + latest / next + usual** (the one who did
start in the team's game of week W, standing in for the depth chart, then latest or usual after), and **oracle**
(who did start, every game: the ceiling). Each variant's logistic scale fit on the other season at the same horizon;
log-loss a game against margin, bootstrapped by game (a game is predicted from several cuts).
**Result.** Against margin (90% ranges):

| Starter | This season (639 rows, 129 games) | Last season (1,819 rows, 223 games) |
|---|---|---|
| Latest, every game | −0.0076 [−0.0157, +0.0006] | +0.0007 [−0.0123, +0.0125] |
| Usual, every game | −0.0060 [−0.0116, −0.0001] | +0.0015 [−0.0079, +0.0108] |
| Next + latest | −0.0045 [−0.0126, +0.0032] | +0.0039 [−0.0083, +0.0165] |
| **Next + usual (adopted)** | **−0.0006 [−0.0063, +0.0051]** | **+0.0058 [−0.0030, +0.0149]** |
| Oracle | +0.0271 [−0.0026, +0.0548] | **+0.0614 [+0.0241, +0.0967]** |

By horizon, next + usual: 1 week ahead +0.0167 / +0.0332 (N04's gain), 2–4 weeks −0.0056 / −0.0030, 5–9 weeks
−0.0056 / −0.0027. Latest after the next game is worst far out this season (5–9 weeks −0.0155 [−0.0243, −0.0074]):
a backup who started last week usually isn't starting in five weeks. The oracle gains at every horizon (+0.03 to
+0.09 last season): the quarterback matters as much far ahead; who it will be is the hard part.
**Status.** **Adopted** in the projection (the user's call: keep the layer in while other positions join, then
tune): each team's next game has the starter the picks name (depth chart and injury report); every game after it,
and the playoffs, its usual starter, unless he's on IR, PUP or suspended (then the named one). The depth chart's
first QB was tried live as "usual" and dropped: ESPN moves a backup up for a short injury too (the Patriots'
backup for the rest of the season). Known miss: a benching (the Raiders' rookie over K. Cousins) reverts to the
benched starter until the new one has the most starts. Scale 7.75 (the picks'). Overall it's level with margin, ahead
for the next game; the projection's playoff chances weren't graded (two seasons of 32 teams is too few to split).
**Re-run** at the season's end; a better "who starts in N weeks" (injury length, benchings) is where the gain is.

### N07: Garbage time and planned starters in the QB rating (Dec 1)
**Basis.** Two built-in assumptions of N04's QB rating, raised in the Dec 1 review: (a) every dropback counts the
same, so a quarterback chasing a 38–20 game (B. Mayfield, 54 dropbacks on Nov 30) is graded on throws the defense
is happy to give up; N02 found filtering garbage time hurt *team* ratings, but never tested it for passers. (b) Any
passer with little history is pulled toward a backup's level (league − 0.2), including a team's planned starter
(a rookie or newcomer who started its first game), who may be better than a backup.
**Procedure.** (a) `gw`: dropbacks with the offense's win chance under 10% or over 90% count gw of a dropback (0,
0.25, 0.5) in each passer's history, this season and the season before. (b) First a measurement: every passer who
started a game, split by planned (started his team's first game of the season) or replacement, and new (under 100
dropbacks the season before) or veteran; EPA a dropback against the league. Then `plannedShift`: a team's planned
starter shrinks toward league + plannedShift (0 or −0.1) instead of league − 0.2; everyone else as before. Both
seasons as in N04 (EP from the other season, QB history from the season before), log-loss a game against N04.
**Measurement.** EPA a dropback against the league:

| Starters | 2026 (prior 2025) | 2025 (prior 2024) |
|---|---|---|
| Planned, new | −0.04 (4 QBs, 798 db: Lock, Rush, Watson, Willis) | −0.20 (2 QBs, 913 db: Ward, McCarthy) |
| Planned, veteran | +0.04 (28 QBs) | +0.06 (30 QBs) |
| Replacement, new | −0.21 (18 QBs, 1,322 db) | −0.18 (24 QBs, 3,213 db) |
| Replacement, veteran | −0.08 (7 QBs) | −0.02 (9 QBs) |

Replacements new to starting play at the backup level N04 assumed; planned new starters, about −0.13 combined, on
six players.
**Result.** Log-loss a game against N04 (90% ranges):

| Setting | This season (129) | Last season (223) |
|---|---|---|
| Garbage time at 0 | −0.0003 [−0.0065, +0.0063] | −0.0035 [−0.0097, +0.0030] |
| Garbage time at 0.25 | −0.0001 | −0.0021 |
| Garbage time at 0.5 | 0.0000 [−0.0028, +0.0030] | −0.0011 [−0.0039, +0.0020] |
| Planned starter at league | +0.0054 [−0.0028, +0.0134] | +0.0072 [−0.0021, +0.0168] |
| **Planned starter at league − 0.1** | **+0.0038 [−0.0006, +0.0081]** | **+0.0035 [−0.0016, +0.0083]** |
| Both (0.5, −0.1) | +0.0039 | +0.0029 |

Against margin, the planned prior at −0.1: +0.0204 / +0.0367 (N04: +0.0167 / +0.0332).
**Status.** Garbage time **rejected**: a passer's trailing throws carry as much about him as any. Planned starter:
better on both seasons at both settings, each within noise; −0.1 is the measured level (−0.13 on six players),
league average the better backtest but beyond what was measured (the N04 rule). **Adopted at −0.1** (the user's
call, Dec 1): `PLANNED_SHIFT` in js/nflstat.js, used wherever the QB layer is (the picks, the season projection and
If QB sits, Focus mode's QB rating, Rankings › NFL QBs); a team's planned starter is the first of its starters this
season. Re-checked after the change: +0.0204 / +0.0367 against margin. Week 13's picks moved 1–3 points where a
team starts a replacement (CIN @ CLE 15% → 13% for Cleveland, BUF @ NE 13% → 12%, HOU @ PIT 44% → 41%). **Re-run**
at the season's end.

### N08: Short weeks, long rest and byes (Dec 2)
**Basis.** Week 13 opens on a Thursday (KC at LAR), and the NBA's rest test (T36) found little once availability was
known; does the NFL stat (margin + quarterback, N04/N07) miss anything about rest?
**Procedure.** Each team's days since its previous game, by sports day: short (5 or fewer: a Thursday after a
Sunday), normal (6–8), long (9–12: a Sunday after a Thursday), bye (13+). Against the adopted model's week-by-week
predictions (both seasons as in N04: each week from the weeks before, scale fit on the other season): how teams did
against the model's win chance by rest, then a points term for each rest difference (home minus away: bye, long,
short, and either "rested" = bye or long), fit on one season and graded on the other.
**Result.** Teams against the model (win %, actual minus expected, ±1 SE):

| Rest | This season | Last season |
|---|---|---|
| Short | n24, 0.0 | n36, 0.0 |
| Normal | n192, −3.4 ± 3.5 | n340, +0.5 ± 2.6 |
| Long | n20, +15.3 ± 10.7 | n38, −2.9 ± 7.8 |
| Bye | n24, +14.1 ± 9.8 | n32, −1.9 ± 8.5 |

Short weeks come out at exactly zero because every Thursday game in both seasons had both teams on a short week
(no game had one side short and the other not), so it can't be measured here. Games with a rest difference: bye 24 /
26, long 18 / 36, rested 40 / 54. Out of sample (log-loss a game against margin + QB):

| Term | Fit on last season → this season | Fit on this season → last season |
|---|---|---|
| Bye | −0.5 pts: −0.0016 [−0.0030, −0.0001] | +4.5 pts: −0.0073 [−0.0212, +0.0065] |
| Long rest | −1 pt: −0.0030 [−0.0063, +0.0001] | +5.5 pts: −0.0152 [−0.0363, +0.0045] |
| Rested (bye or long) | −1 pt: −0.0063 [−0.0107, −0.0021] | +5.25 pts: −0.0212 [−0.0431, +0.0006] |

**Status.** **Rejected:** the seasons disagree on the sign (this one's rested teams beat the model by 14–15 points of
win chance on 20–24 games; last season's fell short by 2–3), and every term hurts the season it wasn't fit on. No
change for week 13 (Thursday's KC at LAR: both teams on a short week, which cancels anyway). **Re-run** at the
season's end, or with a third season; a short week against a rested team needs flexed or international games to test.

### N09: Our own live win chance (Dec 2)
**Basis.** The NFL's live win chance was ESPN's feed: the chart, the watch index's tension, swings and crunch time,
and every BONES credit in football. The NFL stat has two pieces the feed doesn't share with us: the expected points
of the ball (N01) and a pre-game line with the quarterbacks (N04/N07).
**Procedure.** `SB.nflStat.runWP()`. The final margin (home side) expected as lead + a × the ball's expected points +
b × the pre-game line × the share of the game left, with spread σ × √(share left + c); the home side's chance is
Φ(mean / spread). Four numbers fit on one season's snaps and graded on the other's (each season's EP surface from
the other), against ESPN's chance at the same moment (the row before the snap: ESPN's number is after its play),
bootstrapped by game. Every snap with a down from week 4 on (19,052 / 31,738). Variants: the pick's line (ours), the
closing spread as the line, no line; and a fade of the ball's value as its half runs out.
**Result.** Log-loss a snap against ESPN's (ESPN −0.469 / −0.487):

| Line | This season | Last season | By quarter (this / last) |
|---|---|---|---|
| **Ours (adopted)** | **+0.0029** [−0.0192, +0.0244] | **+0.0181** [−0.0013, +0.0371] | Q1 −0.001 / +0.025, Q4 +0.003 / +0.015 |
| Closing spread | −0.0023 | −0.0059 | |
| None | −0.0384 [−0.0701, −0.0056] | −0.0097 | Q1 −0.087 / −0.028 |
| Ours + late fade | +0.0026 | +0.0177 | the fit wants it gone within 4–8 seconds |

Each half's last five minutes: +0.001 / +0.014 (ahead of ESPN there too, so no fade). Fit on both seasons pooled
(50,790 snaps): a 0.865, b 1.60 (the pick's line is shrunk; the live game wants more of it), σ 19.5, c 0.0053.
**Status.** **Adopted** in js/engine-nfl.js for every NFL game with a pick (`SB.nflStat.live.wpFn`; the picks' chance
before kickoff, locked or not, turned back into its line); a game without one keeps ESPN's (no line is worse early),
and college keeps ESPN's. Timeouts and quarter ends keep the chance (a timeout row has no ball: −72 then +77 on
CHI–DET before), and the state after a play is the next real snap's. What changes with it: the chart, the index's
tension, swings and crunch time, and football BONES credits (each play's swing in the new chance). On CHI–DET the
biggest swings are now Odunze's winning touchdown (−31), Goff's interception (−26), Odunze's 41-yard touchdown (−22).
**Re-run** at the season's end (with timeouts left, which the feed has and this doesn't use).

### N10: Fourth downs (Dec 2)
**Basis.** Focus mode's expected points can price the one call a coach makes on every drive.
**Procedure.** `SB.nflStat.fit4th()` and `fourth()`: go (converts with conv(distance) → 1st & 10 at the line to gain,
or 7 at the goal line; fails → the other side's ball at the spot), field goal (makes with fg(yards to go + 17) → 3;
misses → their ball at the spot of the kick, or the 20), punt (where punts from there leave the other side, a line
in the yards to go; none from the 40 in), all in the offense's expected points on the 2025 surface. conv logistic in
log distance, fg logistic in kick length, fit on every fourth down of 2025 and this season pooled (punts and kicks
marked in the season loader).
**Result.** Each season alone within a few points of the pooled fit. Conversion: 4th & 1 67%, & 4 48%, & 10 34%. Field
goals: 30 yards 95%, 50 yards 75%. Punting from your 40 leaves the other side about +0.85. Calls: 4th & 1 at your own
34, go (−0.1 against −1.1 for a punt); 4th & 4 at their 35, kick (+1.5 against +1.0); 4th & 10 at midfield, punt.
**Status.** **Built** (descriptive, Focus mode): each fourth down in Play by play tagged "right call", "close call"
(within 0.15) or "should go for it (−0.8)", the three values on hover; Turnovers & misses ends with each side's
points given away on fourth downs. The 4th quarter's last 5 minutes within 8 (and overtime) are shown but not
judged: there the clock and the score matter more than expected points.

### N11: Receivers, the second position (Dec 3)
**Basis.** The user, before KC at LAR (Rams 45%, Davante Adams on IR, Puka Nacua out weeks 10 and 12 and off
Thursday's report): the NFL stat's next layer after the quarterback, wide receivers: who is expected to get
targets, and how their targets move EPA. Box scores only see targets, not routes or separation; the question is
whether that's enough.
**Procedure.** (1) The target of every pass from the play text ("pass short right to P.Nacua", "pass incomplete
deep left to …", "intended for"; throwaways name none): 77 of 79 passes in a sample game, the other two throwaways.
(2) Each target's EPA as league average + quarterback + receiver + defense, ridge-fit (100 / 60 / 200 targets of
pull) on 2024, 2025 and 2026 (EP from another season), separately on odd and even weeks; repeatability between the
halves for receivers with 30+ (and 50+) targets in each, beside raw EPA a target and target share (his targets ÷ his
team's). (3) Absences: a receiver with 10%+ of his team's targets over its last six games (3+ of them) and none
today counts as missing, his share summed; teams against N07's model (margin + QB) by share missing, then a points
term (per full share, and weighted by each missing receiver's value the season before × 33 targets a game) fit on
one season and graded on the other.
**Result.** Repeatability between halves of a season (r):

| | 2024 (17,634 targets) | 2025 (16,871) | 2026 (11,226) |
|---|---|---|---|
| Receiver value a target (QB, defense held apart), 30+ each half | .27 (95) | .08 (76) | .25 (32) |
| Raw EPA a target | .34 | .10 | .23 |
| **Target share** | **.80** | **.82** | **.55** |
| Quarterback value (100+ each half) | .34 (37) | .17 (32) | .52 (25) |

Who gets targets is a steady trait; what a target is worth, once the passer is set apart, mostly isn't (box scores
can't see whether he got open). Teams against the model (win %, actual minus expected, ±1 SE):

| Targets missing | This season | Last season |
|---|---|---|
| None | n166, +0.2 ± 3.7 | n264, −0.9 ± 3.0 |
| 10–20% | n58, +0.5 ± 6.3 | n118, +1.7 ± 4.4 |
| 20%+ | n36, −1.5 ± 8.0 | n64, +0.7 ± 6.0 |

Points per full share missing: both seasons fit −1 (the wrong way, about zero): +0.0000 / +0.0002 out of sample; a
textbook 4 points a share: −0.0005 / −0.0018. Value-weighted (the missing receivers' 2025 or 2024 value × share ×
33 targets): about 0.6 points a game on average (sd), fits +1.5 / −1 by season, −0.0041 / −0.0031 out of sample.
**Status.** **Rejected** as a pick term: with two seasons, a missing receiver costs less than the model's noise can
show, and per-target value can't be read from targets alone. The target parse stays in the season data (index 14,
`tgt` on each snap's EPA) for later. The user's direction: target share is the steady part, so the open question is
what makes a share worth something; candidates for a re-run: a receiver's air yards or yards after the catch (if the
feed's text has them), the quarterback's EPA with and without him (on/off), a third season. **Re-run** at the
season's end.
**Addendum (Dec 3): share as the basis.** The user asked whether target share should be how receivers are judged.
Receivers with 20+ targets in each half (150 / 138 / 84), odd weeks against even:

| | 2024 | 2025 | 2026 |
|---|---|---|---|
| Target share, repeatability | .86 | .85 | .59 |
| His EPA ÷ his team's targets (production), repeatability | .42 | .33 | .32 |
| Efficiency against his own teammates (EPA a target minus theirs) | .14 | .05 | .27 |
| Next half's production from this half's **share** | **.54** | **.40** | .22 |
| Next half's production from this half's production | .42 | .33 | .32 |

On the two full seasons a receiver's share predicts his next half's production better than his production does;
his efficiency beside his own teammates hardly repeats. Share is the steady signal, efficiency a small adjustment
to shrink hard. Caveats: share is relative (a second receiver's share rises when the first is out), and the feed
has no routes or snaps, so a part-time receiver's share understates him per route.

### N12: A receiver rating built on target share (Dec 3)
**Basis.** N11's addendum: a receiver's target share predicts his next half-season's production better than his
production does, and his efficiency beside his teammates hardly repeats. The user: build the receiver rating on
share, for a Receivers tab beside the quarterbacks.
**Procedure.** Production: a receiver's EPA on his targets ÷ his team's targets in the games he was targeted
(the passer's throws included). Predictors from one half of a season (odd or even weeks): share = (his targets +
ks × 8%) ÷ (team targets + ks), and efficiency = his EPA a target above his teammates' in the same games, summed and
divided by (targets + ke). Least squares, production ≈ a + b·share + c·share·efficiency, fit on 2024 (odd predicting
even and back; receivers with 10+ targets in both halves) over a grid of ks (0, 20, 50, 100) and ke (0–400), graded
by correlation with the other half on 2025 and 2026.
**Result.**

| | 2025 | 2026 |
|---|---|---|
| Share alone (no pull) | .360 | .303 |
| Share pulled toward 8% by 100 team targets | .369 | .317 |
| **+ efficiency pulled to 0 by 200 targets (adopted)** | **.376** | **.329** |
| No pulls at all | .366 | .304 |

Fit (ks 100, ke 200): production = −0.028 + 0.483·share + 0.706·share·efficiency (ke 400 is the same within .001).
Efficiency adds about .01, share's pull another .01; share does the work.
**Built.** `SB.nflStat.receiverSeason` and Rankings › NFL › Receivers (`js/nflqb.js`, the position switcher beside
Quarterbacks): every pass catcher with Pos from the team rosters; Rating = that production × 31.4 team targets a game
(projected EPA a game from his targets with an average passer), share, last four games' share, games, targets,
catches and yards (from the play text), EPA, EPA a target, and vs Team; the chart (EPA on his targets a game,
cumulative, tiers by Rating) and Movers (a target in the window, 20+ targets before it). Week 12 leaders: J.
Smith-Njigba 36% / +5.43, P. Nacua 36% / +3.73, D. London, T. McBride (TE), C. Olave, C. Lamb, J. Jefferson, D. Smith,
A. St. Brown, Z. Flowers.
**Name fixes found building it** (the target parse, so N11's numbers carry them): a second initial ("A.J. Brown" had
been cut to "A.J"), a two-word last name ("A.St. Brown", also "A.St.Brown"), and a sentence's period on an
incompletion ("…to A.St. Brown." had split St. Brown into an "A.Brown" with 16 targets); misread one-offs ("to The
…", penalty text) are dropped when they match no roster and have fewer than 5 targets.
**Status.** **Built** for the rankings; not a pick term (N11). **Re-run** the fit with a full 2026 season.

### N13: The receiver rankings in the picks (Dec 3)
**Basis.** The user, on N12's rankings ("a good ranking of top WRs"): can they help predict games? N11 tried
absences weighted by share or by last season's per-target value; N13 tries the new rating itself, as a level and as
a change.
**Procedure.** Before each game, from that season's earlier games only: each receiver's N12 rating (projected EPA a
game, his share and efficiency to date). A team's regulars: 3+ of its last six games, 8%+ of its targets. **Usual
corps**: their ratings summed; **today's corps**: the regulars targeted today (the backtest knows who played, as the
QB layer does); **change**: today minus usual. Each as a points term on N07's margin + QB (home minus away; spread of
the difference 1.1–1.9 EPA points a game), fit on one season and graded on the other, and at 1 point a point.
**Result.** Log-loss a game against margin + QB (90% ranges):

| Term | Fit on last season → this season | Fit on this season → last season | At 1 |
|---|---|---|---|
| Usual corps | 0.8: −0.0009 [−0.0076, +0.0058] | 0: 0.0000 | −0.0015 / +0.0010 |
| Today's corps | 0.5: −0.0019 [−0.0080, +0.0040] | −0.2: −0.0014 [−0.0042, +0.0017] | −0.0059 / −0.0034 |
| Change from usual | 0.2: −0.0005 [−0.0024, +0.0014] | −0.3: −0.0003 [−0.0035, +0.0031] | −0.0052 / −0.0046 |

Teams against the model by corps change (win %, actual minus expected): about usual −0.6 ± 4.0 / −0.4 ± 3.1; down
0.5–2 points +1.6 ± 5.3 / +0.4 ± 3.9; down 2+ −1.5 ± 8.8 / +0.7 ± 6.0.
**Status.** **Rejected:** the corps' level is already in the team's margin, and when receivers are missing the
targets go to the next man with the same quarterback, and the team plays about as well as before. The rankings stay
descriptive. Where they should predict is the receivers' own numbers (next game's targets and yards from share),
not who wins. **Re-run** at the season's end, with N11.

### T38: One possession, counted once (Dec 3)
**Basis.** A second outside review (Gemini, "MOUSSA V2 and the NFL Stat: A Second Review") said an offensive foul
is counted as two possessions in MOUSSA V2's per-possession ratings. Checked on four of this week's games first:
ESPN logs a plain offensive foul as two rows on the same clock ("X offensive foul", then "X offensive foul
turnover"), 12 of 13 that night, and both match the possession-end rule, so all ten on the floor get two
possessions (a charge's first row, "offensive charge", doesn't match, so charges counted once). The same check found a
second case: an and-one ends a possession on the make and again on its free throw (made, or rebounded by the
defense). The user asked for the fixes, the biggest player changes, and MOUSSA and BONES checked for the same issue.
**Procedure.** The tape marks a possession end on the same clock as the last one (`possDup`: 'foul' when both rows
are offensive-foul rows, else 'other'); `SB.impact.V3.possOnce` skips them in V2's weighted possessions
(`wPoss3`): false (as before), 'fouls', 'all'. Every game of both seasons replayed three ways from ESPN's summaries
(this season 322 games, 244 graded; last season 1,213, 1,130 graded), V2's backtest each way, paired bootstrap of
log-loss per game (90%). Player ratings: the model's per-36 rate (`buildModel`, 250+ minutes).
**Result.** Possession ends marked twice: offensive fouls 1.1% (last season, 2,826 of 248,126) and 1.6% (this
season, 1,054 of 65,478); and-ones 2.4% / 2.5%.

| Count once | Last season (1,130) | This season (244) |
|---|---|---|
| Offensive fouls | +0.0005 [+0.0001, +0.0008] | −0.0019 [−0.0033, −0.0005] |
| All (fouls and and-ones) | +0.0006 [+0.0003, +0.0011] | −0.0013 [−0.0031, +0.0002] |

V2's record: last season 775 → 777 of 1,130 right; this season 167 → 166 of 244. MOUSSA and BONES are unchanged to
the last digit (rows [0]–[9] identical all three ways; MOUSSA's log-loss −0.6091 / −0.5881 each way): only V2 counts
possessions. Their other uses of the same rows were checked: the ball changes hands on one of the two rows only (a
plain foul on the first, a charge on the second), so a turnover's swing is credited once; the breakdown, focus and
standouts turnover counts read only the "turnover" row; possession time for expected points restarts at the same
second either way.
Biggest player changes (V2 per 36, offensive fouls once). This season: Wembanyama 27.86 → 27.74, Isaiah Jackson
+0.13, Queta +0.12, Franz Wagner +0.12 (#62 → #59), Kalkbrenner +0.12 (#13 → #12), Giannis −0.11, Gafford −0.10; the
top 25 move a place at most (Reed 11 → 10, Adebayo 17 → 18). Average change 0.03 per 36, largest rank move 6. With
and-ones too: Curry −0.19, Ausar Thompson −0.15, Kalkbrenner +0.15 (#13 → #10), Mobley −0.13, Gobert −0.12 (#96 →
#101); average 0.04, largest rank move 7. Last season (fouls): Edey +0.17, Garza +0.13 (#15 → #13), Hartenstein +0.11
(#22 → #19), Mark Williams +0.11, Clingan +0.11; (all): Bitadze +0.17 (#23 → #19), Vucevic −0.14, Steven Adams
+0.13, Giddey −0.13. Bigs who set screens gain a little (fewer of their possessions were doubled); the rest is
noise-sized.
**Status.** **Adopted, 'all'** (the user's call, Dec 3: the fix is right by construction; last season better beyond
noise, this season worse within noise). `V3.possOnce: false` restores the old count. CACHE_VERSION 36 re-reads this
season. **Re-run** with T33 in mid-December.

### N14: Receivers' zero-target games (Dec 3)
**Basis.** The same review: a receiver's share counts team targets only in games he was targeted, so a game he
played without a target is invisible and a part-timer's share is flattered. The feed has no snap counts or
inactives (the summary's injury list is short and current, not as of the game).
**Procedure.** The nearest proxy: every team game from his first target in a half to his last (span), against the
games he was targeted (now). N12's grid: one half (odd or even weeks) predicting the other, refit on 2024, graded on
2025 and 2026 (receivers with 10+ targets in both halves), for two targets: N12's (EPA on his targets ÷ team targets
in games he was targeted) and per team game (÷ all the team's targets in the half).
**Result.** Correlation with the other half:

| Share's games | N12 target, 2025 / 2026 | Per team game, 2025 / 2026 |
|---|---|---|
| Targeted games (now) | .379 / .329 | .450 / .376 |
| First to last target | .370 / .337 | .447 / .391 |

91 of this season's 193 receivers with 20+ targets have a gap, and the biggest are injuries, not quiet games (D.
Smith targeted in 6 of 11 games in his span, A. Brown 4 of 10, O. Cooper 4 of 9, Nacua 7 of 9).
**Status.** **Rejected:** worse on 2025, better on 2026. Without snaps, counting the gaps mostly counts injuries.
The Share column now says what it can't see.

### T39: Charges only (Dec 4)
**Basis.** The second outside review (Gemini): ESPN's "Offensive Foul" covers moving screens and push-offs, which no
defender forces; only a charge is drawn. Our reply proposed crediting the defense for charges only.
**Procedure.** The tape marks a charge (`play.charge`): ESPN logs "X offensive charge", then "X offensive foul
turnover" on the same clock, and the swing lands on the second row, which reads like a plain offensive foul's, so
both rows are marked. `SB.impact.V3.toKind`: 'fouls' (every offensive foul and charge, T34, now), 'charges', 'none'
(team turnovers only). Both seasons replayed three ways (this season 325 games, 247 graded; last season 1,213,
1,130 graded), V2's backtest, paired bootstrap (90%).
**Result.** Charge rows: 726 last season against 2,824 plain offensive fouls; 200 against 1,063 this season.
Log-loss per game against every offensive foul:

| Credit the defense for | Last season (1,130) | This season (247) |
|---|---|---|
| Charges only | −0.0026 [−0.0038, −0.0015] | +0.0073 [+0.0038, +0.0112] |
| None (team turnovers only) | −0.0030 [−0.0042, −0.0014] | +0.0059 [+0.0024, +0.0101] |

Charges only moves bigs most (they commit the moving screens and now pay in full): this season Isaiah Jackson −2.4
per 36 (#33 → #58), Isaiah Stewart −1.9, Mitchell Robinson −1.6, Poeltl −1.6, Queta −1.6 (#21 → #28), Sabonis −1.5
(#15 → #21); last season Edey −1.8 (#10 → #14), Valanciunas −1.6, Garza −1.4.
**Status.** First **rejected:** the seasons split beyond noise both ways, exactly as T34's offensive-foul credit
did. Then **adopted** by the user's call (Dec 4): offensive fouls, push-offs especially, are called differently this
season than last, so this season's sign is the one to follow while it holds. `toKind: 'charges'`, CACHE_VERSION 37
re-reads this season; `toKind: 'fouls'` restores T34. **Re-run** mid-December with T33/T34: back to 'fouls' if this
season's gain fades to noise or turns.
**Season totals (Dec 4, 325 games).** MOUSSA V2's sum over the season, every offensive foul against charges only.
Nobody gains in total (the defense's credit for plain offensive fouls is gone; the fouler still pays); the league
loses 31.2, a 300-minute player 0.09 at the median. Lost most: Isaiah Jackson −0.32 (#110 → #135), Sabonis −0.30
(#15 → #19), Poeltl −0.27 (#68 → #77), Towns −0.27 (#7), Queta −0.27 (#36 → #41), Bane −0.27 (#70 → #85), Clingan
−0.24 (#5), Diabate −0.24 (#22 → #24), Isaiah Stewart −0.23 (#160 → #184), Kessler −0.21 (#12 → #15). Up by rank
(top 150, losing least): D. Jones Jr. #84 → #76, Curry #62 → #55, Hyland #90 → #81, VanVleet #87 → #80, Ty Jerome
#76 → #70, Caruso #112 → #106. The top 4 (Wembanyama, Sengun, Giannis, Dončić) don't move.

### T42: MOUSSA V2's guard tilt (Dec 4)
**Basis.** The ten biggest MOUSSA / V2 disagreements (Rankings, per minute: Mitchell Robinson #95 / #188, Fox
#206 / #114, Murphy #98 / #189, Trae Young #191 / #122, ...). Splitting both models' credit by play type, this
season, 279 players with 250+ minutes, V2 less MOUSSA a 36 minutes:

| | Late misses, teammates' share | Own misses | Assists | Own makes | Net |
|---|---|---|---|---|---|
| Guards (137) | −0.011 | +0.013 | +0.005 | −0.001 | **+0.009** |
| Forwards (103) | −0.012 | +0.011 | +0.003 | −0.005 | −0.001 |
| Centers (39) | −0.013 | +0.008 | +0.001 | −0.010 | **−0.010** |

(Player-to-player spread of the net: 0.013.) Two of V2's parts (T33) do it: a late-clock miss (21s+ into the
possession, 17% of misses) is split half to the shooter, half to the other four, and everyone pays the share while
mostly guards get the relief; the passer's share of a make grows with how easy the shot was (up to 50% of a dunk),
so lob finishers lose (Robinson's twos 0.080 → 0.062) and playmakers gain (Young's assists 0.061 → 0.077). The rest
of the ten is the per-possession denominator (T37): Murphy, Jones Jr. and Oubre play unusually high-leverage minutes
(0.129 / 0.122 / 0.115 weighted possessions a minute, median 0.109), which MOUSSA's per-minute rating rewards and
V2's doesn't (Murphy #130 per minute, #192 per possession in V2). Robinson has the smallest sample (16 games, 283
minutes). No bug found. T33 tested these parts on 192 games of this season; re-run on 325.
**Procedure.** V2 as it stands (charges only, T39) against V2 with `V3.on.assist` false (MOUSSA's own split) and
with `V3.on.late` false (the shooter keeps the whole miss), each season replayed, V2's backtest, paired bootstrap
(90%). + means the part helps.
**Result.**

| Part | Last season (1,130) | This season (247) |
|---|---|---|
| Assist by difficulty | +0.0016 [+0.0002, +0.0028] | **−0.0028 [−0.0054, −0.0005]** |
| Late-clock miss sharing | +0.0020 [+0.0006, +0.0033] | −0.0002 [−0.0036, +0.0028] |

This season without the assist part: 171/247 winners against 168, log-loss −0.5877 against −0.5905.
**Status.** Late-miss sharing stays (better last season beyond noise, even this season). Assist by difficulty
splits beyond noise both ways, like T34/T39; **kept** by the user's call (Dec 4): the rule is right in principle, and
this season's gain without it likely reflects a season that rewards rating centers high (`V3.on.assist` switches it). **Re-run**
mid-December with T33. The late-clock bucket is estimated (no shot clock in the feed; a non-shooting foul's
14-second reset isn't modeled), a known soft spot.

### T43: Opponent strength behind the low-minute bigs (Dec 5)
**Basis.** MOUSSA's per-minute top 12 has four bigs under 21 minutes a game (Robert Williams III 27.1 a 36, Mo
Bamba 25.5, Ryan Kalkbrenner 23.4, Day'Ron Sharpe 22.7). If backups rate high by playing against backups, the
pick model (rate × minutes) would over-value deep benches.
**Procedure.** Every lineup stint this season (`_lineups`): each player's opponents on the floor, the five's
season MOUSSA a 36 (shrunk by 150 minutes) summed, weighted by time. 279 players with 250+ minutes.
**Result.** Opponent fives average 60.1 a 36, sd 1.7 across players. Minutes a game against opponent strength r
.45 (starters face starters), but rating against opponent strength r .10, the wrong sign for the worry. Kalkbrenner
and Sharpe face fives 1.1 weaker (−0.7 sd; a fifth of it, ~0.2, is his share), Bamba 5.0 stronger (+2.9 sd),
Williams +0.5; Bones Hyland is the softest schedule in the group (−2.9, −1.7 sd).
**Status.** No bias worth a term: opponent strength moves a rating by a few tenths. The bigs' standing is their
play this season (T42's reading).

### T44: The creator the model under-rates (Dec 6)
**Basis.** The user's read of Boston 117, Detroit 103 (Dec 5; MOUSSA had Detroit 68% with Cade Cunningham out): a
team without its number-one creator falls apart unless he's extremely efficient, so the model, which removes him
at his rating and hands his minutes to whoever played them, should miss when a heavy-usage creator it rates only
middling sits. T37 (lead guards) didn't split by rating.
**Procedure.** Each team's creator: its leader in points + 2 × assists a game (26+ minutes; 8+ games this season,
30+ last), in hindsight like T37. The 30 split by their own rating a minute (each metric its own), upper and lower
half. Every graded game in his time with the team: did he play, and the team's result minus the model's win chance
(the backtest's own fit: each metric, home edge included). ±1 SE.
**Result.** Win %, actual minus expected:

| Creator | BONES | MOUSSA | V2 |
|---|---|---|---|
| Last season, lower half, sat | n156, −0.8 ± 3.7 | n149, −4.1 ± 3.7 | n143, −1.7 ± 3.6 |
| Last season, upper half, sat | n216, +2.7 ± 3.2 | n223, +2.7 ± 3.1 | n229, +2.1 ± 3.1 |
| Last season, lower half, played | n870, −0.9 ± 1.6 | n826, 0.0 ± 1.6 | n837, +0.3 ± 1.6 |
| This season, lower half, sat | n13, +21.8 ± 13.4 | n15, +21.0 ± 10.9 | n16, +26.5 ± 10.2 |
| This season, upper half, sat | n24, +4.5 ± 9.1 | n22, +0.4 ± 8.7 | n21, −5.0 ± 8.9 |

Last season's lower half (Brunson, Brown, Banchero, Giddey, LaMelo Ball, Booker, Durant, Flagg, ...) leans the
theory's way under MOUSSA (−4.1 against +2.7 for the upper half, about 1.4 SE apart), less under the others; this
season's few absences (Tatum, Jalen Johnson, Keyonte George, Giddey, Brandon Miller, ...) go hard the other way:
their teams beat the model by 20+ points. Cade ranks in the upper half (MOUSSA #12 of the 30 creators), so the
Detroit game isn't the theory's case by this cut.
**Status.** Rejected (informational): no sign beyond noise on either season, and the two seasons disagree. **Re-run**
at season's end with T37 (this season's absences then number in the dozens).

### N15: The quarterback's runs (Dec 4)
**Basis.** The second outside review (Gemini, its "N14"): the QB layer rates a quarterback on dropbacks only
(passes, sacks, scrambles ESPN logs as passes), so a dual threat's designed runs are invisible.
**Procedure.** The play parser now keeps the rusher on runs (row index 16; "J.Allen up the middle", "left end",
"rushes", "for no gain"). `SB.nflStat.tune.qbRuns`: a run counts as a QB play when the rusher threw a pass for that
offense in the same game (no rosters in the feed; that rules out wildcat backs). `SB.nflStat.run` on both seasons,
the QB layer at three play scales (35, 38, 40), refit on the other season, paired bootstrap (90%).
**Result.** Per game against the QB layer without runs:

| Plays to trust | 2025 (223) | 2026 (131) |
|---|---|---|
| 35 (now) | +0.0009 [−0.0011, +0.0027] | −0.0002 [−0.0013, +0.0008] |
| 38 | +0.0031 [+0.0003, +0.0052] | −0.0008 [−0.0023, +0.0004] |
| 40 | +0.0033 [−0.0001, +0.0062] | −0.0008 [−0.0032, +0.0010] |

The layer against margin alone barely moves (+0.0203 / +0.0367 without runs, +0.0201 / +0.0375 with). This season,
QBs with 150+ plays, the runs moved: J. Allen 36 runs (+11.6 EPA, #8 → #7), Watson 25 (−6.5, #18 → #20), Brissett
24 (+8.7, #20 → #19), Nix 20 (−0.9), Purdy 15 (+0.7, still #1), D. Jones 13 (+7.8), Stroud 13 (−2.9, #7 → #8). Most
QBs log under 15 runs; the ranking barely changes.
**Status.** **Rejected:** helps 2025 (beyond noise at 38 plays), not 2026. `tune.qbRuns` stays false (a switch).
**Re-run** at the season's end, with a full 2026.

### N16: The uncapped NFL best bet (Dec 7)
**Basis.** The desk's Dec 6 review: the uncapped NFL best bet keeps landing on long shots (MIA +810, then +1060 at
the lock, on Dec 6's slate). Is it worth keeping? The capped bet stops at a $50 edge per $100 (`EDGE_CAP`).
**Procedure.** `SB.nflStat.run({ year: 2026, variants: { margin, qb } })` (the QB layer as adopted, scale fit on the
other season), each game's closing moneylines from the loader (2026: 143 games with week 13; 2025: the 92 with
lines, 81 from week 4). A slate is a day of kickoffs, as live; on each, the highest-EV side with EV > 0, capped (EV
≤ 50) and uncapped. Flat 1 unit a bet. Then the model against the market (no-vig closing moneylines) on games whose
favorite the market had at 75%+. The backtest knows who started (as N04), and closing prices leave no closing line
value to measure. Saved in localStorage `sb.nflTest.bestBetCap`, `sb.nflTest.longshotCalib`.
**Result.** Best bets, margin + QB (units, record):

| | 2026 (22–25 slates) | 2025 (14 slates) |
|---|---|---|
| Capped | +7.4 (12–10, avg +99) | +8.5 (8–6, avg +102) |
| Uncapped | +18.5 (14–11, avg +228) | +3.5 (7–7, avg +165) |
| Only the slates where they differ, uncapped | +8.1 (4–7, avg +453, 4.3 wins expected) | +0.8 (2–2, avg +496) |
| Every +EV side at +300 or longer | +3.6 (4 of 18, 4.7 expected) | −3.5 (2 of 13, 2.9 expected) |

On margin alone the differing slates go +9.6 / −6.0 (0–6 last season). The market's 75%+ favorites (31 / 29
games): the market gave them 81.2% / 82.5%, the model 74.9% / 80.9%, and they won 80.6% / 79.3%; the model's
log-loss there is worse than the market's by 0.022 / 0.025 a game. Where the model sees a long shot's value, it's
mostly the model's own compression at the extremes (one scale, 7.75, for every gap), not information.
Live so far (Nov 30–Dec 6): capped and uncapped picked the same side on 3 of 4 slates (CAR +159 won, KC −110 won;
Dec 7 DAL +236 pending); on Dec 6 capped JAX +144 lost and closed +151 (the price drifted away from us), uncapped
MIA +1060 lost and closed +970 (it beat the close).
**Week 13 (Dec 8).** Monday's slate: capped and uncapped the same, DAL +236 (p .444), lost (SEA 36–10), closed
+225 (DraftKings): the price moved our way. Live record, 4 settled slates, 1 unit a bet:

| | Record | Units | Closing line value (implied chance, points) |
|---|---|---|---|
| Capped | 2–2 | +0.50 | CAR 0, KC +0.2, JAX −1.1, DAL +1.0: avg 0.0 |
| Uncapped | 2–2 | +0.50 | CAR 0, KC +0.2, MIA +0.7, DAL +1.0: avg +0.5 |

One slate differs (Dec 6, both lost); nothing to change. Dec 10's (Thursday) is again the same bet for both.
**Status.** **Kept as a shadow** (the user's call, Dec 7): it stays shown and tracked, the capped bet is the basis, and it
only counts if it starts beating the capped one. The units favor neither on the slates where they differ (a few long shots
landing decide them), and the market is better calibrated than the model on lopsided games on both seasons. A fix on the model side (a scale that lets
big gaps go further) would need its own backtest. **Re-run** at the season's end and weekly with N05's grade.

## College football

Started Dec 6: the playoff projection (`js/standings-cfb.js`) against the committee. The projection seeds the field
by the committee's latest ranking, held fixed: the five best-ranked conference champions are in, then the
best-ranked teams left; a champion outside the Top 25 is placed by our rating. It doesn't model the committee
re-ranking teams after a game, title weekend included.

### C01: Our projected field against the committee's bracket (Dec 6)
**Basis.** The first real check of the field rule. The user's view: seeding is a fool's errand, but it shows how
our rule values things against the committee's.
**Procedure.** Our field after every title game was played (seeds from the Dec 1 committee ranking, the actual
champions) against the committee's final bracket, released Dec 6.
**Result.**

| Seed | Ours | Committee | Move | Title weekend |
|---|---|---|---|---|
| 1 | Georgia | Georgia | – | Won SEC, 34-17 over Texas |
| 2 | Utah | Utah | – | Won Big 12, 34-33 over Texas Tech |
| 3 | Texas | Notre Dame | ND +1 | Notre Dame idle (independent) |
| 4 | Notre Dame | **Wake Forest** | WF +3 | Won ACC, 34-31 over Miami |
| 5 | Tennessee | Texas | Texas −2 | Lost SEC title |
| 6 | Miami | Tennessee | Tenn −1 | Idle |
| 7 | Wake Forest | Miami | Miami −1 | Lost ACC title |
| 8 | BYU | BYU | – | Idle |
| 9 | Texas Tech | Indiana | IU +2 | Won Big Ten, 31-21 over UCLA |
| 10 | Iowa | Texas Tech | TT −1 | Lost Big 12 title |
| 11 | Indiana | Iowa | – | Idle |
| 12 | Boise State | Boise State | – | Won Pac-12 (the fifth champion) |

- **In and out:** the same 12 teams. The five automatic bids match (SEC, Big 12, ACC, Big Ten, Pac-12), including
  our call that Boise State would be the fifth champion ahead of Georgia Southern, New Mexico, Jacksonville State,
  Toledo and UTSA. The committee left all five of those out as well.
- **Bracket shape:** the same pairings (5–12 to 4, 8–9 to 1, 6–11 to 3, 7–10 to 2; 4/5/12 meets 1/8/9 in the
  semifinal).
- **Seeds:** 7 of 12 differ, all from the committee re-ranking after the title games. Winners moved up (Wake Forest
  three spots, Indiana two) and losers moved down (Texas two, Texas Tech one). Idle teams moved only when a title
  game's winner or loser passed them. Utah and Georgia won but had no room to climb.
- **Byes:** one difference that matters. The committee gave the #4 bye to Wake Forest, where we had Texas. A
  three-point ACC title win was worth three seed lines and a bye, while Texas's 17-point loss to #1 Georgia cost it
  two lines and its bye. Under our rule, a title game moves only the automatic bids, never the seeds.
- **What it says:** the committee counts the last game heavily. A title game it rates as a quality win (or loss)
  moves teams one to three spots, so our stakes undervalued both games: the ACC title game for Wake Forest's bye,
  and the SEC title game for Texas's.
- **Stakes log (side check):** the backed-up `sb.stakesLog` (ledger, Dec 6 8:22 CT) has no college football
  entries, so none of this weekend's title games was recorded. The log only started Dec 5. It also won't fill
  for playoff games: the projection loads only regular-season weeks (season type 2, which includes the title
  games) and prices only unplayed title games. Bowl and playoff games (season type 3) never get stakes, live or in
  a replay. Bowls outside the playoff should be zero; playoff games shouldn't.

**Status.** Informational. Both proposals were taken up the same day (the user's call): the re-rank as C02, and
playoff-game stakes, built. The proposals as written:
1. **A title-weekend re-rank:** before seeding, move each title game's winner up and its loser down by an amount
   fit on past seasons: ESPN's CFP rankings, 2014–2025, the ranking before title weekend against the final one.
   Judge it on seed error and, above all, on byes. One bracket (this one) can't settle it.
2. **Playoff-game stakes:** once the field is set, load season type 3 and price each playoff game by the swing in
   each team's title chance. The bracket math in `finish()` (`P.knockout`) already computes that.

**Re-run** next December with the 2027 bracket.

### C02: Re-rank after title weekend (Dec 6)
**Basis.** C01: every seed difference came from the committee moving title-game winners up and losers down, and
one of them moved a bye (Wake Forest's). Our rule held the ranking fixed.
**Procedure.** ESPN's committee rankings for 2015–2025: for each season, the last ranking before title weekend,
the final one, and every FBS title game between them (2014 has no dated rankings in the feed; 2020's title
weekend was Dec 19). The rule: each ranked team's score is its rank. A title game's winner gets −a, its loser
+b, and when the winner was ranked below the loser, u more each way. Then sort by score, ties by the old rank.
Unranked teams stay unranked. Grid over a 0–4, b 0–6, u 0–4 in halves, graded on the final top 12: mean places
off a team, top-4 teams missed (byes), top-12 teams missed (the field). Leave one season out; a 90% bootstrap
over seasons. Scripts: `tools/cfp/pull.js`, `tools/cfp/fit.js`. Then 2026 as a holdout: the Dec 1 ranking against today's bracket (seeds 1–11; Boise State's 12 is
a champion's place, not a rank).
**Result.** The fit, nearly the same in every season left out: a 2.5, b 1.5, u 2.

| Out of sample (11 seasons) | Fixed ranking (ours) | Re-rank |
|---|---|---|
| Places off, a top-12 team | 1.25 | **0.74** |
| Byes missed (of 44) | 9 | **5** |
| Field missed (of 132) | 7 | **4** |
| Exact seeds (of 132) | 49 | **67** |

The gain is +0.51 places a team (90% +0.27 to +0.76); better in 8 seasons, level in 2, worse in 1 (2025, 0.50
→ 0.67). Raw moves: title winners rose 1.3 places on average and losers fell 2.0. Upsets moved both teams about 3
places, favorites' wins about 1. On 2026 the rule gives Georgia, Utah, Wake Forest, Notre Dame, Texas, Tennessee,
BYU, Indiana, Miami, Iowa, Texas Tech, Boise State. Both byes are right (Wake Forest and Notre Dame swapped at 3–4),
and the error falls from 1.09 to 0.73.
**Built** (`js/standings-cfb.js` `seedOrder`, `RERANK`). A title game moves the seeds only if it was played after
the ranking came out (ESPN's ranking date), in the simulation's runs, the title games' stakes and the bracket
shown. Before title weekend, the ACC, SEC and Big 12 title games between teams already in the field had no title
stakes (a win or a loss changed no automatic bid). With the Dec 1 ranking they carry 4 to 13 points of title
chance between the two teams. Also fixed (`js/api.js`): on selection day ESPN swaps the committee's Top 25 for
the bracket's 12 seeds ("CFP Seedings"), and the feed fell back to the AP poll. It now takes the seeds as 1–12
and the AP poll for 13–25 in its order.
**Playoff-game stakes built (the user's call):** the projection now loads the postseason. Once every title game is
played the field is set: the bracket is played out exactly, with the playoff games already played as they went,
and each playoff game left is priced by what a win over a loss does to each team's title chance (cWPA's level).
Bowls outside the playoff stay at none. Checked on a mock first round (ESPN hasn't filled the games yet): the
first-round games carry 4–11 points of title chance a team.
**Status.** **Adopted** (the user's call, backed by the backtest). **Re-run** next December with the 2027 bracket,
and refit with each new season.

### N17: Confidence on lopsided games (Dec 8)
**Basis.** N16: on games whose favorite the market had at 75%+, the model gave it 75% / 81% (2026 / 2025) against the
market's 81% / 83%; they won 81% / 79%. The proposal (Dec 8): the margin ratings' ridge (3) or the single logistic
scale may hold big gaps back.
**Procedure.** `SB.nflStat.run({ year: 2026, variants })` as N04 (margin + QB as adopted, from week 4, EP and scale
from the other season; 2026 through week 13, 144 games; 2025, 223), paired bootstrap 90% against the adopted model.
(a) Ridge 1, 2, 5 (`ridge` on the qb variant). (b) The adopted gaps through three curves fit on the other season:
gap/s + b·gap³/10, a stretch c·(|gap| − k) beyond k = 5, 7 or 9 points, and |gap|^a / s. Then the 75%+ favorites again.
**Result.** Log-loss a game against the adopted model:

| Variant | 2026 (144) | 2025 (223) |
|---|---|---|
| Ridge 1 | +0.0062 [−0.0015, +0.0137] | −0.0047 [−0.0106, +0.0010] |
| Ridge 2 | +0.0029 [−0.0003, +0.0063] | −0.0016 [−0.0040, +0.0008] |
| Ridge 5 | −0.0056 [−0.0104, −0.0007] | +0.0014 [−0.0025, +0.0053] |
| Cubic curve | −0.0065 [−0.0170, +0.0031] | −0.0062 [−0.0115, −0.0007] |
| Stretch beyond k | −0.0060 [−0.0168, +0.0038] | −0.0025 [−0.0075, +0.0025] |
| Power curve | −0.0051 [−0.0130, +0.0026] | −0.0026 [−0.0079, +0.0026] |

The seasons fit opposite curves (2025's stretches big gaps, b +0.003, a 1.38; 2026's shrinks them, b −0.0026, a 0.72),
so each hurts the other. The 75%+ favorites barely move (2026: 74.9% → 75.5%, market 81.2%, won 80.6%; 2025: 80.9% →
78–79%, market 82.5%, won 79.3%). The shortfall is this season's: last season the model's big favorites were about
right and the market's a touch high.
**Status.** **Rejected:** the ridge trades one season for the other, and no curve helps either out of sample. What the
market sees on lopsided games is information about the teams, not a shape the gap is missing. **Re-run** at the
season's end.

### N18: Recent games weigh more (Dec 8)
**Basis.** The user (Dec 7): some week-to-week consistency the model misses, QBs cold for weeks (Allen, Lawrence).
Every game and dropback this season counts the same.
**Procedure.** As N17. Weights 0.5^(weeks ago / half-life): `half` on the team margin (in `solve`, a weight per
game; the ridge unchanged), 4, 6, 8, 12 weeks; `qbHalf` on this season's dropbacks in each passer's history (last
season's half weight unchanged), 4, 6, 8; and both at 8.
**Result.** Against the adopted model:

| Half-life | 2026 | 2025 |
|---|---|---|
| Team margin 4 / 6 / 8 / 12 | −0.0159 / −0.0107 / −0.0080 / −0.0053 (all beyond noise) | +0.0015 / +0.0026 / +0.0025 / +0.0021 (within) |
| QB dropbacks 4 / 6 / 8 | +0.0006 / +0.0005 / +0.0004 | 0.0000 / +0.0005 / +0.0005 |
| Both at 8 | −0.0073 [−0.0128, −0.0021] | +0.0034 [−0.0027, +0.0102] |

**Status.** **Rejected:** weighting a team's recent games hurts this season at every half-life (last season it helps a
little, within noise). A passer's recent dropbacks change almost nothing: a QB's form over a few weeks is no
better a guide than his season. Switches `half`, `qbHalf` on a qb variant (off). **Re-run** at the season's end.

### N19: A steadier QB move (Dec 8)
**Basis.** N05's week 13: the two 86–88% losses were QB moves (−5.8 points for CLE's new starter, −9.7 for NE's
backup, where the market moved about 4), and the QB-moved games scored worst. Two candidates: passers rated without
the defenses they faced, and a cap on the move.
**Procedure.** As N17. `qbDef`: each defense's EPA a dropback allowed above the league this season (shrunk by 150,
300 or 600 dropbacks; last season's history against last season's defenses), and each passer's dropbacks credited
net of it. `qbCap`: each team's QB move capped at 4, 6 or 8 points. And defense-net with a cap of 6.
**Result.** Against the adopted model:

| Variant | 2026 | 2025 |
|---|---|---|
| Defense-net 150 / 300 / 600 | −0.0004 / −0.0005 / −0.0006 | −0.0011 / −0.0008 / −0.0005 |
| Cap 4 | +0.0043 [−0.0059, +0.0157] | −0.0159 [−0.0245, −0.0079] |
| Cap 6 | +0.0033 [−0.0026, +0.0104] | −0.0076 [−0.0117, −0.0039] |
| Cap 8 | +0.0020 [−0.0015, +0.0062] | −0.0028 [−0.0050, −0.0008] |
| Defense-net 300, cap 6 | +0.0022 | −0.0093 [−0.0145, −0.0044] |

**Status.** **Rejected:** the defenses a passer faced change nothing; a cap helps this season a little (within noise)
and costs last season beyond noise, where the big QB moves were right. The backtest knows who started; live, the
starter is named before kickoff (N05), so week 13's misses may be partly the call, not the size. Switches `qbDef`,
`qbCap` (off). **Re-run** at the season's end, with N05's QB-moved games.

### T45: Atlanta over Boston, and how hard thin samples are shrunk (Dec 9)
**Basis.** The desk's Dec 8 review: Celtics 111, Hawks 97 (NBA Cup semifinal, 401937079, at State Farm Arena).
The picks had Atlanta at 69% (MOUSSA), 61% (BONES) and 49% (V2); the market had 37% (BOS −205, by 5.5). MOUSSA's
uncapped best bet (ATL +171, edge +87) and V2's capped bet lost. Questions: were McCollum's and Dort's absences
applied, were Boston's newer players and Tatum's minutes valued right, and is anything Cup-specific?
**Procedure.** The three models rebuilt from the 340 games before the tip (as the picks saw them), the game's
injury report run through `injuries()`, then `predict` with it, without it (full health), and with each side's
actual minutes. Each team's projected rotation against who played. Then, as the shrinkage behind Atlanta's
replacements is untested, the game backtest with `opts.shrink` (`SHRINK_MIN`, 150 now) at 75–2,000 minutes on
both seasons (1,152 games last season, 264 this one), per-game log-loss against 150, paired bootstrap (2,000
draws, 90% range).
**Result.** The rebuild matches the ledger: 0.607 / 0.691 / 0.492. **No bug.** All five Atlanta players listed Out
were applied to Atlanta (`missing`: Dort, Newell, McCollum); the game isn't neutral (ESPN `neutralSite` false), so
the usual home edge applied (log-odds 0.122, about 3 points of win chance). Nothing Cup-specific in the model.
Boston's newer players were on Boston (George 19 games, Robinson 17; Tatum 21).

| | MOUSSA | BONES | V2 |
|---|---|---|---|
| Atlanta, full health | 60.4% | 59.3% | 40.6% |
| As listed (the pick) | 69.1% | 60.7% | 49.2% |
| As listed, actual minutes for both | 69.9% | 62.7% | 50.0% |
| Without home court | 66.4% | 57.7% | 46.2% |

- **Minutes aren't the cause.** Boston's projection spread about 39 minutes over five reserves who didn't play
  (Garza, Conley, Cenac, Harper, Carter, each averaging ~10 in the games they played), which cut Tatum to 31 (played
  37), George to 27 (34), White and Pritchard to 26 and 25 (32, 33). Atlanta's starters were cut the same way (its
  top four projected 126, played 146). With the minutes actually played, the picks move less than 2 points.
- **The absences made Atlanta stronger.** MOUSSA rates McCollum 9.0 and Dort 8.8 a 36 (league 11.8); their 41
  minutes went to Kispert (+8.3, 14.2 a 36 on 205 minutes), Ejiofor (+7.6, 13.2 on 222), Johnson (+6.7) and Daniels
  (+5.7, 17.1). Atlanta's MOUSSA 74.5 at full health, 78.7 as listed: +9 points of win chance. V2 the same (+9);
  BONES +1 (it rates McCollum 12.8). The T44 question again, the other way round: here the absent creator rates
  below his replacements.
- **The base gap is T31's.** At full health MOUSSA rates Atlanta #15 of 30 and Boston #19, while Boston's point
  differential (+8.3) is #4 and Atlanta's (+3.4) #9. T31 found Boston's defense belongs to no player. In this
  season's backtest (who sat known) Boston has won about what each model expected (MOUSSA +1.2 wins over 18, BONES
  −0.2, V2 −0.4), so it isn't a steady miss yet; Atlanta has beaten it (+1.7 to +3.7 over 16).

Shrinkage, log-loss per game against 150 minutes (BONES / MOUSSA / V2):

| `SHRINK_MIN` | Last season (1,152) | This season (264) |
|---|---|---|
| 75 | −0.0022 / −0.0024 / −0.0023, all beyond noise | −0.0024 / −0.0023 / −0.0023 |
| 300 | **+0.0020 / +0.0023 / +0.0019**, all beyond noise | +0.0025 / +0.0019 / +0.0018 |
| 500 | **+0.0032 / +0.0037** / +0.0028 (V2 [−0.0003, +0.0058]) | +0.0040 / +0.0027 / +0.0025 |
| 750 | +0.0039 [0.0000, +0.0076] / **+0.0046** / +0.0031 | +0.0048 / +0.0029 / +0.0026 |
| 1,000 | +0.0041 / **+0.0050** / +0.0030 | +0.0052 / +0.0027 / +0.0025 |
| 2,000 | +0.0036 / +0.0048 / +0.0018 | +0.0051 / +0.0012 / +0.0011 |

Every model, both seasons, the same way: heavier is better up to about 500–1,000, then flat or falling. This
season's ranges all include 0 (e.g. MOUSSA at 500 [−0.0044, +0.0098]). It doesn't fix this game: at 500 the picks
are 61.1% / 72.1% / 49.8% (Kispert and Ejiofor still rate above McCollum and Dort; the refit slope is steeper).
**Status.** The Atlanta pick is model behavior (T31's Boston defense, plus replacements rated above the absent
creators), not a bug; the user accepts it (Dec 9): a model that charges missed shots won't love Boston's
three-heavy offense. **`SHRINK_MIN` 500 adopted** (the user's call, Dec 9): better on both seasons for all three
models, beyond noise last season for BONES and MOUSSA. It moves every rating with under ~1,000 minutes; the cache
doesn't need re-reading (ratings are built at load). **Re-run** mid-December with T20 (the shrink target, as the
two interact), and again at the season's end: back to 150 (or another value) if the data changes.
**The user's read, for later (Dec 9).** Starters play more in high-stakes games: Tatum 37 and George 34 here against
31 and 27 projected, and much more so in the playoffs, where rotations shrink to 7–8. The projection averages the
last 10 regular-season games, so it spreads minutes over a deep bench. Test when there are games to test on: Cup
knockout games (both seasons, about a dozen) and the playoffs (last season's first, as a backtest of a tighter
rotation: the top 7–8 by minutes scaled up to 240, against the usual projection).

### T46: The NBA Cup final isn't a season game (Dec 11)
**Basis.** The desk's Dec 11 review, the user's call: the Cup final (tonight, SA vs BOS) isn't part of the regular
season, unlike the group games, quarterfinals and semifinals, so it shouldn't count in standings or players' season
MOUSSA (or BONES / V2). It should stay on the board, in the recap and in the picks.
**Procedure.** How ESPN marks it, in the monthly scoreboards, a team's schedule and a player's game log. Then the
filter (`SB.api.isCupFinal(e)`) on every season loader, and last season's backtest at `SHRINK_MIN` 500 with and
without its final (401809839, SA vs NY, Dec 16, 2025).
**Result.** ESPN files the final under the regular season (season type 2, slug `regular-season`) like any other
game; only its competition type gives it away: `{ id: "39", abbreviation: "CC", slug: "commissioners-cup" }`, note
"NBA Cup Championship" (the other Cup games are "STD"). Game logs list it in the regular season too, with
`eventNote` "NBA Cup Championship". Over three seasons' scoreboards the filter catches exactly the three finals
(401734908 MIL vs OKC, 401809839 SA vs NY, 401909456 SA vs BOS). Left out of: the pick model's season and the
backtests (`seasonGames`, `pastSeason`; so Standings' records, the team page and the Bone Zone, which read it),
Standings' games left (Proj would otherwise have played tonight's final as a regular-season W-L), Rankings › NBA
season (totals, per 36, Movers), the player drawer's games, and `SB.api.gamelog` (season highs, streaks).
Last season's final was in the backtests and the ratings:

| | BONES | MOUSSA | V2 |
|---|---|---|---|
| Log-loss with it (1,152 games) | −0.6144 | −0.6070 | −0.5922 |
| Without it (1,151) | −0.6143 | −0.6069 | −0.5921 |
| Largest per-36 move | M. Robinson −0.57 | M. Robinson −0.60 | M. Robinson −0.58 |

The other 1,151 games' predictions don't move beyond 0.0002 a game; the fitted slope is the same.
**Status.** **Data fix**, no backtest gain needed (the user's rule for correctness changes). Nothing needs
re-reading: the filter works on the game list at every load, and the per-game cache keeps the final's rows for the
board. Not changed: the expected-points table (`js/xpts.js`) still takes the final's shots, which are shots like any
other. Found along the way, not changed: the picks give the listed home team the home edge at neutral sites too
(tonight BOS, about 3 points; last season's semifinals and final were all neutral): dropped the same day by the
user's call, T47.

### T47: No home edge at a neutral site (Dec 11)
**Basis.** Found in T46: the picks gave ESPN's listed home team the home edge (log-odds ~0.11, about 3 points)
even at a neutral site, such as tonight's Cup final in Las Vegas, where BOS is only listed as home. The user's call
(Dec 11): drop it.
**Procedure.** `predict(..., ctx)` takes `ctx.neutral` (the board's picks, the late-locked picks and the Bone Zone
pass ESPN's `neutralSite`); the season and last-season loaders keep each game's `neutral`, the backtest gives a
neutral game no home term (`hl` 0) and leaves it out of the home record the edge is fit from. Backtest with and
without, at `SHRINK_MIN` 500, the Cup final left out (T46).
**Result.** Last season had 5 neutral games (Nov 2, 2025 abroad; the two Cup semifinals, Dec 13–14; Jan 15 and 18,
2026 abroad), this season 1 so far (Nov 7, 2026). Log-loss on them:

| | BONES | MOUSSA | V2 |
|---|---|---|---|
| Last season, 5 games, in all | −0.099 | −0.096 | −0.099 |
| This season, 1 game | +0.058 | +0.057 | +0.061 |
| Per game, every game (last / this season) | −0.0001 / +0.0002 | −0.0001 / +0.0002 | −0.0001 / +0.0002 |

The season's home edge barely moves without them (last season 0.210 → 0.209, this one 0.111 → 0.114). Tonight
(SA vs BOS, BOS listed home): BOS 44.5% → 41.7% (BONES), 31.5% → 29.1% (MOUSSA), 30.8% → 28.5% (V2); every
metric already had SA. The board shows SA 58% (BONES).
**Status.** **Adopted** as a correctness fix (the user's call, Dec 11): six games can't judge it either way
(last season's listed home teams won more of theirs than an even edge says, this season's didn't). Nothing needs
re-reading.

### Mid-December re-runs (Dec 13)
**Procedure.** Every mid-December row of the queue at once, on last season (1,151 graded games) and this one (285,
through Dec 12). The app's own engine and backtest, run in bulk outside the page on saved play-by-play; it reproduces
the page's numbers exactly. Log-loss per game against today's setting, paired bootstrap (2,000 draws, 90% range);
\* = beyond noise, + = the alternative is better.

| Test | Alternative | Last season | This season | Result |
|---|---|---|---|---|
| T17 | 25% of opponents' makes and misses to the defense (MOUSSA) | +0.0017 \* | −0.0036 | Rejected again. Team repeatability (odd/even, halves): −.14 / .00 last season, .37 / .24 this one |
| T18 | (team residual against V2, first half to second half) | r .37 | r −.12 | Not steady; no change |
| T20 | Thin samples toward 100% of average, not 70% | −0.0063 / −0.0061 / −0.0076 \* | −0.0060 \* / −0.0046 / −0.0071 | 70% confirmed over 100% |
| T20 | ...toward 50% | +0.0024 / +0.0025 / +0.0025 \* | +0.0024 / +0.0011 / +0.0019 | Better on both for all three; a proposal, not adopted |
| T24 | Miss charge 1.1 / 0.8 (MOUSSA) | −0.0019 \* / +0.0012 | +0.0002 / −0.0040 | Full charge stays |
| T26 | Recovery 32.8% flat (MOUSSA / V2) | +0.0013 / +0.0022 \* | −0.0024 / −0.0002 | Stays at 27% |
| T30 | Missed games counted as zeros | +0.0013 / +0.0022 / +0.0019 | −0.0127 / −0.0112 / −0.0107 \* | Played-only stays |
| T32 | 25% team defense | +0.0086 / +0.0113 / +0.0071 \* | +0.0037 / +0.0027 / −0.0026 | Better last season, noise this one; the same signal as T49's floor share |
| T33 | V2 against MOUSSA | +0.0148 \* | +0.0048 | **Settled:** both seasons now agree, and V2 was ahead in each of the four seasons before them |
| T35 | Zero-sum rebounding by position in V2 | −0.0005 | −0.0093 | Stays off |
| T36 | Back-to-back splits, fit on the other season or on 2021–25 | −0.0025 to +0.0004 | −0.0039 to 0.0000 | No split helps; see below |
| T38 | Possessions counted twice | −0.0007 \* | +0.0001 | Counted once stays |
| T39 | Every offensive foul, not charges only | +0.0024 \* | −0.0032 [−0.0072, +0.0009] | **The re-run trigger is hit:** charges only's gain this season has faded to within noise. V2 left as is (the user's instruction, Dec 13) |
| T42 | V2 without assist by difficulty / late-miss sharing | −0.0012 / −0.0015 \* | +0.0018 / −0.0003 | Both stay |
| T45 | `SHRINK_MIN` 150 / 1,000 | −0.0031 / −0.0036 / −0.0028; +0.0008 / +0.0012 / +0.0002 | −0.0034 / −0.0014 / −0.0014; +0.0007 / −0.0007 / −0.0008 | 500 stays |

Three numbers are BONES / MOUSSA / V2; with one \* after them, at least one is beyond noise.
**T30, the injury log** (93 games since Nov 25, players who usually play 15+ minutes): day-to-day 57, 67% played, 32.3%
of minutes lost (guess 30%); Out 161, 6% played, 94.6% lost (guess 92%). Both guesses stay.
**T36, a note.** A second night cost V2's teams more in earlier seasons (logit −0.36, −0.18, −0.31, −0.41 in 2021–22 to
2024–25) than in the last two (−0.09, +0.02). Found while checking: the live picks never pass `predict` who is on a
back-to-back (main.js, bonezone.js and standings.js send no `b2bHome` / `b2bAway`), so V2's rest term only exists in
its backtest. It fits to −0.02 this season, so no pick is affected.
**Locked picks** graded by all three (84 games since Nov 27): BONES 47, MOUSSA 50, V2 53 right; log-loss −0.698 /
−0.725 / −0.702.

### T48: High-stakes games against the market (Dec 13)
**Basis.** MOUSSA had ATL at 69% (market about 37%) on Dec 8 and SA at 82% (market about 59%) on Dec 11, and lost both.
**Procedure.** Each model's win chance against the no-vig moneyline in ESPN's feed: last season 967 ordinary games and
98 stakes games (7 Cup knockouts, 6 play-in, 85 playoffs with a line), this season 279 and 7. Then, for the user's read
(T45), a tighter rotation in the postseason: the top 7, 8 or 9 projected players scaled to 240, and a confidence
scale, over five postseasons (2021–22 to 2025–26, 452 games).
**Result.** Average distance from the market, in points of win chance; lean: the model's pick less the market on it.

| | Ordinary, last season | Stakes, last season | Ordinary, this season | Cup, this season (7) |
|---|---|---|---|---|
| BONES | 11.8 (lean +2.3) | 12.5 (+1.2) | 11.0 (+1.2) | 8.9 (+2.2) |
| MOUSSA | 10.1 (+1.4) | 10.8 (+2.2) | 10.3 (+4.0) | 19.0 (+16.2) |
| V2 | 9.3 (+2.4) | 9.1 (+3.6) | 8.9 (+3.0) | 14.2 (+13.3) |
| V3 (T49) | 6.3 (+2.1) | 6.1 (+1.3) | 5.7 (+1.7) | 7.3 (+1.0) |

- The gap isn't larger when the stakes are. This season's Cup stands out for MOUSSA and V2, on 7 games.
- Last spring every model's playoff favorites won 13–14.5 points less than it said (±5.4). Over the four postseasons before,
  V2's favorites ran from −5 to +2, so that was mostly one spring.
- Starters do play more: the top five play 1.9 minutes over projection in the playoffs and 1.4 in this season's Cup,
  against 0.4–0.8 under it in ordinary games. It doesn't explain the misses. Log-loss with an 8-man rotation, against the
  usual one, pooled: MOUSSA +0.0028, V2 +0.0007, V3 0.0000, all within noise (last spring +0.020, most earlier springs
  worse). Seven men is no better. With the minutes really played, the Cup games come out worse.
- Trimming postseason confidence by a quarter helps MOUSSA (+0.0064 [+0.0008, +0.0123]) and V2 (+0.0103 [+0.0033,
  +0.0178]) over five postseasons, not every spring (both worse in 2023–24, MOUSSA in 2022–23 too). V3 doesn't need it (+0.0028, within noise).
**Status.** No change. **Re-run** after the playoffs: the postseason confidence trim for MOUSSA is the one to decide by April.

### T49: MOUSSA V3 (Dec 13)
**Basis.** The user: V2 stays as it is; build a V3 that beats MOUSSA and V2 on last season and this one.
**Procedure.** To keep the two target seasons honest, V3 was searched for on 2023–24 and 2024–25, which no test had
used, then frozen and run on last season and this one. 2021–22 and 2022–23 were added later for the carry-over. Each
season: the regular season without the Cup final, about 1,150 graded games.
**What was found** (against V2, the two search seasons):
- **On-floor margin.** A team's scoring while a player is on the floor predicts as well as V2 by itself over a full
  season (−0.6063 / −0.6052 against −0.6081 / −0.6051), and V2 has none of it. Adding it: +0.009 on both. MOUSSA's own
  swing does as well as points, so that is the form used: each of the ten gets 20% of every swing, his side's sign.
- **Steals.** V2's steal credit is worth about three times its size (+0.0051 / +0.0053 alone); best at 3–4 times.
- **Thin samples.** Toward 0, not 70% of average: +0.0030 / +0.0052 with the floor share in.
- **Last season's rating.** Half of it as the starting point for a player's first 500 minutes' worth of weight: +0.011 a
  game over the first 285 graded games and +0.0036 over the season, better in all four season pairs tested (2022–23
  to 2025–26). Larger shares help early and cost later.
- **Dropped.** Half credit for offensive rebounds (first frozen version had it): +0.0002 over five pooled seasons, so
  V2's price stays. Also no better: weights on every other kind of credit, opponents' or own shooting luck,
  recency, schedule strength, other minutes windows, per-minute ratings (worse).
**Result.** The app's own backtest; V3's log-loss change per game:

| Season | Graded | Winners: BONES / MOUSSA / V2 / V3 | V3's log-loss | Against MOUSSA | Against V2 |
|---|---|---|---|---|---|
| 2021–22 (no carry-over) | 1,152 | 741 / 744 / 765 / 786 | −0.6062 | +0.0279 \* | +0.0105 [+0.0037, +0.0173] \* |
| 2022–23 | 1,151 | 698 / 730 / 741 / 754 | −0.6304 | +0.0168 \* | +0.0056 [−0.0008, +0.0123] |
| 2023–24 | 1,149 | 761 / 756 / 770 / 792 | −0.5856 | +0.0334 \* | +0.0200 [+0.0130, +0.0271] \* |
| 2024–25 | 1,152 | 732 / 752 / 770 / 802 | −0.5799 | +0.0417 \* | +0.0208 [+0.0124, +0.0287] \* |
| **2025–26 (last season)** | 1,151 | 774 / 772 / 791 / **817** | −0.5732 | **+0.0338 \*** | **+0.0190 [+0.0107, +0.0276] \*** |
| **2026–27 (this season)** | 285 | 187 / 192 / 189 / **191** | −0.6020 | +0.0047 [−0.0161, +0.0274] | **−0.0002 [−0.0175, +0.0185]** |
| Pooled | 6,040 | | | +0.0295 \* | **+0.0145 [+0.0113, +0.0178] \*** |

The lineup test agrees on all six (this season .066 against V2's .061, last season .085 against .079). V3 is also the
closest to the market, 6 points away on average against 9–10 (T48), and in the postseason it beats V2 by 0.0190 a game
over five springs.
**The honest reading.** The goal was both seasons. Last season is won beyond noise. This season V3 ties V2, and the part
that costs it is the floor share (−0.0135 this season, just beyond noise; better in all five seasons before, +0.0056
pooled, beyond noise). It wasn't tuned away: nothing about this season explains it, and 285 games swing this much (2022–23
was also behind V2 at this point, −0.006, and finished ahead). This season was looked at three times: the first
frozen version (−0.0074 against V2), with the carry-over (−0.0019), and the final (−0.0002). Last season was clean for the
first frozen version (+0.0175 over V2); it was one of the four seasons the carry-over was then chosen on.
**What it does to players** (V2 rank → V3, this season, 250+ minutes): V3's top five are Wembanyama,
Dončić, Sengun, Giannis and Curry (V2's had Clingan, now 8th, for Dončić, who was 6th). Up: LaMelo Ball 212 → 68, Josh Hart 221 → 91, Reed Sheppard 169 → 53, Dyson Daniels
29 → 6. Down: Sabonis 26 → 179, Bamba 23 → 180, M. Wagner 116 → 250. Last season Caruso 184 → 35, Cason Wallace 118 →
22, Claxton 58 → 189. Credit moves from bigs whose teams lose their minutes to guards and wings whose teams win theirs.
None of this was a target.
**Status.** **Built as version 4**, MOUSSA V3 (`SB.impact.M3`, rows [11] [12], `js/moussa3-prior.js`), beside the others.
BONES, MOUSSA and V2 are unchanged to the last digit (34,734 player rows compared). CACHE_VERSION 38 re-reads this
season. The Bone Zone and best bets still compare MOUSSA and V2 only. **Re-run** in mid-January and at the season's end.

**Early check on the floor share (Dec 27).** In MOUSSA 11 of the top 50 play for teams with a losing point differential, against 153 of
the 318 players ranked (SPENCER 21, BONES 20); without the floor share it would be 18. Rebuilt this season's 465 games with the
share at other sizes (at 20% the rebuild matches every saved row); MOUSSA's log-loss a game less each version's (above 0: 20% is better):

| Share | All 387 graded | The first 285 | Since Dec 13 (102, unseen) |
|---|---|---|---|
| None | −0.0017 [−0.0110, +0.0079] | −0.0043 | +0.0055 [−0.0138, +0.0249] |
| 10% | −0.0023 [−0.0058, +0.0014] | −0.0033 | +0.0006 |
| 30% | +0.0026 [+0.0002, +0.0050] | +0.0032 | +0.0008 |
| SPENCER | +0.0052 [−0.0097, +0.0198] | +0.0012 | +0.0161 [−0.0163, +0.0478] |

The share's cost is within noise now, and since Dec 13 it leans the other way. (On the first 285 this rebuild finds −0.0043, not the
−0.0135 recorded on Dec 13; not traced.) Players on winning teams rank higher because of it: that's what the share does.
**Status (Dec 27).** Kept at 20%. The mid-January re-run stands.

### T50: V3 takes the MOUSSA name (Dec 13)
**Basis.** The user: is there anything in MOUSSA that V3 hasn't improved on? If not, V3 becomes MOUSSA.
**Procedure.** Six seasons, 6,040 graded games. Both rating gaps in one fit, weights from the other five seasons; the
two compared by slice; each metric against the same game's margin; each player's rating in odd games against even.
**Result.** MOUSSA V1 against the new one:
- **Nothing left to add.** The mix is +0.0006 [−0.0003, +0.0014] over V3 alone, and gives V1 a slightly negative weight.
- **Every slice goes to V3 beyond noise:** early, middle and late season; nobody out, 1–2 out and 3+ out; V1's close
  calls, middling ones and 75%+ ones. Where they split: 522 to 337 over six seasons, 102 to 55 last season, **21 to 22 this season**.
- **Same games.** The winner had the higher team total in 98.9% of last season's games (V1 98.3%); team totals a game
  follow point differential as closely (r .984 against .980; this season .972 against .974).
- **What V1 does better.** Its player ratings repeat better: odd games against even, r .787 to .743 last season (251
  players), .485 to .422 this season (223). Likely the steals and the floor share, which are noisier by nature.
  It's also easier to explain: V3 credits and charges players for plays they had no direct part in.
- **A bigger scale.** The floor share hands each side a whole extra swing in total, so team totals run about three times V1's
  (DEN +95 a game, not +29). Compare ranks across the metrics, not raw numbers; sport-adjusted Rankings go by rank already.
- **This season alone doesn't settle it:** +0.0047 [−0.0161, +0.0274], within noise.
**Status.** **Swapped**, the user's call. Names only: no formula, saved number or stored key changed. MOUSSA's locked-pick record
starts over on Dec 13; V1 keeps its own and goes on logging picks off the pages. The Bone Zone and best bets moved to the new MOUSSA
and V2. **To undo:** `NAMES`, `SHOWN` and `asShown` in js/engine.js, `ZONE` in js/bonezone.js.

### Late-December re-runs (Dec 22)
**T28, the best-bet cap.** Bets locked at each night's first tip, Nov 28 to Dec 21, three NBA metrics together, one unit
a bet. Capped at 50%: 14–25, +2.37 units, closing line value +2.28% (beat the close 19 of 39). Uncapped: 12–27, −3.88
units, +2.57% (20 of 39). On the 15 bets where the two differ: capped +7.22, uncapped +0.97. NFL: capped +2.58,
uncapped −2.93. The cap stays. The closing line value is the same either way, so its lead in units is mostly results,
on few bets.

**N05, the live NFL picks.** Log-loss a game against the market's on the same games:

| Week | Games | Picks right | Market's favorite right | Ours against the market |
|---|---|---|---|---|
| 13 | 14 | 8–6 | 9–5 | −0.144 |
| 14 | 15 | 10–5 | 10–5 | +0.040 |
| 15 | 15 | 9–6 | 9–6 | +0.025 |
| To date | 45 | | | −0.021 [−0.070, +0.026] |

Since week 14: +0.032 [−0.018, +0.084] over 30 games. The week-13 flag is lifted: level with the market, within noise.

**I11, non-regulars past their sport's best.** Rankings' Players view, Dec 11 to 21 (11 nights, two NFL Sundays), scored
with the rule and with the old one (`opts.gap`).

| Top 5, 11 nights | NBA | NHL | NCAAM | Soccer | NCAAF | NFL | χ² |
|---|---|---|---|---|---|---|---|
| Expected (games' share) | 16.2 | 18.2 | 10.9 | 3.0 | 2.1 | 4.6 | |
| Old (raw gap) | 14 | 21 | 12 | 3 | 1 | 4 | 1.49 |
| New (rarity) | 14 | 21 | 13 | 3 | 1 | 3 | 2.27 |

The two rules differ on one spot, Dec 21's: the old one puts NE's kicker (Borregales) in the top 5, the new one has him
16th. One non-regular made a top 5: Adam Fantilli, two goals and the overtime winner, third on Dec 21. Sport shares are
within noise of games' share under both. **Keep.** Re-run at the season's end.

### Best-bet cap and NFL picks, re-run (Dec 28)
**T28, the cap.** Asked by the user: MOUSSA's uncapped bets passed its capped ones (8–6, +11.5 units against 7–7, +1.5, since Dec 13).
**Live.** The two differ on four nights: DAL +250 and POR +358 lost, LAL +217 and OKC +840 (Dec 27) won, for +8.57 units against −1.51
capped. Without OKC: +0.17 against −0.51. NFL, four slates that differ: uncapped 0–4, capped +1.51.
**Backtest.** Every graded game with a DraftKings closing line, last season (973 games, 130 nights) and this one (399, 54), each season
with the slope and rest term fit on the other; each night's biggest edge, one unit.

| | MOUSSA last / this | SPENCER last / this |
|---|---|---|
| Capped at $50 | +16.6 / +11.9 | +8.1 / +10.1 |
| Uncapped | +7.2 / +0.3 | −13.1 / +7.5 |
| Odds under +300, no cap | +27.2 / +15.8 | +11.3 / +26.2 |

- Uncapped less capped, per night, both seasons: MOUSSA −0.114 [−0.231, +0.007], SPENCER −0.130 [−0.375, +0.119].
- MOUSSA's edges over $50: 52 bets, 9 won, −23% a bet. Under $50: 997, −0.6%. So most of its edges are no better than the price.
- **OKC flatters the capped side here:** this slope makes OKC a $42 edge, under the cap; live it was $76. Counted as live, MOUSSA's
  capped total this season is +2.5, the two-season gap about −0.06 a night, and the edges over $50 are 10 of 53, −7%.
- **Odds instead of edge:** under +300 leads the cap in all four columns, but by +0.079 [−0.100, +0.244] a night for MOUSSA and +0.105
  [−0.096, +0.298] for SPENCER, within noise. +300 is the best or near it of six cutoffs tried on these same games (+150 to +400; SPENCER's
  gain is gone by +400), so it needs new nights.
- Log-loss a game, model / market: MOUSSA −0.5759 / −0.5710 last season, −0.6087 / −0.6174 this one.
**Status.** **Cap kept.** Under +300 is a candidate, not adopted: tracked from Dec 28 for MOUSSA and SPENCER (`sb.bestBets`, tag `o`,
`ODDS_CAP`), for the record only. Compare the three on the same nights, from Dec 28, in units and closing line value.

**N05, the live NFL picks.** Week 16 without Monday's NYG–DET: 11–4, the market's favorite 13–2; log-loss a game against the market
−0.047 [−0.109, +0.011]. Sunday alone 6–3 against 8–1. LAC–MIA is most of it: 57% Miami against the market's 34–35% (margin alone 50%, the QB
layer +2.3 points), Miami lost 22–20. Weeks 13–16, 59 games: −0.030 [−0.072, +0.009]; since week 14 +0.006 [−0.035, +0.046]. Margin alone:
−0.008 over the 59. On the 12 games since week 14 with a QB move of 3+ points, ours is +0.047 on the market and margin alone −0.053: the QB
layer is helping where it moves most. **Keep.**

### Early finals and week 16 (Dec 29)
**I09, a finish in doubt under a game just starting.** Dec 28: MIN–DEN's first quarter (45–47) took the top spot from NYG–DET, 10–14
with 6 minutes left (44, New York at 6%), for 2 minutes, and again after 10–17. Replayed Dec 20–23 and 25–28 every 2 minutes, 4,180 minutes
with two or more games live: a top game in its first third over a one-score game (5 points in basketball, a goal in hockey) in its last
sixth with the trailing side at 4%+. Found at 9 of about 2,090 readings, 0.4%; in 7 the trailing side was at 4–8%, the other 2 were DEN–LV
24–30 (14–15%), 2 points short. **No change.**

**N05, week 16 complete.** NYG 10–17 DET, ours 69% on Detroit against the market's 73%. The week: 12–4, the market's favorite 14–2,
−0.048 a game against the market. Weeks 13–16, 60 games: −0.030.

**College football rows out of order (a bug, not a test).** DUKE–ARIZ, the Holiday Bowl: ESPN files a timeout from 1:55 left before the
plays from 9:03 on, and stamps a blocked field goal with the score from Duke's touchdown two plays later. `buildTape` then reads 14–17 on the
kick and 14–24 for the plays from 9:03 to 1:55, and the replay stands still at 9:17 from 7:01 to 7:21 PM. Arizona's kicker is charged −37.3 for
Duke's touchdown; with the timeout moved to its place he's at +0.8 and Duke's Sheppard goes from +5.7 to +29.7. Of 181 games from Nov 26
to Dec 28, 4 of 105 college ones have a timeout out of place (2 change players' credit much: this one and UVA–NU) and none of 76 NFL ones. **Fixed** (Dec 29,
`placeTimeouts` in js/engine-nfl.js, college only).

### N20: Our live NFL win chance in the last seconds (Dec 22)
**Basis.** Dec 21, NE 23–20 KC. Down 4 with 1st and goal at the 9 and 13 seconds left, NE was .67 on our number (N09) and
.36 on ESPN's, so the winning touchdown earned less than half what it would have. Then KC, down 3 with 5 seconds left and
a 68-yard kick to come, was .37 on ours and .07 on ESPN's, so the miss cost Justin Tucker 35.3.
**Procedure.** This season's 222 games: each fourth-quarter snap's log-loss, ESPN's chance less ours (above 0: ESPN's is
better), 90% ranges by game; and how often the trailing team won against what each said.

| Time left | ESPN less ours |
|---|---|
| Under 10 seconds | −0.025 [−0.168, +0.110] |
| Under 30 seconds | −0.007 [−0.069, +0.055] |
| Under 1 minute | −0.006 |
| Under 2 minutes | 0.000 |
| Under 5 minutes | +0.003 [−0.008, +0.015] |

| Trailing by 1–3 | Ours | ESPN's | Won |
|---|---|---|---|
| Last 10 seconds (30 snaps) | .363 | .227 | .267 |
| 10–30 seconds (70) | .374 | .277 | .257 |
| 30–60 seconds (91) | .304 | .232 | .231 |

Trailing by 4–8, ours is the closer one early on and both run near the results (.106 / .111 / .102 against .073 / .123 / .134).
**Reading.** Ours gives a team down a field goal too much hope in the last minute, by 7 to 12 points, on 23 to 35 games.
Overall it's level with ESPN's, so swapping ESPN's in wouldn't help. The gap has a football reason: the ball's expected
points count in full however little time is left to use them.
**Status (morning).** No change; versions that fade the ball's worth to be tested.

**The versions (Dec 22, evening).** Snaps in the last two minutes, week 4 on; the change in log-loss a snap against the
live number, fit on one season and graded on the other. Eleven versions: the ball's worth fading with the clock (alone,
with a tighter spread, or only for the trailing team), recalibrations, and chances built from kick length and plays
left. In the last minute, graded on 2026 / 2025, the fades lost beyond noise (−0.033 / −0.019), a free-form curve lost
(−0.045 / −0.022) and recalibrating lost (−0.017 / −0.029). None won on both. Only one part did, in the last ten
seconds: the field-goal chance for a team down 1–3 (+0.017 / +0.094).
**The rule.** Down 1–3 with the ball, the offense's chance is N10's make chance from that spot, halved when the kick only
ties; in full from 10 seconds down, fading out by 20. Nothing fitted. Since the window was picked after seeing 2025 and
2026, it was judged on seasons not looked at:

- **2024: failed** as first written (−0.146 a snap where it applies, 32 games). One game did it: out of range, 65 yards
  away with 6 seconds left, the rule said 0% and the team won. It was ahead over the other 31 games together. A 4%
  floor (a long heave) was added, so 2024 no longer counts as unseen.
- **2022 and 2023: passed**, with nothing changed after:

| Where the rule applies | Snaps (games) | Change in log-loss a snap | Old said | Rule says | ESPN's | Won |
|---|---|---|---|---|---|---|
| **2022 + 2023 (unseen)** | 108 (55) | **+0.162 [+0.076, +0.257]** | .504 | .391 | .306 | .324 |
| 2022 | 49 (24) | +0.271 [+0.121, +0.437] | .448 | .268 | .223 | .245 |
| 2023 | 59 (31) | +0.072 [−0.010, +0.156] | .550 | .493 | .375 | .390 |
| 2024 | 73 (32) | +0.007 [−0.113, +0.138] | .457 | .391 | .287 | .438 |
| 2025 | 73 (30) | +0.162 [+0.101, +0.235] | .465 | .410 | .321 | .370 |
| 2026 | 40 (18) | +0.077 [−0.070, +0.204] | .455 | .412 | .307 | .375 |

Over the whole last minute of 2022 and 2023: +0.011 [+0.005, +0.019].
**Status.** **Adopted** (Dec 22; `lastKick` in js/nflstat.js), regulation only. Still a little generous to the trailing
team. It doesn't touch a team down 4–8 (the other half of the Dec 21 case): no version of that helped.

**Dec 26, down 4–8 near the goal.** Dec 24, HOU 17–13 PHI: with 16 seconds left at the Houston 20 ours was 49%, ESPN's 26%. Five seasons
(2022–26), last 2:00, ball inside the 40, no pre-game line: under 20 seconds ours 19.8%, ESPN's 26.5%, won 19.7% (157 snaps, 70 games);
20–40 seconds 21.2 / 29.2 / 28.0 (236, 109). ESPN's log-loss less ours +0.079 [−0.037, +0.206] and +0.052 [−0.013, +0.126]. Where ours said
40%+ under 20 seconds, it averaged 59% and 36% won, but that's 18 games. No change; look at that corner again at the season's end.

### Dec 23 re-runs: T03, I05, I06, I07
**T03, BONES blended with point differential.** Both slopes and the mix fit on one season, graded on the other (last
season 1,151 games, this one 359 through Dec 22). Change in log-loss a game against the metric alone, 90% ranges, \* = beyond noise.

| Metric | Mix fit on last season | On this season | Mix fit on this season | On last season |
|---|---|---|---|---|
| BONES | 40% BONES | +0.0153 [−0.0068, +0.0353] | 45% | +0.0277 [+0.0168, +0.0386] \* |
| SPENCER | 55% | −0.0015 [−0.0156, +0.0114] | 85% | +0.0100 [+0.0071, +0.0131] \* |
| MOUSSA | 85% | −0.0016 [−0.0051, +0.0019] | 100% | 0 |

The weight now holds from season to season for BONES, though a fifth of a season alone still puts it anywhere from 0 to
55% (last season). Winners on last season: BONES 773, blend 812, SPENCER 789, MOUSSA 817 of 1,151; on this one 230, 233, 235,
242 of 359. The blend stays behind MOUSSA beyond noise on both (−0.0174, −0.0234). MOUSSA has nothing to gain from
point differential. **Closed, not adopted:** the user dropped BONES's NBA picks from
the pages the same day, so only MOUSSA and SPENCER are compared from here on. BONES still locks picks unseen, like MOUSSA V1.

**I05, I06, I07.** Replays of Dec 13 to 22 (10 nights, two NFL Sundays, 236 games), 5,613 minutes with a game on. The
replays leave out My teams, and stakes come from today's projections or the log.

- **I05, stakes.** No minute had a decided game (trailing side under 3%) on top of a clearly closer one (tension .5+
  and .2 above it). **Keep.**
- **I06, crunch time from 10%.** Against the old 5%, the top spot differs in 106 minutes, over 41 games: the leader held on in 37. In
  the 4 comebacks (TB–BAL, TTU–MIA, ATL–WSH, NE–KC) the spot went to a close fourth quarter three times; only NE–KC
  (Dec 21, 3 minutes) lost it to a duller game, the Lakers' second quarter, by 3 points or less. **Keep.**
- **I07, fading swings.** Against the old hard window the top spot differs in 132 minutes; in 22 the game that lost it was
  the tighter one (tension .1+ more), by a few points. One-minute drops of 8+: 356, against 381. **Keep.**

### I13: Hockey's jump at 2:00 (Dec 23)
**Basis.** Dec 22: one-goal games sat in the 30s and 40s until 2:00 left, then leapt (NJ–NYR 32 → 62, BUF–PIT 33 → 55,
STL–TB 43 → 65). Over the ten nights, the median jump across 2:00 is 23 points for a one-goal game (20 games), 10 for a tie (16).
**Procedure.** Crunch time (and the no-fade rule for a one-goal game) from 3:00 and 4:00 instead of 2:00, hockey only.
Every third-period goal in the last five minutes that left the teams within one: did the game hold the top spot 15 seconds before it?
**Result.** On top for 5 of 18 goals now, 6 of 18 from 3:00 or 4:00. The top spot changes in 16 and 33 minutes. On Dec 22, from
3:00, BUF–PIT (4–3) would have outranked MTL–CBJ's overtime from 8:35:15 through its winning goal; now they were level at 63.
**Status.** **Rejected**: one goal better on 18, and overtime can lose the spot to a one-goal game.

### I14: Sudden death has no finish bonus (Dec 23)
**Basis.** A tied game in the last two minutes gets up to 14 index points of finish bonus (I09). Sudden-death overtime
(hockey, college football) is scored apart and gets none: STL–TB fell from 87 to 74 as overtime began, WPG–NSH stayed at 80.
**Procedure.** The same ten nights. The index 20 seconds before the end of a tied third period against 30 seconds into overtime;
then sudden death given the bonus its last seconds of regulation had (14 points, capped at 99; not tuned).
**Result.** Entering overtime the index fell in 15 of 24 games, by as much as 14 (median −1). With the bonus, the game that
ended in overtime held the top spot 15 seconds before the winner in 16 of 19, not 13: added SEA–PIT (Dec 18), NYR–NYI (Dec 20) and MTL–CBJ
(Dec 22). The top spot changes in 11 of 5,613 minutes. One cost: FLA–BOS's overtime would have taken the spot from CGY–BUF (Dec 15)
just before Calgary tied it with 4 seconds left.
**Status.** **Adopted** (the user's call, Dec 23; `finishOf` in js/watch.js): crunch time's top value (0.95 × 15, about 14 points)
while the game is in doubt, fading with the trailing side's chance as crunch time does. It touches the index only, not tension.
Checked in the Dec 22 replay as built: entering overtime, STL–TB 87 → 88, WPG–NSH 81 → 94, MTL–CBJ 68 → 78.

### T51: Do low-minute players' MOUSSA ratings hold up? (Dec 23)
**Basis.** MOUSSA's per-36 top 20 has several part-time bigs and defenders (Reed, Thybulle, Sharpe, Beringer, Kalkbrenner).
**Procedure.** Ratings through Nov 17 against ratings since, 249 players with 150+ minutes in each half; the top 50 of the
first half split at 24 minutes a game. How far each group fell, 90% bootstrap range for the gap.
**Result.** MOUSSA: the 14 low-minute players fell 6.7 a 36, the other 36 fell 4.5; gap −2.2 [−5.8, +1.4]. SPENCER −0.6
[−3.8, +2.6], BONES −2.5 [−5.0, +0.1] (6 players).
**Status.** Within noise; no change. **Re-run** at the season's end.

### I15: ESPN's win chance at the end of NBA games (Dec 24)
**Basis.** Dec 23: with the score and clock unchanged (87–82, 1:07 left) ESPN's chance for Boston went 7% → 3% as a foul was
called, and POR–BOS's index 67 → 39. Brooklyn, down 6 with 34 seconds left, was 11% (ours 1%), and SA–BKN jumped 41 → 70.
**Procedure.** 227 NBA games, Nov 20 to Dec 23, every play of the last two minutes of the fourth quarter and overtime. ESPN's
chance, ours (score, clock, possession) and their plain average, graded on who won; 90% ranges resample games. Then the index with
the average in the last five minutes: every 15 seconds in those games, and the top spot each minute of Dec 14 to 23 (all sports but
soccer).
**Result.** Log-loss in the last two minutes: ESPN −0.150, ours −0.140, the average −0.141; the average beats ESPN by
[+0.003, +0.014], ours alone by [−0.005, +0.023]. ESPN keeps the trailing side too alive: when it said 10–20%
(average 14.6%), they won 7.6%. Down 4 with 5–36 seconds left: ESPN 6.7%, ours 1.7%, actual 3.1% (42 games).
The index fell 15+ points and came back within 90 seconds 69 times with ESPN's, 58 with the average. The top spot changes in 20 of
5,395 minutes, over 10 games; the side ahead won nine (the tenth is POR–BOS, tied with 3 seconds left). Five of the 20 are
one-possession finishes (DET–BOS 114–116 with 5 seconds left) losing it to a football or hockey game.
**Variant**, chosen after seeing that: average only when the margin is 4 or more. Dips 54; those five minutes keep the spot,
15 change. Of 10 times a side came back from 4+ down in the last two minutes, the index differed in two when the deficit
stood: CHI–SA 51 → 40, POR–BOS 78 → 64.
**Replay as built** (13 days, Nov 28 to Dec 23, soccer included, 10,032 minutes): the top spot changes in 25 minutes, over 11
games; the side ahead won 10 (the other is POR–BOS). The new days, Nov 28 to Dec 13, weren't used to choose the variant.
**First night live (Dec 25).** SA–NY: at 89–84 with 23.6 seconds left it rated 55 (79 on ESPN's) and GB–CHI's third quarter (58) had
the spot; a steal and a three-shot foul later New York was within 3 and it was back on top. San Antonio won.
**Status.** **Adopted** (the variant; the user's call, Dec 24): `STEADY` and `wpOf` in js/watch.js. It touches the index only: the page
and BONES keep ESPN's chance.

### T52: Do steal-heavy MOUSSA ratings hold up? (Dec 26)
**Basis.** Ball hawks sit high in MOUSSA (Dyson Daniels 6th, Thybulle 10th, Caruso 14th), which pays steals more than SPENCER does.
**Procedure.** Like T51: ratings per 36 before and after Nov 20, 216 players with 200+ minutes in each half; the first half's top 50 split
at 1.6 steals a 36. 90% range for the gap in how far each group fell.
**Result.** MOUSSA: 18 steal-heavy players fell 4.5, the other 32 fell 4.1; gap −0.4 [−3.2, +2.6]. SPENCER −1.9 [−4.1, +0.3]. Across the
pool, steals and the rating correlate at .31 in MOUSSA, .07 in SPENCER. This tests staying power, not whether a steal is worth that much.
**Status.** Within noise; no change. **Re-run** at the season's end.

### Hockey shooters and the bets' lock (Jan 2)
**Basis.** Jan 1: the bottom of hockey's BONES was scoreless shooters (Marchand 5 shots, B. Tkachuk 6, Pastrnak 7). Is shooting
still punished? And MOUSSA's uncapped bet (DAL +510, won) had 34% when the bets locked at the first tip, but the pick had 22.5% at DAL's own.
**Procedure.** Every NHL game Dec 12 to Jan 1 (141): skaters' BONES by shots on goal. Every settled NBA best bet with a stored
lock (73, both models, all three rules): the chance at the lock against the same model's pick at that game's tip.
**Result.** All skaters average near zero whatever the shots: −0.3, −0.2, −0.1, +0.4, +0.2, 0.0, −0.3, +0.6 for 0 to 7+ shots
(1,326 to 37 games each). Scoreless nights do fall with shots (−0.6 to −9.1), but picking scoreless nights picks the misses; the goals
balance them. Bets: 7 of 73 moved 5+ points by their own tip, and 2 lost their edge (DAL for both models).
An early look at the two models since Dec 13: 148 games, MOUSSA 103–45 (−0.598), SPENCER 98–50 (−0.625); MOUSSA ahead by 0.027
a game [−0.002, +0.055], 15–10 where they split.
**Status.** **No change**: no shot bias, and the lock is fine. T49 stays due mid-January; T28's cap too (MOUSSA capped 8–11, −1.44 units;
uncapped 10–9, +14.74, 5.1 of it DAL).

### N21: The NFL stat in the playoffs (Jan 2)
**Basis.** The picks, our live win chance and the stakes stopped after week 18. Is the regular season's model good enough to carry on?
**Procedure.** Five postseasons (2021 to 2025 seasons, 65 games), each game predicted from every game before it, as weeks 19-22, with
nothing refit: margin + quarterback (scale 7.75) against margin alone (8) and, on the 39 games ESPN still has a line for, the spread.
Live: `WP_LIVE` against ESPN's chance on 9,453 snaps. Ranges are 90%, by game. Starters are the ones who played, as in N04.
**Result.**

| | Right | Log-loss |
| --- | --- | --- |
| Margin + quarterback | 45 of 65 | −0.590 |
| Margin alone | 46 of 65 | −0.609 |
| Margin + quarterback, games with a spread | 28 of 39 | −0.560 |
| The spread, same games | 27 of 39 | −0.583 |

The quarterback layer beats margin alone by 0.019 a game [+0.006, +0.034], and is level with the spread (+0.023 [−0.025, +0.075]).
Leaving week 18 out (resting starters) is worse, by 0.009 [−0.017, −0.001]. Our live chance beats ESPN's by 0.020 a snap
[+0.001, +0.040], ahead in four of the five years, most of it last season. A scale of 5 (more confident) fits these 65 games a little
better (−0.575): looked at after the fact, so not used.
**Replayed.** Last season's playoffs at eight moments, from the Monday after week 18 to after the Super Bowl: bracket, title odds
(adding to 100%), stakes, picks made and settled. This week's odds, stakes and picks match the old code's exactly.
**Found on the way.** NFL playoff overtimes are 15 minutes; the engine assumed 10, which put the start of one 5 minutes before the end of regulation.
**Status.** **Adopted.** **Re-run** after the Super Bowl.

### The cap, night by night (Jan 2)
**Basis.** The owner: uncapped is ahead on units and wins, probably by catching upsets. An early look at T28 and N16.
**Result.** Settled bets, split by whether the two rules picked the same side.

| | Same bet | Capped, where they differ | Uncapped, where they differ |
| --- | --- | --- | --- |
| MOUSSA | 7–5, +3.07 | 1–6, −4.51 | 3–4, +11.67 |
| SPENCER | 4–11, −6.22 | 7–8, +3.78 | 5–10, +10.80 |
| NFL stat | 5–7, −3.59 | 2–2, +1.51 | 0–4, −4.00 |

Uncapped minus capped a differing night: MOUSSA +2.31 units [+0.10, +4.88] over 7 nights, SPENCER +0.47 [−1.07, +2.11] over 15, the
NFL −1.38 over 4. Two wins, OKC +840 (Dec 27) and DAL +510 (Jan 1), are 13.5 units for each model. Without them MOUSSA's uncapped
bets are 8–9, +1.24, and SPENCER's 7–21, −8.92.
**Status.** Promising for MOUSSA, resting on two games. The cap stays until T28's mid-January look.

## Re-run queue

| # | Re-run when | What would change our mind |
|---|---|---|
| T17 | Season's end (Dec 13 re-run: no) | Team or defender repeatability climbing well past .2, and the backtest stops getting worse |
| T21 | Season's end (this season had 16 games with 3+ out on Dec 2) | A confidence scale by players out, fit on one season, improving the other |
| T20 | Season's end | 50% (better on both seasons Dec 13, within noise on this one) still ahead of 70%, or the 70% target falling behind 100% |
| T16 | When specialists log real minutes with 0–2 spacers | Their offensive-rebound rate drops sharply with fewer spacers |
| T23 | Mid-season (shooters at 300+ shots) | Removing the non-skill part of shooting stops hurting the backtest |
| I04 | Late January (one goal lowered Dec 24) | Live one-goal soccer still 10+ points off hockey's at the same share of the game |
| T30 | Season's end (Dec 13: day-to-day 32.3% lost, Out 94.6%) | Day-to-day moving far from 30%, or Out players still playing ~8% of the time: set `OUT_SHARE` from the log. Played-only minutes still ahead of counting zeros |
| T28 | Mid-January (kept Dec 28) | The 50% cap keeps beating the uncapped best bet on new nights only. Since Nov 28 bets lock at the night's first tip and carry closing line value: judge the cap on CLV too. Under +300 (tracked since Dec 28) beating the capped bet on the same nights would replace it |
| T26 | Season's end, with T24 | The measured recovery rate (uniform or by cell) beats the flat 27% on log-loss beyond noise |
| S04 | Mid-season (15+ matches a club) | Players' xBONES (or BONES) per 90 predicting their teams' next results beyond the odds; keeper net drifting from zero |
| S02 | A full season of soccer (or 1,500+ matches) | xG so far (late in matches only) improving the win chances beyond noise |
| T24 | Season's end | A miss charge on one side of 1 (heavier ~1.1–1.25, or lighter ~0.7–0.8) beats the full charge on log-loss beyond noise |
| T35 | Season's end | Zero-sum rebounding (by position) beating V2 without it on both seasons: turn `V3.on.reb` back on |
| T36 | Season's end | A back-to-back split (travel case, 3 in 4, days of rest) helping out of sample on both seasons |
| I05 | Season's end (fade adopted Dec 26) | A decided high-stakes game holding the top spot over a close game with less at stake |
| I06 | Season's end (kept Dec 23) | A comeback from 5–10% losing the top spot to a duller game while it happened |
| I07 | Season's end (kept Dec 23) | A game fresh off a big swing losing the top spot to a quiet one too soon |
| T37 | Season's end | Lead guards' absences costing 3+ points of win chance beyond the model on both seasons |
| T38 | Season's end | This season's loss from counting each possession once holding beyond noise as games add up (switch back to false) |
| T39 | The user's call (Dec 13: this season's gain faded to within noise, the trigger to go back to 'fouls') | Charges only (adopted Dec 4 on this season's sign) losing its gain this season: back to 'fouls' |
| T42 | Season's end | The assist part's split between seasons settling one way; late-miss sharing falling behind on this season |
| T44 | Season's end, with T37 | Lower-half creators' absences costing 3+ points beyond the model on both seasons |
| T45 | Season's end | `SHRINK_MIN` 500 falling behind 150 (or another value) as games add up: change it back. The 7–8-man rotation was tested in T48 (no gain) |
| T48 | After the playoffs | A postseason confidence trim helping MOUSSA and V2 again this spring, or a stakes gap from the market larger than ordinary games on both seasons |
| T49 | Mid-January, and the season's end | The new MOUSSA (V3) falling behind V2 or MOUSSA V1 beyond noise this season; or the floor share (−0.0135 so far this season, + in the five before) still costing it by then: lower `M3.floor` or drop it |
| N02 | With N03/N04, and the season's end | An EPA rating (or margin + EPA) beating point margin out of sample on both seasons |
| N04 | Season's end (and a third season for the backup level) | The QB layer falling behind margin alone on either season, or a measured backup level far from −0.2 |
| N05 | Weekly (graded through week 16, Dec 29) | The locked picks' log-loss falling well behind the market's on the same games as weeks add up (week 13: −0.144, beyond noise; the QB-moved games the worst) |
| N06 | Season's end | Next + usual falling behind margin on either season, or a starter rule (injury length, benchings) closing on the oracle |
| N07 | Season's end | A planned-starter prior (or garbage-time weight) helping beyond noise on both seasons, or the planned new starters' measured level moving off −0.1 |
| N08 | Season's end, or a third season | A rest term (bye, long rest) helping on the season it wasn't fit on, with the same sign on both |
| N11 | Season's end, or with a share value (air yards, on/off) | A receiver term helping margin + QB on the season it wasn't fit on, the same sign on both |
| N12 | A full 2026 season | The share + efficiency fit moving far from (ks 100, ke 200), or efficiency adding more than share's pull |
| N13 | Season's end, with N11 | A corps term (level or change) helping margin + QB on the season it wasn't fit on |
| N15 | Season's end | Counting the QB's runs helping the QB layer on both seasons |
| N09 | Season's end | Our live chance falling behind ESPN's on either season, or timeouts left helping it |
| N16 | Season's end (and weekly with N05) | The uncapped NFL bet beating the capped one on slates where they differ, in units and closing line value, on both seasons and live |
| N17 | Season's end | A ridge or curve helping on both seasons, or the model's big favorites staying short of the market's as 2026 fills in |
| N18 | Season's end, or a third season | Recency (team or QB) helping on the season it wasn't fit on, both seasons |
| N19 | Season's end, with N05 | A cap or defense-net QB rating helping on both seasons, or N05's QB-moved games staying well behind the market |
| N20 | Season's end | The last-kick rule behind the old number on 2026's full season |
| N21 | After the Super Bowl | The picks falling behind margin alone, or our live chance behind ESPN's, on this season's 13 playoff games added to the 65 |
| I08 | Season's end | Records catching the pick on time in doubt |
| I09 | Season's end (three nights held, Dec 7–9) | A finish in doubt losing the top spot to a mid-game matchup, or a near-decided finish (doubt under ~0.3) taking it from a close game |
| I11 | Season's end (kept Dec 22) | A non-regular's one big play ranking over a many-game sport's best night again; or the top 5's sport shares moving away from games' share |
| I14 | Mid-January (adopted Dec 23) | A sudden-death game taking the top spot from a late tying goal more often than it catches a winner |
| I15 | Late January (adopted Dec 24) | The average falling behind ESPN's chance in the last two minutes, or comebacks from 4+ down losing the top spot |
| T52 | Season's end | Steal-heavy players' MOUSSA falling more than the others' beyond noise |
| T51 | Season's end | Low-minute players' MOUSSA falling more than the others' beyond noise |
| I12 | Season's end (adopted Dec 22) | Overtime winners taking a third or more of the top-5 spots |
| C01 | Next December (2027 bracket) | Our field (with C02) missing a team or a bye the committee gives |
| C02 | Next December, refit with 2026 added | The re-rank falling behind the fixed ranking out of sample, or the fit moving far from (2.5, 1.5, 2) |
