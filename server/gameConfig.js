const gameConfig = {
  rounds: [
    {
      type: 'warmup',
      name: 'Aquecimento',
      description: 'Responde às perguntas de escolha múltipla',
      pointsPerCorrect: 25,
      questionCount: 6,
      timeLimit: 20
    },
    {
      type: 'category',
      name: 'Escolhe a categoria',
      description: 'Escolhe a categoria',
      categories: ['O arquiteto bebado', 'Mais estranho só o oops', 'Que bandeira é esta?', 'A internet era um lugar melhor em 1990'],
      basePoints: 5,
      maxTimeBonus: 40,
      timeLimit: 20,
      questionCount: 5
    },
    {
      type: 'redButton',
      name: 'Botão Vermelho',
      description: 'Clica no botão vermelho primeiro para responder',
      categories: ['Ciência', 'Geografia', 'Desporto', 'História'],
      correctPoints: 35,
      wrongPenalty: 20,
      timeLimit: 20,
      questionCount: 4
    },
    {
      type: 'ordering',
      name: 'Ordering Challenge',
      description: 'Clica nas opções pela ordem correta',
      categories: ['ordem', 'X', 'Y', 'Z'],
      basePoints: 50,
      maxTimeBonus: 10,
      timeLimit: 40,
      questionCount: 5
    },
    {
      type: 'lifestealer',
      name: 'Life-Stealer Round',
      description: 'First correct answer steals points from a chosen team!',
      correctPoints: 0,
      wrongPenalty: 0,
      stealPoints: 25,
      timeLimit: 25,
      questionCount: 6
    },
    {
      type: 'memory',
      name: 'Memory Round',
      description: 'Watch the sequence and remember!',
      pointsPerCorrect: 35,
      sequenceDisplayTime: 5000, // 5 seconds to show sequence
      timeLimit: 30, // 10 seconds to answer after sequence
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
      minimumStartingLife: 50, // Minimum life points if player has low score
      decreaseRate: 4, // points per second while thinking
      correctReward: 30, // Points gained for correct answer
      wrongPenalty: 25, // Additional penalty for wrong answer
      timeLimit: 15, // seconds per question
      intervalBetweenQuestions: 7 // seconds between questions (auto-play)
    }
  ],

  scoring: {
    warmup: { correct: 25 },
    category: { correct: 20, firstBonus: 15 },
    redButton: { correct: 35, wrong: -20 },
    ordering: { perfect: 50, partial: 30 },
    lifestealer: { correct: 0 },
    memory: { first: 35, others: 20 },
    streak: { base: 10, multiplier: 3 },
    decreasing: { starting: 50, decreaseRate: 4, penalty: 30 }
  }
};

module.exports = gameConfig;