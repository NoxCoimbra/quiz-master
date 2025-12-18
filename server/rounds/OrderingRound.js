// Ordering Round - Players must order items correctly
const gameState = require('../gameState');
const orderingQuestions = require('../questions/ordering');

class OrderingRound {
  constructor(config) {
    this.config = config;
    this.questions = [];
    this.currentQuestionIndex = -1;
    this.currentCategory = null;
    
    this.initializeQuestions();
  }

  initializeQuestions() {
    // Prepare category-based questions
    Object.keys(orderingQuestions).forEach(category => {
      const categoryQuestions = orderingQuestions[category];
      categoryQuestions.forEach(q => {
        this.questions.push({
          category: category,
          ...q
        });
      });
    });
    
    // Shuffle questions
    this.questions = this.shuffleArray(this.questions);
  }

  shuffleArray(array) {
    const shuffled = [...array];
    for (let i = shuffled.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
    }
    return shuffled;
  }

  start() {
    this.currentQuestionIndex = -1;
    this.currentCategory = null;
  }

  // Category selection phase
  getCategoryChoices() {
     const allTeams = gameState.getActiveTeams();
    
    
    if (allTeams.length === 0) {
      return null;
    }
    
    if (!this.config.categories || this.config.categories.length === 0) {
      return null;
    }
    
    const lastPlaceTeam = gameState.getLastPlaceTeam();
    
    if (!lastPlaceTeam) {
      return null;
    }


    return {
      choosingTeam: lastPlaceTeam,
      categories: this.config.categories,
      message: `${lastPlaceTeam.name} - Choose a category!`
    };
  }

  selectCategory(teamId, categoryName) {
    const lastPlaceTeam = gameState.getLastPlaceTeam();
    
    if (!lastPlaceTeam || lastPlaceTeam.id !== teamId) {
      return { success: false, reason: 'Not your turn to choose' };
    }

    if (!this.config.categories.includes(categoryName)) {
      return { success: false, reason: 'Invalid category' };
    }

    this.currentCategory = categoryName;
    
    return {
      success: true,
      category: categoryName,
      choosingTeam: lastPlaceTeam
    };
  }

  getNextQuestion() {
    // 1. Category check
    if (!this.currentCategory) {
      return {
        success: false,
        reason: 'Category not selected',
        needCategoryChoice: true
      };
    }
  
    // 2. Get all questions for this category
    const orderingQuestionsList = orderingQuestions[this.currentCategory];
  
    if (!orderingQuestionsList || orderingQuestionsList.length === 0) {
      return {
        success: false,
        reason: 'No questions for this category',
        roundComplete: true
      };
    }
  
    // 3. Filter unused questions
    const availableQuestions = orderingQuestionsList.filter(q => !q.used);
  
    if (availableQuestions.length === 0) {
      return {
        success: false,
        reason: 'No more questions available',
        roundComplete: true
      };
    }
  
    // 4. Pick the next unused question (or random if you prefer)
    const question = availableQuestions[0];
  
    // 5. Mark as used
    question.used = true;
  
    // 6. Increment question counter safely
    this.currentQuestionIndex++;
  
    return {
      success: true,
      roundType: 'ordering',
      category: this.currentCategory,
      questionNumber: this.currentQuestionIndex,
      totalQuestions: this.config.questionCount,
      question,
      timeLimit: this.config.timeLimit,
      originalItems: question.answers,
      correctOrder: question.correctOrder
    };
  }
  

  // Process player's ordering answer
  processAnswer(teamId, playerOrder) {
    const team = gameState.getTeam(teamId);
    if (!team) {
      return { success: false, reason: 'Team not found' };
    }

    // Check if already answered
    if (gameState.roundData.answers.has(teamId)) {
      return { success: false, reason: 'Already answered' };
    }

    // Get current question
    const usedQuestions = this.questions.filter(q => q.used);
    if (usedQuestions.length === 0) {
      return { success: false, reason: 'No active question' };
    }

    const currentQuestion = usedQuestions[usedQuestions.length - 1];
    
    // Validate the answer - compare the order
    const isCorrect = this.validateOrder(
      playerOrder, 
      currentQuestion.correctOrder,
      currentQuestion.answers
    );

    // Calculate partial points - points per correct position
    const correctPositions = this.countCorrectPositions(playerOrder, currentQuestion.correctOrder);
    const totalPositions = currentQuestion.correctOrder.length;
    const pointsPerPosition = this.config.basePoints / totalPositions; // e.g., 15 / 4 = 3.75 per position

    let points = Math.round(correctPositions * pointsPerPosition);

    // Add time bonus only if ALL correct
    if (correctPositions === totalPositions) {
      const timeElapsed = gameState.getTimeSinceQuestionStart();
      const timeRemaining = Math.max(0, this.config.timeLimit - timeElapsed);
      const timeBonus = Math.round(this.config.maxTimeBonus * (timeRemaining / this.config.timeLimit));
      points += timeBonus;
    }

    if (points > 0) {
      gameState.updateTeamScore(teamId, points);
    }

    // Mark as answered
    gameState.roundData.answers.set(teamId, {
      order: playerOrder,
      isCorrect,
      points,
      timestamp: Date.now()
    });

    return {
      success: true,
      isCorrect: correctPositions === totalPositions, // Only fully correct if all match
      points,
      correctPositions, // NEW: How many were in correct position
      totalPositions,   // NEW: Total positions
      correctOrder: currentQuestion.correctOrder,
      correctOrderLabels: currentQuestion.correctOrder.map(idx => currentQuestion?.answers[idx])
    };
  }

  // Validate if player's order matches the correct order
  validateOrder(playerOrder, correctOrder, answers) {
    if (!playerOrder || playerOrder.length !== correctOrder.length) {
      return false;
    }

    // Check if the sequence matches
    for (let i = 0; i < correctOrder.length; i++) {
      if (playerOrder[i] !== correctOrder[i]) {
        return false;
      }
    }

    return true;
  }

  // Count how many items are in the correct position
  countCorrectPositions(playerOrder, correctOrder) {
    if (!playerOrder || !correctOrder) return 0;
    
    let correct = 0;
    const minLength = Math.min(playerOrder.length, correctOrder.length);
    
    for (let i = 0; i < minLength; i++) {
      if (playerOrder[i] === correctOrder[i]) {
        correct++;
      }
    }
    
    return correct;
  }

  isComplete() {
    const answeredCount = this.questions.filter(q => q.used).length;
    return answeredCount >= this.config.questionCount;
  }

  reset() {
    this.currentQuestionIndex = -1;
    this.currentCategory = null;
    this.questions.forEach(q => q.used = false);
  }

  getRoundSummary() {
    return {
      roundType: 'ordering',
      leaderboard: gameState.getLeaderboard()
    };
  }
}

module.exports = OrderingRound;

