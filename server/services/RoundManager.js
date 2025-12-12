const gameConfig = require('../gameConfig');
const gameState = require('../gameState');
const WarmupRound = require('../rounds/WarmupRound');
const CategoryRound = require('../rounds/CategoryRound');
const RedButtonRound = require('../rounds/RedButtonRound');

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

    this.currentRound.start();
    gameState.startRound(roundType, this.currentRoundConfig);
    gameState.gameStarted = true;

    console.log(`✅ Round ${this.currentRoundConfig.name} initialized`);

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
      // Round complete
      console.log('🏁 Round Complete');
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
    const validRounds = ['category', 'redButton'];
    if (!this.currentRound || !validRounds.includes(gameState.currentRound)) {
      return { success: false, reason: 'Not in a round with category selection' };
    }

    return this.currentRound.selectCategory(teamId, categoryName);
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
    
    const questionData = this.currentRound.getNextQuestion();
    if (questionData && questionData.question) {
      return questionData.question.correctAnswer;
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
      // Add more round types as you implement them:
      // 'ordering': OrderingRound,
      // 'lifestealer': LifestealerRound,
      // 'memory': MemoryRound,
      // 'streak': StreakRound,
      // 'decreasing': DecreasingRound,
    };

    const RoundClass = roundMap[roundType];
    if (!RoundClass) {
      console.log(`⚠️ Round type '${roundType}' not yet implemented`);
      return null;
    }

    return new RoundClass(config);
  }
}

module.exports = new RoundManager();

