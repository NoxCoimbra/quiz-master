class GameState {
  constructor() {
    this.teams = new Map(); // teamId -> {id, name, score, lives, streak, eliminated, ...}
    this.currentRound = null;
    this.currentRoundIndex = -1;
    this.currentQuestionIndex = -1;
    this.roundData = {}; // Round-specific data
    this.gameStarted = false;
    
    // Buzzer mappings - buttonIndex -> teamId
    // First team to join gets buzzer 1 (buttons 0-4), second gets buzzer 2 (5-9), etc.
    this.buzzerMappings = new Map(); // buttonIndex -> teamId
    this.teamBuzzerNumbers = new Map(); // teamId -> buzzerNumber (1-4)
  }

  // Team management
  addTeam(teamId, teamName, image = null) {
    this.teams.set(teamId, {
      id: teamId,
      name: teamName,
      image: image,
      score: 0,
      lives: 2,
      streak: 0,
      eliminated: false,
      currentAnswer: null,
      answerTime: null,
      connected: true
    });
    
    // Auto-assign buzzer to new team
    this.assignBuzzerToTeam(teamId);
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
    const team = this.teams.get(teamId);
    if (team) {
      this.teams.delete(teamId);
      this.removeBuzzerMapping(teamId); // Remove buzzer mapping
      
      // Also clean up from roundData if they had an answer
      if (this.roundData.answers) {
        this.roundData.answers.delete(teamId);
      }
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
    this.buzzerMappings.clear(); // Clear buzzer mappings
    this.teamBuzzerNumbers.clear(); // Clear team buzzer numbers
  }

  // Buzzer management
  // Get buzzer number for a team (1-4)
  getBuzzerNumber(teamId) {
    return this.teamBuzzerNumbers.get(teamId) || null;
  }

  // Get team ID from button index
  getTeamByButton(buttonIndex) {
    return this.buzzerMappings.get(buttonIndex) || null;
  }

  // Assign buzzer to team when they join
  assignBuzzerToTeam(teamId) {
    // Find next available buzzer number (1-4)
    const existingBuzzerNumbers = Array.from(this.teamBuzzerNumbers.values());
    let buzzerNumber = 1;
    
    while (existingBuzzerNumbers.includes(buzzerNumber) && buzzerNumber <= 4) {
      buzzerNumber++;
    }
    
    if (buzzerNumber > 4) {
      console.log('⚠️ All buzzers assigned, cannot assign to team:', teamId);
      return null;
    }

    // Map all 5 buttons for this buzzer to the team
    // Buzzer 1: buttons 0-4, Buzzer 2: buttons 5-9, etc.
    const startButtonIndex = (buzzerNumber - 1) * 5;
    for (let i = 0; i < 5; i++) {
      const buttonIndex = startButtonIndex + i;
      this.buzzerMappings.set(buttonIndex, teamId);
    }

    this.teamBuzzerNumbers.set(teamId, buzzerNumber);
    
    const team = this.teams.get(teamId);
    console.log(`🎮 Assigned Buzzer ${buzzerNumber} (buttons ${startButtonIndex}-${startButtonIndex + 4}) to team: ${team ? team.name : teamId}`);
    
    return buzzerNumber;
  }

  // Remove buzzer mapping when team leaves
  removeBuzzerMapping(teamId) {
    const buzzerNumber = this.teamBuzzerNumbers.get(teamId);
    if (!buzzerNumber) return;

    // Remove all button mappings for this buzzer
    const startButtonIndex = (buzzerNumber - 1) * 5;
    for (let i = 0; i < 5; i++) {
      const buttonIndex = startButtonIndex + i;
      this.buzzerMappings.delete(buttonIndex);
    }

    this.teamBuzzerNumbers.delete(teamId);
    
    const team = this.teams.get(teamId);
    console.log(`🎮 Removed Buzzer ${buzzerNumber} mapping for team: ${team ? team.name : teamId}`);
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
    
  }
}

module.exports = new GameState();