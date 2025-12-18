const gameState = require('../gameState');
const streakQuestions = require('../questions/streak');

class StreakRound {
  constructor(config) {
    this.config = config;
    this.questions = this.shuffleArray([...streakQuestions]);
    
    // Track global question index (synchronous)
    this.currentQuestionIndex = -1;
    
    // Track each team's streak and progress
    this.teamProgress = new Map(); // teamId -> { streak, score, correctAnswers, hasAnswered }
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
    
    // Initialize progress for all teams
    const teams = gameState.getActiveTeams();
    teams.forEach(team => {
      this.teamProgress.set(team.id, {
        streak: 0,
        score: 0,
        correctAnswers: 0,
        hasAnswered: false
      });
    });
  }

  // Get next question (synchronous - all teams see same question)
  getNextQuestion() {
    this.currentQuestionIndex++;
    
    // Check if round is complete
    if (this.currentQuestionIndex >= this.config.questionCount) {
      return null; // Round complete
    }

    // Reset hasAnswered flag for all teams
    this.teamProgress.forEach(progress => {
      progress.hasAnswered = false;
    });

    // Get question from pool (cycle if needed)
    const questionPoolIndex = this.currentQuestionIndex % this.questions.length;
    const question = this.questions[questionPoolIndex];

    return {
      roundType: 'streak',
      questionNumber: this.currentQuestionIndex + 1,
      totalQuestions: this.config.questionCount,
      question: question.question,
      timeLimit: this.config.timeLimit
    };
  }

  // Process answer for a specific team
  processAnswer(teamId, answerBoolean, answerTime) {
    const progress = this.teamProgress.get(teamId);
    
    if (!progress) {
      return { success: false, reason: 'Team not found' };
    }

    // Check if already answered this question
    if (progress.hasAnswered) {
      return { success: false, reason: 'Already answered this question' };
    }

    // Check if it's a skip (null or undefined)
    const isSkip = answerBoolean === null || answerBoolean === undefined || answerBoolean === 'skip';

    // Get current question
    const questionPoolIndex = this.currentQuestionIndex % this.questions.length;
    const question = this.questions[questionPoolIndex];
    
    let points = 0;
    let isCorrect = false;
    let oldStreak = progress.streak;
    let streakBroken = false;
    
    if (isSkip) {
      // SKIP: No points, streak preserved, no penalty
      points = 0;
      isCorrect = false;
      // Streak stays the same (not broken, not increased)
    } else {
      // Calculate response time if provided
      const responseTime = answerTime || this.config.timeLimit;
      const timeRemaining = Math.max(0, this.config.timeLimit - responseTime);
      
      // Check if correct
      isCorrect = answerBoolean === question.answer;
      
      if (isCorrect) {
        // Increase streak
        progress.streak++;
        progress.correctAnswers++;
        
        // Calculate points with multipliers
        const speedMultiplier = 1 + (timeRemaining / this.config.timeLimit);
        const streakMultiplier = 1 + (progress.streak * 0.2);
        
        points = Math.round(this.config.basePoints * speedMultiplier * streakMultiplier);
        
        progress.score += points;
        gameState.updateTeamScore(teamId, points);
      } else {
        // Wrong answer: Reset streak
        streakBroken = oldStreak > 0;
        progress.streak = 0;
      }
    }
    
    // Mark as answered
    progress.hasAnswered = true;

    return {
      success: true,
      isCorrect,
      isSkip,
      points,
      streak: progress.streak,
      oldStreak: oldStreak,
      streakBroken: streakBroken,
      correctAnswer: question.answer,
      questionsRemaining: this.config.questionCount - (this.currentQuestionIndex + 1),
      totalScore: progress.score,
      correctAnswers: progress.correctAnswers
    };
  }

  // Check if ALL teams have answered the current question
  allTeamsAnswered() {
    const teams = gameState.getActiveTeams();
    if (teams.length === 0) return true;
    
    return teams.every(team => {
      const progress = this.teamProgress.get(team.id);
      return progress && progress.hasAnswered;
    });
  }

  // Check if round is complete
  isComplete() {
    return this.currentQuestionIndex >= this.config.questionCount - 1;
  }

  // Get progress for a specific team
  getTeamProgress(teamId) {
    return this.teamProgress.get(teamId);
  }

  // Get current question without advancing the index (used by revealAnswer)
  getCurrentQuestion() {
    if (this.currentQuestionIndex < 0) {
      return null;
    }
    const questionPoolIndex = this.currentQuestionIndex % this.questions.length;
    const question = this.questions[questionPoolIndex];
    return {
      answer: question.answer,
      correctAnswer: question.answer
    };
  }

  // Get all teams progress (for display)
  getAllProgress() {
    const teams = gameState.getActiveTeams();
    return teams.map(team => {
      const progress = this.teamProgress.get(team.id);
      return {
        teamId: team.id,
        teamName: team.name,
        streak: progress ? progress.streak : 0,
        score: progress ? progress.score : 0,
        correctAnswers: progress ? progress.correctAnswers : 0,
        hasAnswered: progress ? progress.hasAnswered : false
      };
    });
  }

  // Get round summary for round complete screen
  getRoundSummary() {
    const teams = gameState.getActiveTeams();
    return {
      leaderboard: teams.map(team => {
        const progress = this.teamProgress.get(team.id);
        return {
          id: team.id,
          name: team.name,
          score: team.score,
          streak: progress ? progress.streak : 0,
          correctAnswers: progress ? progress.correctAnswers : 0
        };
      }).sort((a, b) => b.score - a.score)
    };
  }

  reset() {
    this.currentQuestionIndex = -1;
    this.teamProgress.clear();
  }
}

module.exports = StreakRound;
