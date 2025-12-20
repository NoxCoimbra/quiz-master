const gameConfig = require('../gameConfig');
const gameState = require('../gameState');
const WarmupRound = require('../rounds/WarmupRound');
const CategoryRound = require('../rounds/CategoryRound');
const RedButtonRound = require('../rounds/RedButtonRound');
const OrderingRound = require('../rounds/OrderingRound');
const MemoryRound = require('../rounds/MemoryRound');
const LifeStealerRound = require('../rounds/LifeStealerRound');
const StreakRound = require('../rounds/StreakRound');
const DecreasingRound = require('../rounds/DecreasingRound');
const decreasingQuestions = require('../questions/decreasing');

class RoundManager {
  constructor() {
    this.currentRound = null;
    this.currentRoundConfig = null;
  }

  startRound(roundType) {
    // Find round config
    this.currentRoundConfig = gameConfig.rounds.find(r => r.type === roundType);
    
    if (!this.currentRoundConfig) {
      return { success: false, reason: 'Invalid round type' };
    }

    // Create round instance using factory pattern
    this.currentRound = this._createRoundInstance(roundType, this.currentRoundConfig);
    
    if (!this.currentRound) {
      return { success: false, reason: 'Round type not implemented' };
    }

    // Special setup for decreasing round
    if (roundType === 'decreasing') {
      this.currentRound.setQuestions(decreasingQuestions);
    }

    this.currentRound.start();
    gameState.startRound(roundType, this.currentRoundConfig);
    gameState.gameStarted = true;


    return {
      success: true,
      roundType,
      roundName: this.currentRoundConfig.name,
      roundDescription: this.currentRoundConfig.description
    };
  }

  getNextQuestion() {
    if (!this.currentRound) {
      return { success: false, reason: 'No active round' };
    }

    gameState.nextQuestion();
    const questionData = this.currentRound.getNextQuestion();

    if (!questionData) {
      // Round complete (null/undefined returned)
      return {
        complete: true,
        summary: this.currentRound.getRoundSummary()
      };
    }

    // Check if round is complete (roundComplete flag set)
    if (questionData.roundComplete) {
      return {
        complete: true,
        summary: this.currentRound.getRoundSummary()
      };
    }

    // Check for special cases (like category selection)
    if (questionData.needCategoryChoice) {
      const categoryChoices = this.currentRound.getCategoryChoices();
      
      if (!categoryChoices) {
        return { success: false, reason: 'Need at least one team to continue' };
      }
      
      return {
        needCategoryChoice: true,
        choices: categoryChoices
      };
    }

    console.log('questionData', questionData)

    return {
      success: true,
      question: questionData
    };
  }

  processAnswer(teamId, answerIndexOrText) {
    if (!this.currentRound) {
      return { success: false, reason: 'No active round' };
    }

    const team = gameState.getTeam(teamId);
    if (!team) {
      return { success: false, reason: 'Team not found' };
    }

    // Process based on round type
    let result;
    if (gameState.currentRound === 'warmup') {
      result = this.currentRound.processAnswer(teamId, answerIndexOrText);
    } else if (gameState.currentRound === 'category') {
      result = this.currentRound.processAnswer(teamId, answerIndexOrText, Date.now());
    } else if (gameState.currentRound === 'redButton') {
      // Red button expects text answer
      result = this.currentRound.processAnswer(teamId, answerIndexOrText);
    } else {
      // Generic fallback for other rounds
      result = this.currentRound.processAnswer(teamId, answerIndexOrText);
    }

    return result;
  }

  selectCategory(teamId, categoryName) {
    const validRounds = ['category', 'redButton', 'ordering'];
    if (!this.currentRound || !validRounds.includes(gameState.currentRound)) {
      return { success: false, reason: 'Not in a round with category selection' };
    }

    return this.currentRound.selectCategory(teamId, categoryName);
  }

  // Ordering Round: Process ordering answer
  processOrderingAnswer(teamId, playerOrder) {
    if (!this.currentRound || gameState.currentRound !== 'ordering') {
      return { success: false, reason: 'Not in ordering round' };
    }

    return this.currentRound.processAnswer(teamId, playerOrder);
  }

  // Red Button Round: Handle buzz-in
  buzzIn(teamId) {
    if (!this.currentRound || gameState.currentRound !== 'redButton') {
      return { success: false, reason: 'Not in red button round' };
    }

    return this.currentRound.buzzIn(teamId);
  }

  revealAnswer() {
    if (!this.currentRound) {
      return null;
    }

    // Use getCurrentQuestion() if available (doesn't advance index)
    // Otherwise fall back to getNextQuestion() for rounds that don't have getCurrentQuestion()
    let question = null;
    if (typeof this.currentRound.getCurrentQuestion === 'function') {
      question = this.currentRound.getCurrentQuestion();
    } else {
      // Fallback: getNextQuestion() for rounds without getCurrentQuestion()
      // This is not ideal as it advances the index, but needed for backward compatibility
      const questionData = this.currentRound.getNextQuestion();
      if (questionData && questionData.question) {
        question = questionData.question;
      }
    }

    // Return the correct answer based on round type
    if (question) {
      // Ordering round: return correctOrder
      if (question.correctOrder) {
        return question.correctOrder;
      }
      // Other rounds: return correctAnswer
      if (question.correctAnswer !== undefined) {
        return question.correctAnswer;
      }
    }
    
    return null;
  }

  reset() {
    this.currentRound = null;
    this.currentRoundConfig = null;
  }

  getCurrentRound() {
    return this.currentRound;
  }

  // Factory pattern - add new round types here
  _createRoundInstance(roundType, config) {
    const roundMap = {
      'warmup': WarmupRound,
      'category': CategoryRound,
      'redButton': RedButtonRound,
      'ordering': OrderingRound,
      'memory': MemoryRound,
      'lifestealer': LifeStealerRound,
      'streak': StreakRound,
      'decreasing': DecreasingRound,
    };

    const RoundClass = roundMap[roundType];
    if (!RoundClass) {
      return null;
    }

    return new RoundClass(config);
  }
}

module.exports = new RoundManager();

