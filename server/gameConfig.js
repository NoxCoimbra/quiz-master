const gameConfig = {
  rounds: [
    {
      type: 'warmup',
      name: 'Warm-up Round',
      description: 'Multiple choice questions',
      pointsPerCorrect: 10,
      questionCount: 10,
      timeLimit: 15
    },
    {
      type: 'category',
      name: 'Category Choice',
      description: 'Choose your category',
      categories: ['Movies', 'Music', 'Sports', 'History', 'Science', 'Geography', 'Pop Culture'],
      basePoints: 10,
      maxTimeBonus: 10,
      timeLimit: 10,
      questionCount: 7
    },
    {
      type: 'redButton',
      name: 'Red Button Round',
      description: 'Buzz in first to answer',
      categories: ['Movies', 'Music', 'Sports', 'History', 'Science', 'Geography', 'Pop Culture'],
      correctPoints: 15,
      wrongPenalty: 5,
      timeLimit: 15,
      questionCount: 10
    },
    {
      type: 'ordering',
      name: 'Ordering Challenge',
      description: 'Put items in correct order - fastest gets bonus!',
      categories: ['Animal Size', 'Historical Events', 'Geography Distance', 'Numbers'],
      basePoints: 15,
      maxTimeBonus: 10,
      timeLimit: 20,
      questionCount: 5
    },
    {
      type: 'lifestealer',
      name: 'Life-Stealer Round',
      description: 'First correct answer steals points from a chosen team!',
      correctPoints: 15,
      wrongPenalty: 5,
      stealPoints: 10,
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
      basePoints: 100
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
    warmup: { correct: 10 },
    category: { correct: 10, firstBonus: 5 },
    redButton: { correct: 15, wrong: 0 },
    ordering: { perfect: 20, partial: 10 },
    lifestealer: { correct: 15 },
    memory: { first: 20, others: 10 },
    streak: { base: 5, multiplier: 2 },
    decreasing: { starting: 100, decreaseRate: 10, penalty: 20 }
  }
};

module.exports = gameConfig;