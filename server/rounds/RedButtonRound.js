const gameState = require('../gameState');
const redButtonQuestions = require('../questions/redButton');

class RedButtonRound {
  constructor(config) {
    this.config = config;
    this.allCategories = Object.keys(redButtonQuestions);
    this.availableCategories = [...this.allCategories];
    this.currentCategory = null;
    this.currentQuestionIndex = -1;
    this.questionsAnswered = 0;
    this.buzzedInTeam = null; // Track which team buzzed in
    this.buzzStartTime = null; // When the buzz happened
  }

  start() {
    this.availableCategories = [...this.allCategories];
    this.questionsAnswered = 0;
    this.buzzedInTeam = null;
    console.log('🔴 Red Button Round Started');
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
    
    // If we just finished a question, increment counter and clear state
    if (this.currentCategory !== null && this.currentQuestionIndex >= 0) {
      console.log(`✅ Completing question ${this.questionsAnswered + 1}`);
      this.questionsAnswered++;
      this.currentCategory = null;
      this.currentQuestionIndex = -1;
      this.buzzedInTeam = null;
      this.buzzStartTime = null;
      
      // Check if round is complete
      if (this.questionsAnswered >= this.config.questionCount) {
        console.log(`📊 Red Button Round Complete: ${this.questionsAnswered}/${this.config.questionCount} questions answered`);
        return null; // Round over
      }
    }

    // If no category selected, need to choose one
    if (!this.currentCategory) {
      console.log(`📋 No category selected, requesting category choice`);
      return { needCategoryChoice: true };
    }

    // Get next question from current category
    this.currentQuestionIndex++;
    const categoryQuestionsList = redButtonQuestions[this.currentCategory];
    
    // If we run out of questions in this category, pick a new one
    if (this.currentQuestionIndex >= categoryQuestionsList.length) {
      console.log(`⚠️ No more questions in ${this.currentCategory}, requesting new category`);
      this.currentCategory = null;
      this.currentQuestionIndex = -1;
      return { needCategoryChoice: true };
    }
    
    const question = categoryQuestionsList[this.currentQuestionIndex];
    
    // Reset buzz state for new question
    this.buzzedInTeam = null;
    this.buzzStartTime = null;
    
    console.log(`❓ Red Button Question ${this.questionsAnswered + 1} from "${this.currentCategory}": ${question.question}`);
    
    return {
      roundType: 'redButton',
      category: this.currentCategory,
      questionNumber: this.questionsAnswered + 1,
      totalQuestions: this.config.questionCount,
      question: question,
      timeLimit: this.config.timeLimit,
      instructions: 'Buzz in first to answer!'
    };
  }

  // Handle buzz-in (first team to buzz locks everyone else out)
  buzzIn(teamId) {
    if (this.buzzedInTeam) {
      const buzzedTeam = gameState.getTeam(this.buzzedInTeam);
      return { 
        success: false, 
        reason: `${buzzedTeam.name} already buzzed in!`,
        buzzedTeamId: this.buzzedInTeam
      };
    }
    
    const team = gameState.getTeam(teamId);
    if (!team) {
      return { success: false, reason: 'Team not found' };
    }

    this.buzzedInTeam = teamId;
    this.buzzStartTime = Date.now();
    
    console.log(`🔴 ${team.name} buzzed in!`);
    
    return { 
      success: true, 
      teamId,
      teamName: team.name
    };
  }

  // Process answer (only from buzzed-in team)
  processAnswer(teamId, answerText) {
    // Check if this team is the one who buzzed in
    if (this.buzzedInTeam !== teamId) {
      return { success: false, reason: 'You did not buzz in!' };
    }

    const team = gameState.getTeam(teamId);
    if (!team) {
      return { success: false, reason: 'Team not found' };
    }

    // Check if they answered within time limit
    const timeTaken = (Date.now() - this.buzzStartTime) / 1000;
    if (timeTaken > this.config.timeLimit) {
      console.log(`⏰ ${team.name} took too long (${timeTaken.toFixed(1)}s)`);
      // Apply penalty for timeout
      gameState.updateTeamScore(teamId, -this.config.wrongPenalty);
      return {
        success: true,
        isCorrect: false,
        points: -this.config.wrongPenalty,
        reason: 'Time expired',
        correctAnswer: this.getCurrentQuestion().correctAnswer
      };
    }

    const question = this.getCurrentQuestion();
    
    // Check if answer is correct (case-insensitive match)
    const normalizedAnswer = answerText.trim().toLowerCase();
    const isCorrect = question.acceptableAnswers.some(
      acceptable => acceptable.toLowerCase() === normalizedAnswer
    );
    
    // Award points or apply penalty
    let points = 0;
    if (isCorrect) {
      points = this.config.correctPoints;
      gameState.updateTeamScore(teamId, points);
      console.log(`✅ ${team.name} answered correctly in ${timeTaken.toFixed(1)}s → +${points} points`);
    } else {
      points = -this.config.wrongPenalty;
      if (this.config.wrongPenalty > 0) {
        gameState.updateTeamScore(teamId, points);
      }
      console.log(`❌ ${team.name} answered incorrectly → ${points} points`);
    }

    return {
      success: true,
      isCorrect,
      points,
      responseTime: Math.round(timeTaken * 10) / 10,
      correctAnswer: question.correctAnswer
    };
  }

  getCurrentQuestion() {
    const categoryQuestionsList = redButtonQuestions[this.currentCategory];
    return categoryQuestionsList[this.currentQuestionIndex];
  }

  getBuzzedInTeam() {
    return this.buzzedInTeam;
  }

  isRoundComplete() {
    return this.questionsAnswered >= this.config.questionCount && this.currentCategory === null;
  }

  getRoundSummary() {
    return {
      roundType: 'redButton',
      leaderboard: gameState.getLeaderboard()
    };
  }
}

module.exports = RedButtonRound;

