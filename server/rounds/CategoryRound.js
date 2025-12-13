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
    const allTeams = gameState.getActiveTeams();
    
    console.log(`📋 Getting category choices. Active teams: ${allTeams.length}`);
    
    if (allTeams.length === 0) {
      console.log('⚠️ No active teams found!');
      return null;
    }
    
    const lastPlaceTeam = gameState.getLastPlaceTeam();
    
    if (!lastPlaceTeam) {
      console.log('⚠️ Could not determine last place team!');
      return null;
    }

    // Shuffle and pick 4 random categories
    const shuffled = [...this.availableCategories].sort(() => Math.random() - 0.5);
    const choices = shuffled.slice(0, Math.min(4, shuffled.length));

    console.log(`✅ Category choices for ${lastPlaceTeam.name}: ${choices.join(', ')}`);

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
    console.log(`🔍 getNextQuestion called: category=${this.currentCategory}, questionIndex=${this.currentQuestionIndex}, answered=${this.questionsAnswered}`);
    
    // If we just finished a question, increment counter (but keep the category!)
    if (this.currentCategory !== null && this.currentQuestionIndex >= 0) {
      console.log(`✅ Completing question ${this.questionsAnswered + 1}`);
      this.questionsAnswered++;
      
      // Check if round is complete
      if (this.questionsAnswered >= this.config.questionCount) {
        console.log(`📊 Category Round Complete: ${this.questionsAnswered}/${this.config.questionCount} questions answered`);
        return null; // Round over
      }
    }

    // If no category selected (only at the very beginning), need to choose one
    if (!this.currentCategory) {
      console.log(`📋 No category selected, requesting category choice`);
      return { needCategoryChoice: true };
    }

    // Get next question from current category
    this.currentQuestionIndex++;
    const categoryQuestionsList = categoryQuestions[this.currentCategory];
    
    // Check if we have more questions in this category
    if (this.currentQuestionIndex >= categoryQuestionsList.length) {
      // Out of questions in this category - shouldn't happen if config is correct
      console.log(`⚠️ No more questions in category ${this.currentCategory}`);
      return null;
    }
    
    const question = categoryQuestionsList[this.currentQuestionIndex];
    
    console.log(`❓ Sending question ${this.questionsAnswered + 1} from category "${this.currentCategory}": ${question.question}`);
    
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

    const categoryQuestionsList = categoryQuestions[this.currentCategory];
    const question = categoryQuestionsList[this.currentQuestionIndex];
    const isCorrect = answerIndex === question.correctAnswer;
    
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
      
      console.log(`⏱️  ${team.name} answered in ${responseTime}s → ${points} points (${this.config.basePoints} base + ${timeBonus} time bonus)`);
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

  getRoundSummary() {
    return {
      roundType: 'category',
      leaderboard: gameState.getLeaderboard()
    };
  }
}

module.exports = CategoryRound;

