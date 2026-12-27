const { Round, Phase } = require('../core/Round');
const { S2C } = require('../core/protocol');
const { shuffle } = require('../utils/shuffle');

// A Contagem Final (finale, BUZZ-faithful): a pontuação REAL de cada equipa
// escoa continuamente. Acertar dá pontos, errar tira mais. Chegar a 0 = eliminação.
// Ganha a última equipa viva — fica com o que sobrou. Auto-conduzida.
class FinalCountdownRound extends Round {
  constructor(ctx, config) {
    super(ctx, config);
    this.questions = [];
    this.qIndex = -1;
    this.currentQuestion = null;
    this.eliminated = new Set();
    this.lastFallen = []; // equipas que caíram no mesmo instante, na última eliminação
    this.lastCorrectAt = new Map(); // teamId -> timestamp (desempate)
    this.ended = false;
    this.totalQuestions = 0; // desconhecido (joga até restar 1)
  }

  onStart() {
    // chão de partida: ninguém começa a contagem com muito pouco
    for (const team of this.ctx.state.activeTeams()) {
      this.ctx.scoring.setFloor(team.teamId, this.config.startFloor, 'contagem:chao');
    }
    super.onStart();
  }

  onAdminNext() {
    if (this.guard(Phase.INTRO)) return this.countdownThen(() => this.beginDrain());
  }

  aliveTeams() {
    return this.ctx.state.activeTeams().filter((t) => !this.eliminated.has(t.teamId));
  }

  beginDrain() {
    // a drenagem corre em paralelo às perguntas, do início ao fim da ronda
    this.ctx.timers.every('round:drain', this.config.drainTickMs, () => this.drainTick());
    this.nextQuestion();
  }

  drainTick() {
    // a pontuação só escoa DURANTE a pergunta — na revelação da resposta (e nos
    // intervalos) a contagem congela para toda a gente
    if (this.ended || this.phase !== Phase.QUESTION) return;
    // o dreno ACELERA a cada pergunta — como já não drena na revelação nem em quem
    // bloqueou, é isto que garante que a ronda acaba (tarde, hesitar custa caríssimo).
    // O termo quadrático (drainRampAccel) mantém o início suave durante minutos mas
    // torna o fim inevitável mesmo num duelo de fortes com pontos acumulados.
    const q = Math.max(0, this.qIndex);
    const perSecond =
      this.config.drainPerSecond +
      (this.config.drainRampPerQuestion || 0) * q +
      (this.config.drainRampAccel || 0) * q * q;
    const perTick = perSecond * (this.config.drainTickMs / 1000);
    const newlyEliminated = [];
    const scores = {};
    const frozen = [];

    for (const team of this.aliveTeams()) {
      // quem já respondeu à pergunta atual está "bloqueado" — não drena até à próxima
      if (this.answers.has(team.teamId)) {
        frozen.push(team.teamId);
        scores[team.teamId] = team.score;
        continue;
      }
      this.ctx.scoring.apply({ teamId: team.teamId, delta: -perTick, reason: 'contagem:dreno', clampMin: 0 });
      scores[team.teamId] = team.score;
      if (team.score <= 0) newlyEliminated.push(team);
    }

    if (newlyEliminated.length) this.lastFallen = newlyEliminated.map((t) => t.teamId);
    newlyEliminated.forEach((t) => this.eliminate(t.teamId, scores));
    this.ctx.emit(S2C.DRAIN_TICK, { scores, eliminated: newlyEliminated.map((t) => t.teamId), frozen });

    this.checkEnd();
  }

  // bloqueia já a torre de quem respondeu (sem esperar pelo próximo tick de dreno)
  emitFreeze() {
    const scores = {};
    const frozen = [];
    for (const team of this.aliveTeams()) {
      scores[team.teamId] = team.score;
      if (this.answers.has(team.teamId)) frozen.push(team.teamId);
    }
    this.ctx.emit(S2C.DRAIN_TICK, { scores, eliminated: [], frozen, silent: true });
  }

  eliminate(teamId, scores) {
    if (this.eliminated.has(teamId)) return;
    this.eliminated.add(teamId);
    if (scores) scores[teamId] = 0;
    // se a equipa eliminada estava a responder, remove da elegibilidade
    if (this.eligible) this.eligible.delete(teamId);
  }

  nextQuestion() {
    if (this.ended) return;
    this.qIndex += 1;
    [this.currentQuestion] = this.ctx.draw.draw({ type: 'choice', count: 1 });
    if (!this.currentQuestion) {
      // banco esgotado: recomeça o pool (raro; jogo longo)
      this.ctx.state.usedQuestionIds.clear();
      [this.currentQuestion] = this.ctx.draw.draw({ type: 'choice', count: 1 });
    }
    this.questionNumber += 1;
    this.openAnswers(this.aliveTeams().map((t) => t.teamId));
    this.setPhase(
      Phase.QUESTION,
      { question: this.publicQuestion(this.currentQuestion), alive: this.aliveTeams().map((t) => t.teamId) },
      { inMs: this.config.timeLimit * 1000, key: 'round:question', onExpire: () => this.resolveQuestion() }
    );
  }

  onAnswer(teamId, value) {
    if (this.eliminated.has(teamId)) return { accepted: false, reason: 'eliminado' };
    const result = this.acceptAnswer(teamId, Number(value));
    if (!result.accepted) return result;

    // resolve imediatamente por equipa (o dreno continua a correr)
    const isCorrect = Number(value) === this.currentQuestion.correct;
    if (isCorrect) {
      this.ctx.scoring.apply({ teamId, delta: this.config.correctPoints, reason: 'contagem:certa' });
      this.lastCorrectAt.set(teamId, this.ctx.now());
    } else {
      this.ctx.scoring.apply({ teamId, delta: -this.config.wrongPenalty, reason: 'contagem:errada', clampMin: 0 });
      const team = this.ctx.state.getTeam(teamId);
      if (team && team.score <= 0) {
        this.lastFallen = [teamId];
        this.eliminate(teamId);
        this.ctx.emit(S2C.DRAIN_TICK, { scores: { [teamId]: 0 }, eliminated: [teamId] });
      }
    }

    if (this.checkEnd()) return result;
    // bloqueia já a torre desta equipa na TV (não espera pelo próximo tick)
    this.emitFreeze();
    if (this.allAnswered()) this.resolveQuestion();
    return result;
  }

  resolveQuestion() {
    if (this.ended || this.phase !== Phase.QUESTION) return;
    // sem reveal dramático por pergunta — a contagem é o espetáculo;
    // segue direto para a próxima ao fim de um curto intervalo
    this.ctx.timers.set('round:next', this.config.interQuestionMs, () => this.nextQuestion());
    // fase REVEAL curta: a TV mostra a resposta certa e o telemóvel mostra o
    // resultado pessoal (certa/errada) — daí o perTeam, senão dava "não respondeste"
    const q = this.currentQuestion;
    const perTeam = this.ctx.state.activeTeams().map((team) => {
      const answer = this.answers.get(team.teamId);
      const isCorrect = !!answer && Number(answer.value) === q.correct;
      return {
        teamId: team.teamId,
        answered: !!answer,
        value: answer ? answer.value : null,
        correct: isCorrect,
        delta: isCorrect ? this.config.correctPoints : answer ? -this.config.wrongPenalty : 0,
      };
    });
    this.setPhaseNoDeadline(Phase.REVEAL, {
      questionId: q.id,
      correct: q.correct,
      perTeam,
      alive: this.aliveTeams().map((t) => t.teamId),
      eliminated: [...this.eliminated],
    });
  }

  // muda de fase sem tocar no timer de dreno (que vive fora do ciclo de perguntas)
  setPhaseNoDeadline(phase, data) {
    this.phase = phase;
    this.phaseData = data;
    this.emitPhase();
  }

  checkEnd() {
    if (this.ended) return false;
    const alive = this.aliveTeams();
    if (alive.length <= 1) {
      this.endRound(alive);
      return true;
    }
    return false;
  }

  endRound(alive) {
    this.ended = true;
    this.ctx.timers.clearPrefix('round:');

    let winner = alive[0] || null;
    // eliminação simultânea (0 vivos): entre as que caíram JUNTAS, ganha a do
    // acerto mais recente; se nenhuma acertou, sorteio — há sempre um vencedor
    if (!winner) {
      const fallen = this.lastFallen.map((id) => this.ctx.state.getTeam(id)).filter(Boolean);
      const lastCorrect = (team) => this.lastCorrectAt.get(team.teamId) || 0;
      [winner = null] = shuffle(fallen, this.ctx.random).sort((a, b) => lastCorrect(b) - lastCorrect(a));
    }

    const finalLeaderboard = this.ctx.state.leaderboard();
    this.setPhaseNoDeadline(Phase.SCOREBOARD, {
      winner: winner ? { teamId: winner.teamId, name: winner.name } : null,
      finalLeaderboard,
      isFinale: true,
    });
    // é o fim do JOGO, não só da ronda
    this.finished = true;
    this.ctx.endGame({
      winner: winner ? this.ctx.state.publicTeams().find((t) => t.teamId === winner.teamId) : null,
      finalLeaderboard,
      endedBy: this.type, // a TV animada fica no palco da contagem para coroar o vencedor
    });
  }

  getSnapshot() {
    return {
      ...this.phasePayload(),
      alive: this.aliveTeams().map((t) => t.teamId),
      eliminated: [...this.eliminated],
    };
  }

  getPrivateFor(teamId) {
    return {
      ...super.getPrivateFor(teamId),
      eliminated: this.eliminated.has(teamId),
    };
  }
}

module.exports = FinalCountdownRound;
