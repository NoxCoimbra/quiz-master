// Life-Stealer Round - First correct answer wins and steals points from chosen team
const gameState = require('../gameState');
const lifestealerQuestions = require('../questions/lifestealer');

class LifeStealerRound {
  constructor(config) {
    this.config = config;
    this.questions = this.shuffleArray([...lifestealerQuestions]);
    this.currentQuestionIndex = -1;
    this.firstCorrectTeam = null; // Team that answered first and correct
    this.answeredTeams = new Set(); // Teams that already answered this question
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
    this.firstCorrectTeam = null;
    this.answeredTeams.clear();
  }

  getNextQuestion() {
    this.currentQuestionIndex++;
    
    if (this.currentQuestionIndex >= this.config.questionCount) {
      return null; // Round complete
    }

    // Reset state for new question
    this.firstCorrectTeam = null;
    this.answeredTeams.clear();

    const questionIndex = this.currentQuestionIndex % this.questions.length;
    const questionData = this.questions[questionIndex];

    // Return nested structure consistent with other rounds
    // Display does: setCurrentQuestion(data.question) where data.question is the question object
    return {
      roundType: 'lifestealer',
      questionNumber: this.currentQuestionIndex + 1,
      totalQuestions: this.config.questionCount,
      question: questionData, // Full question object: { question, answers, correctAnswer }
      timeLimit: this.config.timeLimit
    };
  }

  processAnswer(teamId, answerIndex) {
    const team = gameState.getTeam(teamId);
    
    if (!team) {
      return { success: false, reason: 'Team not found' };
    }
  
    // Check if already answered
    if (this.answeredTeams.has(teamId)) {
      return { success: false, reason: 'Already answered' };
    }
  
    // Record the answer (so TeamContainer can display it)
    gameState.recordAnswer(teamId, answerIndex);
  
    // Get current question
    const questionIndex = this.currentQuestionIndex % this.questions.length;
    const question = this.questions[questionIndex];
    
    // Ensure both are numbers for comparison
    const playerAnswer = parseInt(answerIndex, 10);
    const correctAnswer = parseInt(question.correctAnswer, 10);
    
    const isCorrect = playerAnswer === correctAnswer;
    let points = 0;
    let canSteal = false;
  
    if (isCorrect) {
      // Check if this is the first correct answer
      if (!this.firstCorrectTeam) {
        this.firstCorrectTeam = teamId;
        points = this.config.correctPoints;
        canSteal = true;
        gameState.updateTeamScore(teamId, points);
        
        console.log(`✅ ${team.name} - FIRST CORRECT! Can steal points!`);
      } else {
        // Too late - someone else got it first
        points = 0;
        console.log(`⏰ ${team.name} - Correct but too late!`);
      }
    } else {
      // Wrong answer - penalty
      points = -this.config.wrongPenalty;
      gameState.updateTeamScore(teamId, points);
      console.log(`❌ ${team.name} - Wrong! ${points} pts`);
    }
  
    this.answeredTeams.add(teamId);
  
    return {
      success: true,
      isCorrect,
      isFirstCorrect: isCorrect && canSteal,
      points,
      canSteal,
      correctAnswer: question.correctAnswer,
      answeredCount: this.answeredTeams.size,
      totalTeams: gameState.getActiveTeams().length
    };
  }

  // Process point stealing
  stealPoints(stealerTeamId, victimTeamId) {
    if (this.firstCorrectTeam !== stealerTeamId) {
      return { success: false, reason: 'Not authorized to steal' };
    }

    const stealerTeam = gameState.getTeam(stealerTeamId);
    const victimTeam = gameState.getTeam(victimTeamId);

    if (!stealerTeam || !victimTeam) {
      return { success: false, reason: 'Team not found' };
    }

    if (stealerTeamId === victimTeamId) {
      return { success: false, reason: 'Cannot steal from yourself' };
    }

    const stolenPoints = this.config.stealPoints;

    // Remove points from victim
    gameState.updateTeamScore(victimTeamId, -stolenPoints);
    
    // Add points to stealer
    gameState.updateTeamScore(stealerTeamId, stolenPoints);

    console.log(`💰 ${stealerTeam.name} stole ${stolenPoints} points from ${victimTeam.name}!`);

    // Clear the first correct team so they can't steal again
    this.firstCorrectTeam = null;

    return {
      success: true,
      stealerTeam: stealerTeam.name,
      victimTeam: victimTeam.name,
      stolenPoints
    };
  }

  isComplete() {
    return this.currentQuestionIndex >= this.config.questionCount - 1;
  }

  getCurrentQuestion() {
    if (this.currentQuestionIndex < 0) return null;
    const questionIndex = this.currentQuestionIndex % this.questions.length;
    return this.questions[questionIndex];
  }

  getRoundSummary() {
    const teams = gameState.getActiveTeams();
    return {
      leaderboard: teams.map(team => ({
        id: team.id,
        name: team.name,
        score: team.score
      })).sort((a, b) => b.score - a.score)
    };
  }

  reset() {
    this.currentQuestionIndex = -1;
    this.firstCorrectTeam = null;
    this.answeredTeams.clear();
  }
}

module.exports = LifeStealerRound;

