// Final Countdown Round - Life points decrease over time while answering, survival mode
// Last team standing wins!
const gameState = require('../gameState');

class DecreasingRound {
  constructor(config) {
    this.config = config;
    this.currentQuestionIndex = -1;
    this.playerLifePoints = new Map(); // teamId -> life points
    this.playerAnswers = new Map(); // teamId -> { answerIndex, timeRemaining, timestamp, timeElapsed }
    this.questionStartTime = null;
    this.eliminatedPlayers = new Set();
    this.questions = [];
  }

  setQuestions(questions) {
    this.questions = this.shuffleArray([...questions]);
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
    this.playerAnswers.clear();
    this.eliminatedPlayers.clear();
    this.questionStartTime = null;

    // Initialize life points - each player starts with their current score (minimum guaranteed)
    const teams = gameState.getActiveTeams();
    const minimumLife = this.config.minimumStartingLife || 100;
    
    teams.forEach(team => {
      // Use score as life points, but guarantee minimum so nobody starts dead
      const lifePoints = Math.max(team.score, minimumLife);
      this.playerLifePoints.set(team.id, lifePoints);
      console.log(`💀 ${team.name} starts with ${lifePoints} life points`);
    });

    console.log('');
    console.log('═══════════════════════════════════════════════');
    console.log('💀 FINAL COUNTDOWN ROUND STARTED - SURVIVAL MODE!');
    console.log('═══════════════════════════════════════════════');
    console.log('');
  }

  getNextQuestion() {
    // Check if round should end (only 1 player left)
    const alivePlayers = this.getAlivePlayers();
    if (alivePlayers.length <= 1) {
      console.log('🏆 Final Countdown complete - winner determined!');
      return null;
    }

    this.currentQuestionIndex++;
    
    if (this.currentQuestionIndex >= this.questions.length) {
      // If we run out of questions, shuffle and start over
      this.questions = this.shuffleArray([...this.questions]);
      this.currentQuestionIndex = 0;
    }

    // Reset state for new question
    this.playerAnswers.clear();
    this.questionStartTime = Date.now();

    const question = this.questions[this.currentQuestionIndex];
    
    console.log(`💀 Question ${this.currentQuestionIndex + 1} - ${alivePlayers.length} players remaining`);

    return {
      roundType: 'decreasing',
      questionNumber: this.currentQuestionIndex + 1,
      totalQuestions: this.questions.length,
      question: {
        question: question.question,
        answers: question.options || question.answers,
        correctAnswer: question.correctAnswer
      },
      timeLimit: this.config.timeLimit,
      decreaseRate: this.config.decreaseRate,
      correctReward: this.config.correctReward,
      wrongPenalty: this.config.wrongPenalty,
      alivePlayers: alivePlayers.length,
      lifePoints: Object.fromEntries(this.playerLifePoints)
    };
  }

  // Get current question without advancing the index (used by revealAnswer)
  getCurrentQuestion() {
    if (this.currentQuestionIndex < 0 || this.currentQuestionIndex >= this.questions.length) {
      return null;
    }
    const question = this.questions[this.currentQuestionIndex];
    return {
      question: question.question,
      answers: question.options || question.answers,
      correctAnswer: question.correctAnswer
    };
  }

  recordAnswer(teamId, answerIndex) {
    const team = gameState.getTeam(teamId);
    
    if (!team) {
      return { success: false, reason: 'Team not found' };
    }

    // Check if eliminated
    if (this.eliminatedPlayers.has(teamId)) {
      return { success: false, reason: 'Player eliminated' };
    }

    // Check if already answered
    if (this.playerAnswers.has(teamId)) {
      return { success: false, reason: 'Already answered' };
    }

    // Calculate time elapsed and remaining
    const now = Date.now();
    const timeElapsed = (now - this.questionStartTime) / 1000; // in seconds
    const timeRemaining = Math.max(0, this.config.timeLimit - timeElapsed);

    // Record the answer
    this.playerAnswers.set(teamId, {
      answerIndex,
      timeRemaining,
      timeElapsed,
      timestamp: now
    });

    console.log(`📝 ${team.name} answered in ${timeElapsed.toFixed(2)}s`);

    return {
      success: true,
      answeredCount: this.playerAnswers.size,
      alivePlayers: this.getAlivePlayers().length
    };
  }

  processAnswers() {
    const question = this.questions[this.currentQuestionIndex];
    const correctAnswer = question.correctAnswer;
    const results = [];

    const alivePlayers = this.getAlivePlayers();

    alivePlayers.forEach(team => {
      const teamId = team.id;
      const currentLife = this.playerLifePoints.get(teamId);
      let newLife = currentLife;
      let pointChange = 0;
      let reason = '';

      const answer = this.playerAnswers.get(teamId);

      if (answer) {
        // Player answered
        const isCorrect = answer.answerIndex === correctAnswer;
        
        // Calculate time-based point loss (points decreased while thinking)
        const timeLoss = Math.floor(answer.timeElapsed * this.config.decreaseRate);
        
        if (isCorrect) {
          // Correct answer: lose time-based points but gain reward
          const reward = this.config.correctReward || 30;
          pointChange = reward - timeLoss;
          newLife = currentLife + pointChange;
          reason = `Correct! +${reward} points, -${timeLoss} time drain`;
          console.log(`  ✅ ${team.name} - Correct in ${answer.timeElapsed.toFixed(1)}s! Life: ${currentLife} → ${newLife}`);
        } else {
          // Wrong answer: lose time-based points AND penalty
          const penalty = this.config.wrongPenalty || 25;
          pointChange = -(timeLoss + penalty);
          newLife = currentLife + pointChange;
          reason = `Wrong! -${penalty} penalty, -${timeLoss} time drain`;
          console.log(`  ❌ ${team.name} - Wrong in ${answer.timeElapsed.toFixed(1)}s! Life: ${currentLife} → ${newLife}`);
        }
      } else {
        // Player didn't answer - lose maximum time penalty (full drain)
        const timeLoss = Math.floor(this.config.timeLimit * this.config.decreaseRate);
        const penalty = this.config.wrongPenalty || 25; // Also apply wrong penalty for no answer
        pointChange = -(timeLoss + penalty);
        newLife = currentLife + pointChange;
        reason = `No answer! -${timeLoss} timeout drain, -${penalty} penalty`;
        console.log(`  ⏰ ${team.name} - No answer! Life: ${currentLife} → ${newLife}`);
      }

      // Update life points
      this.playerLifePoints.set(teamId, newLife);

      // Check for elimination
      const eliminated = newLife <= 0;
      if (eliminated) {
        this.eliminatedPlayers.add(teamId);
        console.log(`  💀💀💀 ${team.name} has been ELIMINATED! 💀💀💀`);
      }

      results.push({
        teamId,
        teamName: team.name,
        answered: !!answer,
        correct: answer ? answer.answerIndex === correctAnswer : false,
        answerIndex: answer ? answer.answerIndex : null,
        timeElapsed: answer ? answer.timeElapsed : this.config.timeLimit,
        oldLife: currentLife,
        newLife: Math.max(0, newLife),
        pointChange,
        reason,
        eliminated
      });
    });

    console.log('─────────────────────────');
    console.log(`  Remaining players: ${this.getAlivePlayers().length}`);
    console.log('');

    return {
      correctAnswer,
      results,
      alivePlayers: this.getAlivePlayers().length,
      eliminatedCount: this.eliminatedPlayers.size,
      lifePoints: Object.fromEntries(this.playerLifePoints)
    };
  }

  getAlivePlayers() {
    const teams = gameState.getActiveTeams();
    return teams.filter(team => !this.eliminatedPlayers.has(team.id));
  }

  getLifePoints(teamId) {
    return this.playerLifePoints.get(teamId) || 0;
  }

  isEliminated(teamId) {
    return this.eliminatedPlayers.has(teamId);
  }

  isComplete() {
    const alivePlayers = this.getAlivePlayers();
    return alivePlayers.length <= 1;
  }

  getRoundSummary() {
    const alivePlayers = this.getAlivePlayers();
    const allTeams = gameState.getActiveTeams();

    // Award bonus points to survivor(s)
    if (alivePlayers.length === 1) {
      const winner = alivePlayers[0];
      const bonusPoints = 50;
      gameState.updateTeamScore(winner.id, bonusPoints);
      console.log(`🏆 ${winner.name} survives and wins ${bonusPoints} bonus points!`);
    }

    return {
      winner: alivePlayers.length === 1 ? alivePlayers[0] : null,
      survivors: alivePlayers.length,
      eliminated: this.eliminatedPlayers.size,
      leaderboard: allTeams.map(team => ({
        id: team.id,
        name: team.name,
        score: team.score,
        eliminated: this.eliminatedPlayers.has(team.id),
        finalLife: this.playerLifePoints.get(team.id) || 0
      })).sort((a, b) => b.score - a.score)
    };
  }

  reset() {
    this.currentQuestionIndex = -1;
    this.playerAnswers.clear();
    this.playerLifePoints.clear();
    this.eliminatedPlayers.clear();
    this.questionStartTime = null;
  }
}

module.exports = DecreasingRound;

