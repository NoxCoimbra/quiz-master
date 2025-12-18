const gameState = require('../gameState');
const warmupQuestions = require('../questions/warmup');

class WarmupRound {
  constructor(config) {
    this.config = config;
    this.questions = warmupQuestions;
    this.currentQuestionIndex = -1;
  }

  start() {
    this.currentQuestionIndex = -1;
  }

  getNextQuestion() {
    this.currentQuestionIndex++;
    
    if (this.currentQuestionIndex >= this.questions.length) {
      return null; // Round over
    }

    const question = this.questions[this.currentQuestionIndex];
    
    return {
      roundType: 'warmup',
      questionNumber: this.currentQuestionIndex + 1,
      totalQuestions: this.questions.length,
      question: question,
      timeLimit: this.config.timeLimit
    };
  }

  // Get current question without advancing the index (used by revealAnswer)
  getCurrentQuestion() {
    if (this.currentQuestionIndex < 0 || this.currentQuestionIndex >= this.questions.length) {
      return null;
    }
    return this.questions[this.currentQuestionIndex];
  }

  processAnswer(teamId, answerIndex) {
    const team = gameState.getTeam(teamId);
    if (!team || team.currentAnswer !== null) {
      return { success: false, reason: 'Already answered' };
    }

    const question = this.questions[this.currentQuestionIndex];
    const isCorrect = answerIndex === question.correctAnswer;
    
    // Record answer
    gameState.recordAnswer(teamId, answerIndex);

    // Award points
    if (isCorrect) {
      gameState.updateTeamScore(teamId, this.config.pointsPerCorrect);
    }

    return {
      success: true,
      isCorrect,
      points: isCorrect ? this.config.pointsPerCorrect : 0,
      correctAnswer: question.correctAnswer
    };
  }

  isRoundComplete() {
    return this.currentQuestionIndex >= this.questions.length - 1;
  }

  getRoundSummary() {
    return {
      roundType: 'warmup',
      leaderboard: gameState.getLeaderboard()
    };
  }
}

module.exports = WarmupRound;

