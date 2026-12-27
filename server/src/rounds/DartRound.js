const { Round, Phase } = require('../core/Round');
const { S2C } = require('../core/protocol');

// Lança o Dardo: fastest finger com eliminação. Todos têm 2 vidas.
// O primeiro a acertar ganha o dardo; na TV o alvo salta de equipa em equipa
// e o atirador carrega no VERMELHO para atingir quem o alvo marcar nesse
// instante — pontaria e reflexos. 2 golpes = eliminado.
// Pontos: só no fim (sobreviventes) e nas eliminações (penalizações decrescentes).
class DartRound extends Round {
  constructor(ctx, config) {
    super(ctx, config);
    this.questions = [];
    this.qIndex = -1;
    this.currentQuestion = null;
    this.lives = new Map(); // teamId -> vidas restantes
    this.eliminatedOrder = []; // ordem de eliminação (para as penalizações)
    this.throwerTeamId = null;
    this.targetOrder = []; // equipas por onde o alvo salta
    this.targetIndex = 0;
    this.ended = false;
    this.totalQuestions = config.questionCount;
  }

  onStart() {
    for (const team of this.ctx.state.activeTeams()) {
      this.lives.set(team.teamId, this.config.lives);
    }
    this.questions = this.ctx.draw.draw({ type: 'choice', count: this.config.questionCount });
    this.totalQuestions = this.questions.length;
    super.onStart();
  }

  onAdminNext() {
    if (this.guard(Phase.INTRO)) return this.countdownThen(() => this.nextQuestion());
    if (this.guard(Phase.REVEAL)) return this.nextQuestion();
  }

  onAdminSkip() {
    if (this.guard(Phase.QUESTION)) this.revealNoWinner();
    else if (this.guard(Phase.DART)) this.wasteDart();
  }

  forceReveal() {
    this.revealNoWinner();
  }

  aliveTeamIds() {
    return this.ctx.state
      .activeTeams()
      .filter((t) => (this.lives.get(t.teamId) || 0) > 0)
      .map((t) => t.teamId);
  }

  livesSnapshot() {
    return this.ctx.state.activeTeams().map((t) => ({
      teamId: t.teamId,
      lives: this.lives.get(t.teamId) || 0,
    }));
  }

  nextQuestion() {
    if (this.ended) return;
    const alive = this.aliveTeamIds();
    if (this.qIndex + 1 >= this.questions.length || alive.length <= 1) {
      return this.payoutAndFinish();
    }
    this.qIndex += 1;
    this.currentQuestion = this.questions[this.qIndex];
    this.questionNumber += 1;
    this.throwerTeamId = null;
    this.openAnswers(alive);
    this.setPhase(
      Phase.QUESTION,
      {
        question: this.publicQuestion(this.currentQuestion),
        lives: this.livesSnapshot(),
      },
      { inMs: this.config.timeLimit * 1000, key: 'round:question', onExpire: () => this.revealNoWinner() }
    );
  }

  onAnswer(teamId, value) {
    const result = this.acceptAnswer(teamId, Number(value));
    if (!result.accepted) return result;

    if (Number(value) === this.currentQuestion.correct) {
      // primeiro certo ganha o dardo — resolve já
      this.throwerTeamId = teamId;
      this.openDart();
    } else if (this.allAnswered()) {
      this.ctx.timers.set('round:question', 400, () => this.revealNoWinner());
    }
    return result;
  }

  openDart() {
    // o atirador TAMBÉM entra na roleta: um clique mal cronometrado pode
    // acertar na própria equipa — pontaria com risco a sério.
    const candidates = this.aliveTeamIds();
    if (candidates.length <= 1) return this.revealNoWinner();

    this.targetOrder = candidates;
    // mas nunca se ABRE em cima do atirador (evita o pânico-clique imediato)
    do {
      this.targetIndex = Math.floor(this.ctx.random() * candidates.length);
    } while (candidates[this.targetIndex] === this.throwerTeamId);
    const thrower = this.ctx.state.getTeam(this.throwerTeamId);

    this.setPhase(
      Phase.DART,
      {
        correct: this.currentQuestion.correct,
        questionId: this.currentQuestion.id,
        throwerTeamId: this.throwerTeamId,
        throwerName: thrower ? thrower.name : '?',
        candidates,
        targetTeamId: this.targetOrder[this.targetIndex], // acompanha os saltos (snapshot)
        lives: this.livesSnapshot(),
      },
      {
        inMs: this.config.dartTimeoutSec * 1000,
        key: 'round:dart:timeout',
        onExpire: () => this.wasteDart(),
      }
    );

    // o alvo salta de equipa em equipa — servidor manda, TV mostra
    this.ctx.emit(S2C.DART_TARGET, { targetTeamId: this.targetOrder[this.targetIndex] });
    this.ctx.timers.every('round:dart:hop', this.config.dartHopMs, () => {
      this.targetIndex = (this.targetIndex + 1) % this.targetOrder.length;
      this.phaseData.targetTeamId = this.targetOrder[this.targetIndex];
      this.ctx.emit(S2C.DART_TARGET, { targetTeamId: this.targetOrder[this.targetIndex] });
    });
  }

  onBuzz(teamId) {
    if (this.phase !== Phase.DART) return { accepted: false, reason: 'fora_de_tempo' };
    if (teamId !== this.throwerTeamId) return { accepted: false, reason: 'nao_tens_o_dardo' };
    this.hit(this.targetOrder[this.targetIndex]);
    return { accepted: true };
  }

  hit(targetTeamId) {
    this._stopDartTimers();
    const remaining = Math.max(0, (this.lives.get(targetTeamId) || 0) - 1);
    this.lives.set(targetTeamId, remaining);

    let penalty = 0;
    const eliminated = remaining === 0;
    if (eliminated) {
      penalty = Math.max(
        0,
        this.config.elimPenaltyStart - this.config.elimPenaltyStep * this.eliminatedOrder.length
      );
      this.eliminatedOrder.push(targetTeamId);
      if (penalty > 0) {
        this.ctx.scoring.apply({
          teamId: targetTeamId,
          delta: -penalty,
          reason: 'dart:eliminado',
          clampMin: 0,
        });
      }
    }

    const dartResult = {
      throwerTeamId: this.throwerTeamId,
      targetTeamId,
      livesLeft: remaining,
      eliminated,
      penalty,
      selfHit: targetTeamId === this.throwerTeamId,
    };
    this.ctx.emit(S2C.DART_HIT, dartResult);
    this.reveal(dartResult);
  }

  wasteDart() {
    this._stopDartTimers();
    this.reveal({ wasted: true, throwerTeamId: this.throwerTeamId });
  }

  _stopDartTimers() {
    this.ctx.timers.clear('round:dart:hop');
    this.ctx.timers.clear('round:dart:timeout');
  }

  revealNoWinner() {
    if (this.phase !== Phase.QUESTION) return;
    this.reveal(null);
  }

  // REVEAL comum: resposta certa + resultado do dardo (ou nada)
  reveal(dartResult) {
    const q = this.currentQuestion;
    const perTeam = this.ctx.state.activeTeams().map((team) => {
      const answer = this.answers.get(team.teamId);
      return {
        teamId: team.teamId,
        answered: !!answer,
        value: answer ? answer.value : null,
        correct: !!answer && Number(answer.value) === q.correct,
        delta: 0, // nesta ronda os pontos só mexem nas eliminações e no fim
      };
    });

    this.setPhase(Phase.REVEAL, {
      questionId: q.id,
      correct: q.correct,
      perTeam,
      winnerTeamId: this.throwerTeamId,
      dartResult,
      lives: this.livesSnapshot(),
      // hora real do início: uma TV que religa a meio retoma a animação no ponto certo
      revealAt: this.ctx.wallNow(),
    });
  }

  payoutAndFinish() {
    if (this.ended) return;
    this.ended = true;

    const survivors = [];
    for (const team of this.ctx.state.activeTeams()) {
      const lives = this.lives.get(team.teamId) || 0;
      if (lives <= 0) continue;
      const points = lives >= this.config.lives ? this.config.survivePoints : Math.round(this.config.survivePoints / 2);
      this.ctx.scoring.apply({ teamId: team.teamId, delta: points, reason: 'dart:sobreviveu' });
      survivors.push({ teamId: team.teamId, lives, points });
    }

    this.finish({
      survivors,
      eliminatedOrder: this.eliminatedOrder,
      lives: this.livesSnapshot(),
    });
  }

  onTeamRemoved(teamId) {
    super.onTeamRemoved(teamId);
    this.lives.delete(teamId);
    if (this.phase === Phase.DART) {
      if (teamId === this.throwerTeamId) return this.wasteDart();
      const idx = this.targetOrder.indexOf(teamId);
      if (idx >= 0) {
        this.targetOrder.splice(idx, 1);
        // com o atirador na roleta, sozinho ele não é alvo válido de jogo
        if (this.targetOrder.length <= 1) return this.wasteDart();
        this.targetIndex %= this.targetOrder.length;
      }
    }
  }

  getPrivateFor(teamId) {
    return {
      ...super.getPrivateFor(teamId),
      lives: this.lives.get(teamId) || 0,
      eliminated: (this.lives.get(teamId) || 0) <= 0,
      isThrower: this.phase === Phase.DART && this.throwerTeamId === teamId,
    };
  }
}

module.exports = DartRound;
