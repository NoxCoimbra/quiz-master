const gameState = require('../gameState');
const categoryQuestions = require('../questions/categories');
const CategorySelectionMixin = require('./CategorySelectionMixin');

class CategoryRound {
  constructor(config) {
    this.config = config;
    this.allCategories = Object.keys(categoryQuestions);
    this.availableCategories = [...this.allCategories];
    this.currentCategory = null;
    this.currentQuestionIndex = -1;
    this.questionsAnswered = 0;
    this.fastestTeamBonus = {}; // Track who clicked first per question
    
    // Apply category selection mixin methods
    this.getCategoryChoices = CategorySelectionMixin.prototype.getCategoryChoices.bind(this);
    this.selectCategory = CategorySelectionMixin.prototype.selectCategory.bind(this);
  }

  start() {
    this.availableCategories = [...this.allCategories];
    this.questionsAnswered = 0;
  }

  getNextQuestion() {
    
    // If we just finished a question, increment counter (but keep the category!)
    if (this.currentCategory !== null && this.currentQuestionIndex >= 0) {
      this.questionsAnswered++;
      
      // Check if round is complete
      if (this.questionsAnswered >= this.config.questionCount) {
        return null; // Round over
      }
    }

    // If no category selected (only at the very beginning), need to choose one
    if (!this.currentCategory) {
      return { needCategoryChoice: true };
    }

    // Get next question from current category
    this.currentQuestionIndex++;
    const categoryQuestionsList = categoryQuestions[this.currentCategory];
    
    // Check if we have more questions in this category
    if (this.currentQuestionIndex >= categoryQuestionsList.length) {
      // Out of questions in this category - shouldn't happen if config is correct
      return null;
    }
    
    const question = categoryQuestionsList[this.currentQuestionIndex];
    
    
    return {
      roundType: 'category',
      category: this.currentCategory,
      questionNumber: this.questionsAnswered + 1,
      totalQuestions: this.config.questionCount,
      question: question,
      timeLimit: this.config.timeLimit,
      instructions: 'Faster answers = more points!'
    };
  }

  // Time-based scoring: faster answers get more points
  processAnswer(teamId, answerIndex, timestamp) {
    const team = gameState.getTeam(teamId);
    if (!team || team.currentAnswer !== null) {
      return { success: false, reason: 'Already answered' };
    }

    if (!this.currentCategory || this.currentQuestionIndex < 0) {
      return { success: false, reason: 'Question not loaded yet' };
    }

    const categoryQuestionsList = categoryQuestions[this.currentCategory];
    const question = categoryQuestionsList[this.currentQuestionIndex];
    
    // Ensure answerIndex is a number for comparison
    const numericAnswerIndex = typeof answerIndex === 'string' ? parseInt(answerIndex, 10) : answerIndex;
    const isCorrect = numericAnswerIndex === question.correctAnswer;

    
    // Record answer with timestamp
    const answerTime = timestamp || Date.now();
    gameState.recordAnswer(teamId, answerIndex);
    team.answerTime = answerTime;

    // Calculate time-based bonus
    let points = 0;
    let timeBonus = 0;
    let responseTime = 0;
    
    if (isCorrect) {
      // Calculate how much time elapsed since question started
      const timeTaken = gameState.getTimeSinceQuestionStart();
      responseTime = Math.round(timeTaken * 10) / 10; // Round to 1 decimal
      
      // Calculate time remaining
      const timeRemaining = Math.max(0, this.config.timeLimit - timeTaken);
      
      // Calculate bonus: full bonus if instant, scales down linearly
      const bonusMultiplier = timeRemaining / this.config.timeLimit;
      timeBonus = Math.round(this.config.maxTimeBonus * bonusMultiplier);
      
      // Total points = base + time bonus
      points = this.config.basePoints + timeBonus;
      
      gameState.updateTeamScore(teamId, points);
      
    }

    return {
      success: true,
      isCorrect,
      points,
      timeBonus,
      responseTime,
      correctAnswer: question.correctAnswer
    };
  }

  isRoundComplete() {
    return this.questionsAnswered >= this.config.questionCount && this.currentCategory === null;
  }

  // Get current question without advancing the index (used by revealAnswer)
  getCurrentQuestion() {
    if (!this.currentCategory || this.currentQuestionIndex < 0) {
      return null;
    }
    const categoryQuestionsList = categoryQuestions[this.currentCategory];
    if (!categoryQuestionsList || this.currentQuestionIndex >= categoryQuestionsList.length) {
      return null;
    }
    return categoryQuestionsList[this.currentQuestionIndex];
  }

  getRoundSummary() {
    return {
      roundType: 'category',
      leaderboard: gameState.getLeaderboard()
    };
  }
}

module.exports = CategoryRound;

