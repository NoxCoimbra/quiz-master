const gameState = require('../gameState');
const redButtonQuestions = require('../questions/redButton');
const CategorySelectionMixin = require('./CategorySelectionMixin');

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
    
    // Apply category selection mixin methods
    this.getCategoryChoices = CategorySelectionMixin.prototype.getCategoryChoices.bind(this);
    this.selectCategory = CategorySelectionMixin.prototype.selectCategory.bind(this);
  }

  start() {
    this.availableCategories = [...this.allCategories];
    this.questionsAnswered = 0;
    this.buzzedInTeam = null;
  }

  getNextQuestion() {
    
    // If we just finished a question, increment counter (but keep the category!)
    if (this.currentCategory !== null && this.currentQuestionIndex >= 0) {
      this.questionsAnswered++;
      this.buzzedInTeam = null;
      this.buzzStartTime = null;
      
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
    const categoryQuestionsList = redButtonQuestions[this.currentCategory];
    
    // Check if we have more questions in this category
    if (this.currentQuestionIndex >= categoryQuestionsList.length) {
      return null; // Round over if we run out
    }
    
    const question = categoryQuestionsList[this.currentQuestionIndex];
    
    // Reset buzz state for new question
    this.buzzedInTeam = null;
    this.buzzStartTime = null;
        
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
    

    return { 
      success: true, 
      teamId,
      teamName: team.name
    };
  }

  // Process answer (only from buzzed-in team) - Multiple choice
  processAnswer(teamId, answerIndex) {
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
       (`⏰ ${team.name} took too long (${timeTaken.toFixed(1)}s)`);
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
    
    // Check if answer is correct (multiple choice)
    const isCorrect = answerIndex === question.correctAnswer;
    
    // Award points or apply penalty
    let points = 0;
    if (isCorrect) {
      points = this.config.pointsPerCorrect;
      gameState.updateTeamScore(teamId, points);
    } else {
      points = -this.config.wrongPenalty;
      if (this.config.wrongPenalty > 0) {
        gameState.updateTeamScore(teamId, points);
      }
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

