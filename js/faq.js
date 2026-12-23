// The FAQ (#faq, linked from settings › Player value and the MOUSSA badge):
// what BONES and MOUSSA are for, how they're built, and the rules they're
// held to. Static text; the numbers in it are as of the date it names, and
// the Bone Zone (#bonezone) has the live ones.
(function () {
  const SB = (window.SB = window.SB || {});

  const QA = [
    {
      q: 'What are BONES, MOUSSA and SPENCER?',
      a: `<p>Three ways of answering one question: <b>how much did this player's own plays change his team's chance of winning?</b></p>
        <p>All three follow the game play by play. Every play moves a win probability up or down, and that swing goes to the players who made the play happen: the shooter and the passer, the player who turned it over, the rebounder, the fouler. Add up a player's swings and you have his number for the night; add up his nights and you have his season.</p>
        <p>The main difference is which win probability they read the swings from. BONES reads ESPN's. MOUSSA reads our own, built from nothing but the score, the clock and who has the ball. MOUSSA also gives everyone on the floor a small share of every swing (below). SPENCER reads MOUSSA's, but pays only for the plays themselves.</p>`,
    },
    {
      q: 'Where do the names come from?',
      a: `<p><b>BONES</b> is <b>B</b>ounded <b>O</b>dds <b>N</b>et <b>E</b>ffect <b>S</b>core, named for our first patron saint, Bones Hyland.</p>
        <p><b>MOUSSA</b> is <b>M</b>argin-<b>O</b>nly <b>U</b>ncertainty <b>S</b>wings, <b>S</b>plit by <b>A</b>ction, named for our second, Moussa Diabaté: the margin is the only input, the uncertainty is the win probability, the swings are what it pays for, and every swing is split among the players whose action caused it. It's fitting: Diabaté makes his living keeping possessions alive, and MOUSSA is the metric that pays a second chance what it's worth.</p>
        <p><b>SPENCER</b> is <b>S</b>wings <b>P</b>er <b>E</b>vent, <b>N</b>o <b>C</b>redit for <b>E</b>njoying the <b>R</b>ide, named for our third, Cam Spencer. Every swing is paid out event by event, and nobody earns anything for being on the floor while a teammate does something wonderful. He's the right saint for it: last season SPENCER ranked him 40th in the league per possession, and MOUSSA, which does count the ride, had him 144th (players with 1,000+ minutes).</p>`,
    },
    {
      q: 'Why keep three?',
      a: `<p>Because they answer slightly different questions, and each is worth asking.</p>
        <p><b>BONES</b> measures winning <i>against expectations</i>. ESPN opens each game with team strength already priced in: a heavy favorite might tip off at 85%. So when the favorite builds a lead, the needle barely moves, and its players earn little; when an underdog hangs around, its players earn a lot. BONES is at its best as a measure of surprise.</p>
        <p><b>MOUSSA</b> measures winning <i>from a neutral start</i>. Every game opens at 50%, so a ten-point lead is worth the same to the Spurs as to the Wizards. It credits good teams' players fully for building leads they were expected to build, which is why its season totals track point differential far more closely (r .98 at the team level last season, against .91) and why it predicts games better.</p>
        <p><b>SPENCER</b> measures <i>what a player did himself</i>, from the same neutral start. When MOUSSA likes a player more than SPENCER does, his team does well while he's out there in ways the play-by-play can't pin on him; when SPENCER likes him more, his own plays look better than his team's results with him.</p>
        <p>Switch between them in settings or with the chips on Rankings. Each locks a pick before every NBA tip-off, so they're graded side by side every morning.</p>`,
    },
    {
      q: 'What changed in MOUSSA on Dec 13?',
      a: `<p>The formula. MOUSSA is now what we built and tested as “V3”, after it picked games better than the first MOUSSA in each of the last five full seasons. Who gets the credit works like this:</p>
        <ul>
          <li><b>A share of the floor</b>: all ten players get a fifth of every swing while they're out there, plus when their side gains and minus when it loses. Spacing, team defense and drawing the help never show up in the play-by-play; this lets them count a little.</li>
          <li><b>Steals count three times as much</b>: they say more about a defender than the one possession they end.</li>
          <li><b>A start from last season</b>: until a player has minutes this season, his rating leans on half of last season's.</li>
          <li><b>Forced turnovers</b>: a charge is split 50/50 between the player who committed it and the five defenders, like a steal, and a shot-clock or 8-second violation credits the defenders their half (balls thrown out of bounds stay with whoever threw them: mostly unforced).</li>
          <li><b>Shot defense at full value</b>: defenders get all of the shot quality they allow, plus a quarter of the result on shots at the rim, where stopping makes is a repeatable skill.</li>
          <li><b>Assists by difficulty</b>: the passer's share of a make grows with how easy the shot was (5% to 50%), so a lob creator gets more and a tough shot-maker keeps more.</li>
          <li><b>Late-clock misses</b>: a miss deep into the possession is split between the shooter and his four teammates, who left him the bailout.</li>
          <li><b>Ratings per possession</b>: credit is divided by the possessions a player was on the floor for (each weighted like the plays in it), not by minutes, so fast teams and blowouts don't tilt it.</li>
        </ul>
        <p>How it did (TESTS.md, T49 and T50): on last season's games it picked 71.0% of winners, against 67.1% for the first MOUSSA and 67.2% for BONES. On this season's first 285 it is about even with the first MOUSSA. What it gave up: its player ratings bounce around a little more from game to game.</p>
        <p>The first MOUSSA is off the pages, under the name MOUSSA V1. It still locks its picks, so the two can be compared later, and its record and best bets stay its own: MOUSSA's pick record starts over on Dec 13.</p>`,
    },
    {
      q: 'What is SPENCER?',
      a: `<p><b>Swings Per Event, No Credit for Enjoying the Ride.</b> It has every rule in the list above except the first three: no share of the floor, steals at face value, no start from last season. A player earns from the plays he's part of: his own, and the team's work on a stop, a forced turnover or a bailout miss, which the five split.</p>
        <p>It was built Nov 26 from an outside review (Gemini) of our write-up, and was called MOUSSA V2 until Dec 13; only the name changed, so its record carries over. Last season it picked 68.7% of winners, behind MOUSSA beyond noise; on this season's first 285 games the two are level. It makes its own picks every night, graded beside MOUSSA's.</p>`,
    },
    {
      q: 'How is a single play credited?',
      a: `<ul>
          <li><b>Made shot</b>: the shooter, with a share to the passer on an assisted basket.</li>
          <li><b>Missed shot</b>: the shooter (in MOUSSA, a miss turns the ball into a loose ball the offense gets back about 27% of the time, so it costs most of a possession, not all of it).</li>
          <li><b>Rebounds</b>: an offensive rebound wins the loose ball back for the rebounder. A defensive rebound is split, 40% to the rebounder and 60% to the other four defenders, since finishing a stop is mostly the stop.</li>
          <li><b>Turnovers, steals and blocks</b>: the player who lost it, and the one who took it.</li>
          <li><b>Free throws</b>: a trip is one unit. The fouler is charged for what the trip is worth above the possession his team was facing anyway; the shooter is credited for drawing it and for what he made above an average shooter.</li>
          <li><b>Defense on the floor</b>: every shot also credits or charges the five defenders by the <i>quality</i> of the shot they allowed (expected points from where and how it was taken), not by whether it went in, since whether an opponent's jumper falls is mostly luck.</li>
        </ul>`,
    },
    {
      q: 'What does “leverage-adjusted” mean?',
      a: `<p>Win probability already makes late plays in close games big and garbage-time plays tiny. Left alone, one thriller would hand out five times the credit of a whole blowout, and a player's season would mostly measure which games he happened to play in.</p>
        <p>So each play's swing is divided by the square root of its leverage (how much a play in that spot could move the game). That's a middle path: clutch plays still count more than early ones, but a star on a team that wins big every night isn't erased for it. Single plays on Rankings › Plays are shown without that divide, because there the point is how big the moment was.</p>`,
    },
    {
      q: 'How do MOUSSA and SPENCER know who has the ball?',
      a: `<p>Their win probability comes from the score margin, the time left, and the possession. The team with the ball is treated as about half a possession ahead (an NBA possession is worth about 1.14 points), the defense half a possession behind. After a miss the ball is loose, and it's valued by how often offenses get their misses back.</p>
        <p>That's why, in both, a miss and the offensive rebound that follows are mirror images: the miss costs about 0.83 points of expected value and the rebound earns it back. We checked that price against the whole season: by type of miss, an offensive rebound is really worth between 0.72 points (after a blocked shot) and 0.91 (after a missed three), and a possession after one averages about 1.26 points. The flat price is close.</p>`,
    },
    {
      q: 'What is the game floor?',
      a: `<p>BONES only. A game that was one-sided from the opening minutes barely moves ESPN's needle, so it hands out almost no credit, and the winners' dominance never shows. When a finished game's total falls below 75% of a typical game, the winning team gets the shortfall, split by their share of the swings and their minutes. It can be switched off in settings. MOUSSA and SPENCER don't need it: from a 50% start, building an early lead is already worth full credit.</p>`,
    },
    {
      q: 'Why do basketball numbers run bigger than football or hockey?',
      a: `<p>None of the metrics is zero-sum in the same way in every sport, and the sports have different numbers of plays and players, so raw totals aren't comparable across them. Rankings' default, <b>sport-adjusted</b>, compares each player only with his own sport's regulars that night and asks how rare his night was per game, then reads that back onto one scale. Football and hockey always use BONES; MOUSSA and SPENCER are basketball only for now.</p>`,
    },
    {
      q: 'How do we know it works?',
      a: `<p>We don't take it on faith; we test it, mostly with data from before the thing being predicted.</p>
        <ul>
          <li><b>Predicting games.</b> Every game this season is replayed, predicted only from ratings and minutes as of that morning, and graded. As of Dec 12, 285 games: MOUSSA 67.0% of winners with a log-loss of −0.602, SPENCER 66.3% at −0.602, BONES 65.6% at −0.633, plain point differential 64.0% at −0.633. Last season, 1,151 games: MOUSSA 71.0% at −0.573, SPENCER 68.7% at −0.592, BONES 67.2% at −0.614, point differential −0.604.</li>
          <li><b>Lineups.</b> Across every stretch with the same ten players on the floor, does the five with more rating per 36 outscore the other? A small but real yes.</li>
          <li><b>Consistency.</b> The Bone Zone checks whether a player's odd games look like his even games, and his first half like his second.</li>
          <li><b>The pick tracker.</b> MOUSSA and SPENCER each lock a pick before tip-off, and the morning recap grades them, including the games where they disagreed. BONES is a player rating only: since Dec 23 its picks aren't shown, and with BONES switched on the cards show MOUSSA's.</li>
        </ul>`,
    },
    {
      q: 'What don’t they see?',
      a: `<p>Plenty, and it's worth being honest about it.</p>
        <ul>
          <li><b>Things that aren't in the play-by-play</b>: screens, spacing, gravity, a closeout that forced a pass, a box-out that let a teammate rebound. Credit goes to whoever's name is on the play. MOUSSA's floor share lets these count a little, without knowing who did what.</li>
          <li><b>How credit should be split within a lineup.</b> We spent a day testing whether offensive rebounders are overpaid and creators over-charged for misses (Nov 21: five hypotheses, from the price of a rebound to spacing to garbage time). The data didn't support moving credit, and the cleanest with/without evidence, games a player missed, favored leaving it where it is. That's an answer for now, not forever.</li>
          <li><b>Defense beyond shot quality.</b> Rim protection that stops a drive before it becomes a shot is invisible.</li>
          <li><b>Small samples.</b> A month into a season, one wild night still moves a player a lot.</li>
        </ul>`,
    },
    {
      q: 'What are the rules they’re built by?',
      a: `<ul>
          <li><b>Swings over counting stats.</b> A basket in a tied game late is worth more than one in a blowout; the metric should know the difference a box score can't.</li>
          <li><b>Credit goes to the action.</b> Whoever made the play gets the swing. MOUSSA makes one measured exception since Dec 13: a fifth of it also goes to everyone on the floor, because each of the last five full seasons predicted a little better that way.</li>
          <li><b>The backtest is the judge.</b> A change ships only if it makes predictions better on games it hasn't seen. It doesn't ship because it makes the leaderboard look like the usual top ten. If the data says a player we doubt is good, we keep looking at the data, not at the name.</li>
          <li><b>Show the work.</b> Every number has a play behind it you can click, and every change, kept or rejected, is written down with its test.</li>
        </ul>`,
    },
  ];

  function render() {
    const root = document.getElementById('faq');
    if (!root || root._done) return;
    root._done = true;
    root.innerHTML = `<header class="faq-head">
        <h2>BONES, MOUSSA &amp; SPENCER</h2>
        <p>What they are, how they're built, and what they believe.</p>
      </header>
      ${QA.map((x, i) => `<details class="faq-item"${i < 3 ? ' open' : ''}><summary>${x.q}</summary><div class="faq-a">${x.a}</div></details>`).join('')}
      <p class="faq-foot">Numbers as of Dec 13, 2026. The live checks are in the <a href="#bonezone">Bone Zone</a>.</p>`;
  }

  SB.faq = { render };
})();
