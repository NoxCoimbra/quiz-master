const gameState = require('../gameState');
const categoryQuestions = require('../questions/categories');

class CategoryRound {
  constructor(config) {
    this.config = config;
    this.allCategories = Object.keys(categoryQuestions);
    this.availableCategories = [...this.allCategories];
    this.currentCategory = null;
    this.currentQuestionIndex = -1;
    this.questionsAnswered = 0;
    this.fastestTeamBonus = {}; // Track who clicked first per question
  }

  start() {
    this.availableCategories = [...this.allCategories];
    this.questionsAnswered = 0;
    console.log('🎯 Category Round Started');
  }

  // Get 4 random categories for last place team to choose from
  getCategoryChoices() {
    const lastPlaceTeam = gameState.getLastPlaceTeam();
    
    if (!lastPlaceTeam) {
      return null;
    }

    // Shuffle and pick 4 random categories
    const shuffled = [...this.availableCategories].sort(() => Math.random() - 0.5);
    const choices = shuffled.slice(0, Math.min(4, shuffled.length));

    return {
      choosingTeam: lastPlaceTeam,
      categories: choices,
      message: `${lastPlaceTeam.name} - Choose a category!`
    };
  }

  // Last place team selects a category
  selectCategory(teamId, categoryName) {
    const lastPlaceTeam = gameState.getLastPlaceTeam();
    
    if (!lastPlaceTeam || lastPlaceTeam.id !== teamId) {
      return { success: false, reason: 'Not your turn to choose' };
    }

    if (!this.availableCategories.includes(categoryName)) {
      return { success: false, reason: 'Category not available' };
    }

    this.currentCategory = categoryName;
    this.currentQuestionIndex = -1;
    
    // Remove category from available list
    this.availableCategories = this.availableCategories.filter(c => c !== categoryName);

    console.log(`📁 Category selected: ${categoryName} by ${lastPlaceTeam.name}`);

    return {
      success: true,
      category: categoryName,
      choosingTeam: lastPlaceTeam
    };
  }

  getNextQuestion() {
    if (!this.currentCategory) {
      return null; // Need to choose category first
    }

    this.currentQuestionIndex++;
    const categoryQuestionsList = categoryQuestions[this.currentCategory];
    
    if (this.currentQuestionIndex >= categoryQuestionsList.length) {
      // This category is done, need to choose new one
      this.currentCategory = null;
      this.currentQuestionIndex = -1;
      this.questionsAnswered++;
      
      // Check if round is complete
      if (this.questionsAnswered >= this.config.questionCount) {
        return null; // Round over
      }
      
      return { needCategoryChoice: true };
    }

    const question = categoryQuestionsList[this.currentQuestionIndex];
    
    return {
      roundType: 'category',
      category: this.currentCategory,
      questionNumber: this.questionsAnswered + 1,
      totalQuestions: this.config.questionCount,
      question: question,
      instructions: 'First team to answer correctly gets bonus points!'
    };
  }

  // Fast-finger mechanics: first to click gets bonus
  processAnswer(teamId, answerIndex, timestamp) {
    const team = gameState.getTeam(teamId);
    if (!team || team.currentAnswer !== null) {
      return { success: false, reason: 'Already answered' };
    }

    const categoryQuestionsList = categoryQuestions[this.currentCategory];
    const question = categoryQuestionsList[this.currentQuestionIndex];
    const isCorrect = answerIndex === question.correctAnswer;
    
    // Record answer with timestamp
    const answerTime = timestamp || Date.now();
    gameState.recordAnswer(teamId, answerIndex);
    team.answerTime = answerTime;

    // Determine if this is the fastest correct answer
    let isFastest = false;
    if (isCorrect) {
      const allAnswers = Array.from(gameState.roundData.answers.values());
      const correctAnswers = allAnswers.filter(a => a.answer === question.correctAnswer);
      
      if (correctAnswers.length === 1) {
        // This is the first correct answer
        isFastest = true;
      }
    }

    // Award points
    let points = 0;
    if (isCorrect) {
      points = this.config.basePoints;
      if (isFastest) {
        points += this.config.firstClickBonus;
      }
      gameState.updateTeamScore(teamId, points);
    }

    return {
      success: true,
      isCorrect,
      isFastest,
      points,
      correctAnswer: question.correctAnswer
    };
  }

  isRoundComplete() {
    return this.questionsAnswered >= this.config.questionCount && this.currentCategory === null;
  }

  getRoundSummary() {
    return {
      roundType: 'category',
      leaderboard: gameState.getLeaderboard()
    };
  }
}

module.exports = CategoryRound;

