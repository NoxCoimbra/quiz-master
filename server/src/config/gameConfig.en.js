// Textos em inglês das rondas (QUIZ_LANG=en). Só texto: os números e toda a
// afinação continuam em gameConfig.js. Se mudares uma regra/pontuação lá,
// atualiza aqui a frase correspondente.
//
// applyEnglish() substitui name/tagline/rules/pointsInfo por tipo de ronda e o
// label/desc de cada efeito da roleta por id. Uma ronda sem entrada aqui fica
// em português (e o teste lang.test.js falha para avisar).

const rounds = {
  fastFinger: {
    name: 'Fastest Finger',
    tagline: 'The faster you answer, the more points you get',
    rules: [
      'Every team answers every question',
      'The category picker is drawn at random (teams at the bottom get better odds)',
      'Answering fast pays more — the speed ranking shows on the TV',
    ],
    pointsInfo: [
      'Correct: 10 base points + speed bonus up to 25 (max 35 per question)',
      'Answer instantly and you get 35; at the buzzer you only get 10',
      'Wrong or no answer: 0 · Round max: 6 × 35 = 210',
    ],
  },
  ordering: {
    name: 'Put It In Order',
    tagline: 'Tap the 4 options in the right order',
    rules: [
      'Tap the options in the order asked — you can fix it before the 4th tap',
      'On the 4th tap your answer is submitted automatically',
    ],
    pointsInfo: [
      'Each correct position: 10 points (all 4 = 40)',
      'Perfect order: speed bonus up to 20',
      'Round max: 3 × 60 = 180',
    ],
  },
  buzzQueue: {
    name: 'Red Button',
    tagline: 'Buzz first to answer — but getting it wrong costs you',
    rules: [
      'Hit the red button to join the queue',
      'First in the queue answers alone (8 seconds)',
      'Wrong answer or time out and the turn passes to the next team',
    ],
    pointsInfo: [
      'Correct: 40 points − 5 for each team that missed before you (min 10)',
      'Wrong or out of time: −15',
      'Nobody buzzes: nobody scores',
    ],
  },
  memory: {
    name: 'Memory',
    tagline: 'Watch closely... then answer',
    rules: [
      'A video or image will play on the TV — eyes on the screen!',
      'The question only appears after the video ends',
    ],
    pointsInfo: ['Correct: 35 points', 'Wrong or no answer: 0', 'Round max: 6 × 35 = 210'],
  },
  streak: {
    name: 'True/False Streak',
    tagline: 'True or false at full speed — build your streak',
    rules: [
      'Rapid-fire true or false questions (5 seconds each)',
      "The round moves on by itself — don't fall asleep",
      'A wrong answer resets your streak; not answering keeps it (but scores nothing)',
    ],
    pointsInfo: [
      'Base 10 × speed (up to ×2) × streak (+20% per correct in a row, max ×2)',
      'Max per question: 40',
      'Wrong or no answer: 0',
    ],
  },
  wheel: {
    name: 'Wheel of Fortune',
    tagline: 'Spin the wheel and let chaos decide',
    rules: [
      'A randomly drawn team spins the effects wheel',
      'PURPLE slices: the effect is only for the spinner · YELLOW: it applies to every team',
      'Then comes a question — a correct answer ALWAYS earns the base points (10)',
    ],
    pointsInfo: [
      'Base (every spin): correct +10, for any team',
      'YELLOW — Double points and Lightning (only 5 s): correct answers are worth 20 · Points rain: correct answers are worth 15, wrong ones cost nothing · Right or lose: correct +10, wrong −10 · Gift to last place: +25 guaranteed',
      'PURPLE — Rob the leader: the spinner takes 20 if correct · Swap up: swap scores with a team ABOVE you (leader: +10 extra) · Pick the category and Two chances: +10 extra if correct · Tax: every team pays the spinner 10',
    ],
  },
  highStakes: {
    name: 'High Stakes',
    tagline: 'You see the category, you bet blind',
    rules: [
      'The category is revealed BEFORE the question',
      'Each team bets in secret on their phone',
      "Teams that don't bet go in with the minimum bet (10)",
    ],
    pointsInfo: [
      'Possible bets: 10, 25, 50 or 100',
      'Correct: win your bet · Wrong or no answer: lose your bet',
      'You never drop below 0',
    ],
  },
  dart: {
    name: 'Throw the Dart',
    tagline: 'Answer first, aim the dart and take out whoever you want',
    rules: [
      'Every team has 2 lives — you have to be hit twice',
      'The first team to answer correctly wins the dart',
      'The target jumps from team to team on the TV — including YOURS: hit RED at the right moment, a badly timed tap hits you',
      'The round ends after 10 questions or when only one team is left',
    ],
    pointsInfo: [
      'No points per question — the prize is the dart',
      'Surviving to the end: 2 lives = +60 · 1 life = +30',
      'Eliminated teams lose: 1st −40, 2nd −30, 3rd −20, 4th −10, then 0',
      'You never drop below 0',
    ],
  },
  batoteiro: {
    name: 'The Cheater',
    tagline: 'Someone got the answer on their phone. Catch them.',
    rules: [
      'On each question, ONE randomly drawn team gets the correct answer on their phone — in secret',
      'Everyone answers as usual; then you vote: who was the cheater?',
      'For the cheater, answering correctly pays peanuts — escaping the vote is what pays',
      "Getting it wrong ON PURPOSE to look innocent is allowed (and sometimes it's the right play)",
    ],
    pointsInfo: [
      'Correct answer: 20 points · the cheater only gets 10 (the answer was free)',
      'Voting for the right cheater: +25',
      'Cheater: +25 for EACH team that voted for someone else — whether they answered right or wrong on purpose',
    ],
  },
  interprete: {
    name: 'Forbidden Words',
    tagline: 'Describe the celebrity — without saying the forbidden words',
    rules: [
      'A randomly drawn team gets a CELEBRITY or CHARACTER on their phone + the forbidden words',
      'Describe it OUT LOUD to the room — without saying the name or any forbidden word!',
      'The other teams choose between 6 similar candidates',
      'By default each team describes ONCE — the host can pick a different number of questions',
      "Say a forbidden word = the room screams and the shame is eternal (the app isn't listening)",
    ],
    pointsInfo: [
      'Correct: 20 points + speed bonus up to 15 (max 35)',
      'The describer gets 10 for EACH correct team + half of their speed bonus',
    ],
  },
  confianca: {
    name: 'Confidence Meter',
    tagline: "Knowing isn't enough — you have to know HOW MUCH you know",
    rules: [
      'Answer the question AND set your confidence meter (0-100%)',
      'Correct: you win up to 40 points × your confidence',
      'Wrong: you LOSE by the same measure — 100% and wrong hurts A LOT',
      '0% confidence = a free guess (no gain, no loss)',
    ],
    pointsInfo: [
      'Correct at 100%: +40 · at 50%: +20 · at 0%: 0',
      'Wrong at 100%: −40 · at 50%: −20 · at 0%: 0',
      'You never drop below 0',
    ],
  },
  cadeia: {
    name: 'The Chain',
    tagline: 'The list is on the TV — but it has intruders',
    rules: [
      'A list on the TV: real items mixed with INTRUDERS',
      'Taking turns, each team picks an item nobody has picked yet',
      "Correct item: points and you stay in · intruder or time out: you're out of this list",
      'On your turn you can CLOSE the list: if no correct items are left, you get paid like one more hit — if there are, you pay dearly: a flat −10 and −10 for each correct item still missing',
    ],
    pointsInfo: [
      'Correct item: +10 · closing the list at the right moment: +10',
      'Closing too early: flat −10 − 10 for each correct item still missing',
      'Surviving until the list closes: +30 · being eliminated costs nothing',
    ],
  },
  bomb: {
    name: 'The Bomb',
    tagline: "Answer correctly to pass the bomb — don't get caught holding it",
    rules: [
      'One team starts with the bomb (hidden fuse!)',
      'Answer correctly and the bomb jumps BY ITSELF to another team',
      "Get it wrong or take too long and you're stuck holding it",
      'Teams that have held the bomb more often are less likely to get it again',
    ],
    pointsInfo: [
      "There's only punishment: exploding with the bomb in your hands = −40",
      'Passing the bomb gives no points — just relief',
      'You never drop below 0',
    ],
  },
  reflex: {
    name: 'Reflex',
    tagline: 'Is it a match? Smash the red button!',
    rules: [
      'Pairs will appear on screen (e.g. capital + country)',
      'If they MATCH, the first to hit red wins',
      'Hitting red on a wrong pair costs points — control your fingers',
      'At the end, the TV shows the list of all pairs and which ones matched',
    ],
    pointsInfo: [
      'Pair matches + first on red: +15',
      "Hitting red on a pair that DOESN'T match: −10",
      'Not pressing: 0',
    ],
  },
  pointThief: {
    name: 'The Point Thief',
    tagline: 'First to answer correctly steals points from whoever they want',
    rules: [
      'Every team answers',
      'TWO categories: 3 questions each, picked by different teams',
      'The FIRST team to answer correctly picks a victim on their phone',
      "If they don't pick in time, they automatically steal from the leader",
    ],
    pointsInfo: [
      'Each correct team: +15',
      'The first correct team steals 25 points from the victim',
      'The victim never drops below 0',
    ],
  },
  finalCountdown: {
    name: 'The Final Countdown',
    tagline: 'Your points are draining away — survive to the end',
    rules: [
      "Each team's REAL score keeps dropping non-stop",
      'Questions follow one another automatically — always answer',
      'Hitting 0 means permanent elimination',
      "It's the last round: whoever survives wins the game",
    ],
    pointsInfo: [
      'Scores start draining slowly (1/s) and speed up with every question',
      'Correct: +35 · Wrong: −15 · No answer: just the drain',
      'Nobody starts with less than 150',
      "The last team alive wins the GAME and keeps what's left",
    ],
  },
};

const wheelEffects = {
  x2: { label: 'Double points', desc: 'A correct answer earns DOUBLE points (20 instead of 10).' },
  stealFromLeader: {
    label: 'Rob the leader',
    desc: 'If the spinner answers correctly, they STEAL 20 points from the team in 1st place.',
  },
  lightning: {
    label: 'Lightning',
    desc: 'Only 5 SECONDS to answer! A correct answer earns double (20).',
  },
  swapRandom: {
    label: 'Swap up',
    desc: 'If the spinner answers correctly, they SWAP scores with a team above them in the table.',
  },
  rain: {
    label: 'Points rain',
    desc: 'A correct answer earns 15 points — and a wrong one costs NOTHING.',
  },
  chooseCategory: {
    label: 'Pick the category',
    desc: 'The spinner picks the category of the question — and gets +10 extra if correct.',
  },
  allLoseUnlessCorrect: {
    label: 'Right or lose',
    desc: 'Everyone answers: correct teams win 10, WRONG teams lose 10.',
  },
  secondChance: {
    label: 'Two chances',
    desc: "The spinner's 1st wrong answer is forgiven. +10 extra if correct.",
  },
  giftToLast: {
    label: 'Gift to last place',
    desc: 'The team in LAST place gets +25 points, no matter what.',
  },
  tax: {
    label: 'Tax',
    desc: 'If the spinner answers correctly, every other team pays them 10 points.',
  },
};

// Muta o config in-place (é o module.exports de gameConfig.js).
function applyEnglish(config) {
  for (const round of config.rounds) {
    const en = rounds[round.type];
    if (en) Object.assign(round, en);
    if (Array.isArray(round.effects)) {
      for (const effect of round.effects) {
        const enEffect = wheelEffects[effect.id];
        if (enEffect) Object.assign(effect, enEffect);
      }
    }
  }
  return config;
}

module.exports = { applyEnglish, rounds, wheelEffects };
