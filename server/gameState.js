class GameState {
  constructor() {
    this.teams = new Map(); // teamId -> {id, name, score, lives, streak, eliminated, ...}
    this.currentRound = null;
    this.currentRoundIndex = -1;
    this.currentQuestionIndex = -1;
    this.roundData = {}; // Round-specific data
    this.gameStarted = false;
  }

  // Team management
  addTeam(teamId, teamName) {
    this.teams.set(teamId, {
      id: teamId,
      name: teamName,
      score: 0,
      lives: 2,
      streak: 0,
      eliminated: false,
      currentAnswer: null,
      answerTime: null,
      connected: true
    });
  }

  getTeam(teamId) {
    return this.teams.get(teamId);
  }

  getAllTeams() {
    return Array.from(this.teams.values());
  }

  getActiveTeams() {
    return this.getAllTeams().filter(t => !t.eliminated);
  }

  updateTeamScore(teamId, points) {
    const team = this.teams.get(teamId);
    if (team) {
      team.score += points;
    }
  }

  removeTeam(teamId) {
    console.log(`🔄 Removing team: ${teamId}`);
    const team = this.teams.get(teamId);
    if (team) {
      this.teams.delete(teamId);
      
      // Also clean up from roundData if they had an answer
      if (this.roundData.answers) {
        this.roundData.answers.delete(teamId);
      }
      
      console.log(`✅ Team removed from gameState: ${team.name}`);
      return true;
    }
    return false;
  }

  // Round management
  startRound(roundType, roundConfig) {
    this.currentRound = roundType;
    this.currentQuestionIndex = -1;
    this.roundData = {
      type: roundType,
      config: roundConfig,
      answers: new Map(),
      startTime: Date.now()
    };
    
    // Reset per-question state
    this.teams.forEach(team => {
      team.currentAnswer = null;
      team.answerTime = null;
    });
  }

  nextQuestion() {
    this.currentQuestionIndex++;
    this.roundData.answers.clear();
    this.roundData.questionStartTime = Date.now();
    
    // Reset per-question state
    this.teams.forEach(team => {
      team.currentAnswer = null;
      team.answerTime = null;
    });
  }

  getQuestionStartTime() {
    return this.roundData.questionStartTime;
  }

  getTimeSinceQuestionStart() {
    if (!this.roundData.questionStartTime) return 0;
    return (Date.now() - this.roundData.questionStartTime) / 1000; 
  }

  recordAnswer(teamId, answer) {
    const team = this.teams.get(teamId);
    if (team && !team.currentAnswer) {
      team.currentAnswer = answer;
      team.answerTime = Date.now();
      this.roundData.answers.set(teamId, {
        answer,
        time: team.answerTime
      });
      return true;
    }
    return false;
  }

  // Leaderboard
  getLeaderboard() {
    return this.getAllTeams()
      .sort((a, b) => b.score - a.score);
  }

  getLastPlaceTeam() {
    const active = this.getActiveTeams();
    if (active.length === 0) return null;
    
    const minScore = Math.min(...active.map(t => t.score));
    
    const lastPlaceTeams = active.filter(t => t.score === minScore);
    
    if (lastPlaceTeams.length > 1) {
      const randomIndex = Math.floor(Math.random() * lastPlaceTeams.length);
      return lastPlaceTeams[randomIndex];
    }
    
    return lastPlaceTeams[0];
  }

  // Reset for new game
  reset() {
    this.teams.clear();
    this.currentRound = null;
    this.currentRoundIndex = -1;
    this.currentQuestionIndex = -1;
    this.roundData = {};
    this.gameStarted = false;
    console.log('✅ Game state reset complete');
  }

  // Get current state for persistence
  getState() {
    return {
      teams: Array.from(this.teams.entries()),
      currentRound: this.currentRound,
      currentRoundIndex: this.currentRoundIndex,
      currentQuestionIndex: this.currentQuestionIndex,
      gameStarted: this.gameStarted
    };
  }

  // Restore state after refresh
  restoreState(state) {
    if (!state) return;
    
    this.teams = new Map(state.teams);
    this.currentRound = state.currentRound;
    this.currentRoundIndex = state.currentRoundIndex;
    this.currentQuestionIndex = state.currentQuestionIndex;
    this.gameStarted = state.gameStarted;
    
    console.log('✅ Game state restored');
  }
}

module.exports = new GameState();