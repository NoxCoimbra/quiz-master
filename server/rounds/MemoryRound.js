// Memory Round - Players watch a sequence and answer questions about it
const gameState = require('../gameState');
const memoryQuestions = require('../questions/memory');

class MemoryRound {
  constructor(config) {
    this.config = config;
    this.questions = [];
    this.currentQuestionIndex = -1;
    this.currentCategory = null;
    
    this.initializeQuestions();
  }

  initializeQuestions() {
    // Prepare category-based questions
    Object.keys(memoryQuestions).forEach(category => {
      const categoryQuestions = memoryQuestions[category];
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
  }

  getNextQuestion() {
    // Find next unused question from any category
    const availableQuestions = this.questions.filter(q => !q.used);

    if (availableQuestions.length === 0) {
      return {
        success: false,
        reason: 'No more questions available',
        roundComplete: true
      };
    }

    // Get the first available question and mark it as used
    const question = availableQuestions[0];
    question.used = true;
    this.currentQuestionIndex++;

    // Determine if this is a media-based question (video/image) or sequence-based
    const hasMedia = !!question.media;

    return {
      roundType: 'memory',
      category: question.category,
      questionNumber: this.currentQuestionIndex + 1,
      totalQuestions: this.config.questionCount,
      
      // Phase 1: Media or Sequence to memorize
      sequence: question.sequence || null, // Text/emoji sequence
      media: question.media || null, // Video/image (takes priority over sequence)
      sequenceDisplayTime: this.config.sequenceDisplayTime, // Time to show sequence (ms)
      hasMedia, // Flag to indicate media vs sequence mode
      
      // Phase 2: Question and options
      question: question.question, // The question text
      options: question.options, // Multiple choice options
      answers: question.options, // Alias for TV Display compatibility
      correctAnswer: question.correctOption, // Index of correct option
      
      timeLimit: this.config.timeLimit // Time to answer after sequence/video
    };
  }

  // Process player's answer
  processAnswer(teamId, answerIndex) {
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
    
    // Validate the answer
    const isCorrect = answerIndex === currentQuestion.correctOption;

    gameState.recordAnswer(teamId, answerIndex);
    team.answerTime = Date.now();

    // Calculate points
    let points = 0;
    if (isCorrect) {
      points = this.config.pointsPerCorrect;
      gameState.updateTeamScore(teamId, points);
    } else {
    }

    // Mark as answered
    gameState.roundData.answers.set(teamId, {
      answerIndex,
      isCorrect,
      points,
      timestamp: Date.now()
    });

    return {
      success: true,
      isCorrect,
      points,
      correctAnswer: currentQuestion.correctOption,
      // Return the correct option text for feedback display
      correctAnswerText: currentQuestion.options[currentQuestion.correctOption]
    };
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

  // Get current question without advancing the index (used by revealAnswer)
  getCurrentQuestion() {
    const usedQuestions = this.questions.filter(q => q.used);
    if (usedQuestions.length === 0) {
      return null;
    }
    const currentQuestion = usedQuestions[usedQuestions.length - 1];
    return {
      correctAnswer: currentQuestion.correctOption
    };
  }

  getRoundSummary() {
    return {
      roundType: 'memory',
      leaderboard: gameState.getLeaderboard()
    };
  }
}

module.exports = MemoryRound;

