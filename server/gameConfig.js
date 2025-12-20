const gameConfig = {
  rounds: [
    {
      type: 'warmup',
      name: 'Aquecimento',
      description: 'Responde às perguntas de escolha múltipla',
      pointsPerCorrect: 20,
      questionCount: 6,
      timeLimit: 10
    },
    {
      type: 'category',
      name: 'Escolhe a categoria',
      description: 'Escolhe a categoria',
      categories: ['O arquiteto bebado', 'Mais estranho só o oops', 'Que bandeira é esta?', 'A internet era um lugar melhor em 1990'],
      basePoints: 5,
      maxTimeBonus: 30,
      timeLimit: 10,
      questionCount: 5
    },
    {
      type: 'redButton',
      name: 'Botão Vermelho',
      description: 'Clica no botão vermelho primeiro para responder',
      categories: ['Ciência', 'Geografia', 'Desporto', 'História'],
      correctPoints: 30,
      wrongPenalty: 5,
      timeLimit: 10,
      questionCount: 4
    },
    {
      type: 'ordering',
      name: 'Ordering Challenge',
      description: 'Clica nas opções pela ordem correta',
      categories: ['ordem', 'X', 'Y', 'Z'],
      basePoints: 25,
      maxTimeBonus: 10,
      timeLimit: 20,
      questionCount: 5
    },
    {
      type: 'lifestealer',
      name: 'Life-Stealer Round',
      description: 'First correct answer steals points from a chosen team!',
      correctPoints: 0,
      wrongPenalty: 0,
      stealPoints: 20,
      timeLimit: 15,
      questionCount: 8
    },
    {
      type: 'memory',
      name: 'Memory Round',
      description: 'Watch the sequence and remember!',
      pointsPerCorrect: 20,
      sequenceDisplayTime: 5000, // 5 seconds to show sequence
      timeLimit: 10, // 10 seconds to answer after sequence
      questionCount: 6
    },
    {
      type: 'streak',
      name: 'Streak Master',
      description: 'True or False rapid-fire! Build streaks for multipliers!',
      questionCount: 15,
      timeLimit: 5, 
      basePoints: 10
    },
    {
      type: 'decreasing',
      name: '💀 Final Countdown 💀',
      description: 'Life points decrease while you think - last one standing wins!',
      minimumStartingLife: 100, // Minimum life points if player has low score
      decreaseRate: 5, // points per second while thinking
      correctReward: 30, // Points gained for correct answer
      wrongPenalty: 25, // Additional penalty for wrong answer
      timeLimit: 15, // seconds per question
      intervalBetweenQuestions: 7 // seconds between questions (auto-play)
    }
  ],

  scoring: {
    warmup: { correct: 20 },
    category: { correct: 15, firstBonus: 10 },
    redButton: { correct: 20, wrong: -5 },
    ordering: { perfect: 25, partial: 15 },
    lifestealer: { correct: 0 },
    memory: { first: 20, others: 15 },
    streak: { base: 5, multiplier: 2 },
    decreasing: { starting: 100, decreaseRate: 5, penalty: 25 }
  }
};

module.exports = gameConfig;