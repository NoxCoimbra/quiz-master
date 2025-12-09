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
    return active.reduce((min, team) => 
      team.score < min.score ? team : min
    );
  }

  // Reset for new game
  reset() {
    this.teams.clear();
    this.currentRound = null;
    this.currentRoundIndex = -1;
    this.currentQuestionIndex = -1;
    this.roundData = {};
    this.gameStarted = false;
  }
}

module.exports = new GameState();