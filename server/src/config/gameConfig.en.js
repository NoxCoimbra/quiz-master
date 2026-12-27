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
  chaoCai: {
    name: 'The Floor Drops',
    tagline: 'True or false — pick the wrong side and down you go',
    rules: [
      'True or false: each team picks its side on the phone',
      'The floor on the WRONG side drops — and so does anyone who did not answer',
      'If you fall you sit out until the next wave; then everyone is back',
      'A wave ends when only one team is left standing (or after 6 questions)',
    ],
    pointsInfo: [
      'Each question you survive: +10',
      'Last team standing: +30 · if the wave ends with several teams standing: +15 each',
      'Falling costs nothing · there are 3 waves',
    ],
  },
  oQueEIsto: {
    name: 'What Is This?',
    tagline: 'The picture starts right up against your nose — buzz when you know what it is',
    rules: [
      'The TV shows a picture in extreme close-up; the camera slowly pulls back',
      'Hit the RED button when you know it — the picture freezes and you answer alone',
      'The earlier you buzz, the more the answer is worth',
      'A wrong answer costs points, locks you out of that picture, and the camera keeps pulling back',
    ],
    pointsInfo: [
      'Correct: from 50 points (right at the start) down to 15 (whole picture showing)',
      'Wrong or no answer after buzzing: −10',
      'Nobody buzzes: nobody scores · you never drop below 0',
    ],
  },
  salto: {
    name: 'The Jump',
    tagline: 'Get as close to the number as you can — without going over',
    rules: [
      'The answer is a NUMBER: set your guess on your phone',
      'Your guess is how far you jump — the platform ends exactly at the right answer',
      'CLOSEST without going over wins; go over and you fall into the abyss',
      'Everyone jumps again on the next question',
    ],
    pointsInfo: [
      'Closest without going over: +40 · 2nd: +25 · 3rd: +10',
      'Spot on: +20 extra',
      'Falling (going over) or not jumping: 0',
    ],
  },
  theFloor: {
    name: 'The Territory',
    tagline: 'Every team has its territory and its topic — conquer your neighbours in a duel',
    rules: [
      'The floor is split into territories: each team has one, with a TOPIC assigned to it',
      "The drawn team challenges a neighbour — the duel is played on the CHALLENGED team's topic",
      'Each side has its own clock, which only runs on its turn: get it right and the turn passes; get it wrong and you lose 3 seconds',
      'The first clock to hit zero loses its WHOLE territory to the opponent',
      'Teams outside the duel bet on who wins · up to 6 duels are played (fewer with few teams)',
    ],
    pointsInfo: [
      'At the end: +10 for each tile in your territory',
      'Biggest territory: +30 bonus',
      'Betting on the right duel winner: +10',
    ],
  },
  pointThief: {
    name: 'The Point Thief',
    tagline: 'Buzz first, get it right and steal points from whoever you like',
    rules: [
      'Hit the RED button to answer — first in answers alone (8 seconds)',
      'Get it right and you pick a victim on your phone and steal their points',
      'Get it wrong or run out of time and you lose points; the turn passes to the next in the queue',
      'TWO categories: 3 questions each, picked by different teams',
    ],
    pointsInfo: [
      "Correct: +15 and steal 25 points from your victim (if you don't pick in time, you rob the leader)",
      'Wrong or out of time: −10',
      'Nobody drops below 0',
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

const showPresets = { quick: 'Quick', normal: 'Normal', marathon: 'Marathon' };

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
  for (const preset of config.show.presets) preset.name = showPresets[preset.id] || preset.name;
  config.show.voice = null; // o apresentador só fala português
  return config;
}

module.exports = { applyEnglish, rounds, wheelEffects };
