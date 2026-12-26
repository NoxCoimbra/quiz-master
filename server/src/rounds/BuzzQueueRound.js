const { Round, Phase } = require('../core/Round');
const { S2C } = require('../core/protocol');

// Botão Vermelho em fila: buzzes entram numa fila por ordem de chegada.
// O primeiro responde; ERRADA ou timeout = penalização e a vez passa ao
// seguinte (por menos pontos por salto). Certa = pontos. Fila vazia = reveal.
class BuzzQueueRound extends Round {
  constructor(ctx, config) {
    super(ctx, config);
    this.questions = [];
    this.qIndex = -1;
    this.currentQuestion = null;
    this.queue = []; // [{teamId, at}] à espera
    this.activeTeamId = null;
    this.lockedOut = new Set(); // já erraram nesta pergunta
    this.hop = 0; // quantas equipas já falharam
    this.events = []; // histórico da pergunta p/ reveal
    this.totalQuestions = config.questionCount;
  }

  onAdminNext() {
    if (this.guard(Phase.INTRO)) return this.countdownThen(() => this.startPick());
    if (this.guard(Phase.REVEAL)) return this.advance();
  }

  onAdminSkip() {
    if (this.guard(Phase.QUESTION)) this.reveal(null);
  }

  forceReveal() {
    this.reveal(null);
  }

  startPick() {
    this.startCategoryPick({
      minSupply: this.config.questionCount,
      onChosen: (category) => {
        this.questions = this.ctx.draw.draw({
          type: 'choice',
          category: category || undefined,
          count: this.config.questionCount,
        });
        this.nextQuestion();
      },
    });
  }

  advance() {
    if (this.qIndex + 1 < this.questions.length) return this.nextQuestion();
    return this.finish();
  }

  nextQuestion() {
    this.qIndex += 1;
    this.currentQuestion = this.questions[this.qIndex];
    if (!this.currentQuestion) return this.finish();
    this.questionNumber += 1;
    this.queue = [];
    this.activeTeamId = null;
    this.lockedOut = new Set();
    this.hop = 0;
    this.events = [];
    this.openAnswers();
    this.setPhase(
      Phase.QUESTION,
      { question: this.publicQuestion(this.currentQuestion), kind: 'buzz', queueState: this.queueState() },
      { inMs: this.config.timeLimit * 1000, key: 'round:buzzWindow', onExpire: () => this.onWindowExpired() }
    );
  }

  queueState() {
    return {
      queue: this.queue.map((entry, i) => ({ teamId: entry.teamId, position: i + 1 })),
      activeTeamId: this.activeTeamId,
      answerDeadline: this.activeTeamId ? this.ctx.timers.deadline('round:answer') : null,
      lockedOut: [...this.lockedOut],
      currentValue: this.currentValue(),
    };
  }

  currentValue() {
    return Math.max(
      this.config.correctPoints - this.hop * this.config.decreasePerHop,
      this.config.minPoints
    );
  }

  broadcastQueue() {
    this.phaseData = { ...this.phaseData, queueState: this.queueState() };
    this.ctx.emit(S2C.BUZZ_QUEUE, this.queueState());
  }

  onBuzz(teamId) {
    if (this.phase !== Phase.QUESTION) return { accepted: false, reason: 'fora_de_tempo' };
    if (this.lockedOut.has(teamId)) return { accepted: false, reason: 'bloqueado' };
    if (this.activeTeamId === teamId || this.queue.some((e) => e.teamId === teamId)) {
      return { accepted: false, reason: 'ja_na_fila' };
    }
    this.queue.push({ teamId, at: this.ctx.now() });
    if (!this.activeTeamId) this.activateNext();
    else this.broadcastQueue();
    return { accepted: true };
  }

  activateNext() {
    const next = this.queue.shift();
    if (!next) {
      this.activeTeamId = null;
      this.broadcastQueue();
      // ninguém na fila: se a janela já fechou, revela já
      if (!this.ctx.timers.has('round:buzzWindow')) this.reveal(null);
      return;
    }
    this.activeTeamId = next.teamId;
    this.ctx.timers.set('round:answer', this.config.answerTimeoutSec * 1000, () => {
      this.failActive('timeout');
    });
    this.broadcastQueue();
  }

  onAnswer(teamId, value) {
    if (this.phase !== Phase.QUESTION) return { accepted: false, reason: 'fora_de_tempo' };
    if (teamId !== this.activeTeamId) return { accepted: false, reason: 'nao_e_a_tua_vez' };

    const isCorrect = Number(value) === this.currentQuestion.correct;
    if (isCorrect) {
      const delta = this.currentValue();
      this.ctx.scoring.apply({ teamId, delta, reason: 'buzzQueue:certa' });
      this.events.push({ teamId, outcome: 'correct', delta });
      this.reveal(teamId);
    } else {
      this.failActive('wrong');
    }
    return { accepted: true };
  }

  failActive(cause) {
    const teamId = this.activeTeamId;
    if (!teamId) return;
    this.ctx.timers.clear('round:answer');
    this.ctx.scoring.apply({ teamId, delta: -this.config.wrongPenalty, reason: `buzzQueue:${cause}` });
    this.events.push({ teamId, outcome: cause, delta: -this.config.wrongPenalty });
    this.lockedOut.add(teamId);
    this.hop += 1;
    this.activeTeamId = null;
    this.activateNext();
  }

  onWindowExpired() {
    // janela de buzz fechou: se ninguém está a responder nem em fila → reveal
    if (!this.activeTeamId && this.queue.length === 0) this.reveal(null);
    // caso contrário deixa a fila resolver-se (activateNext trata do resto)
  }

  reveal(winnerTeamId) {
    if (this.phase !== Phase.QUESTION) return;
    this.ctx.timers.clear('round:answer');
    this.ctx.timers.clear('round:buzzWindow');
    const q = this.currentQuestion;

    const perTeam = this.ctx.state.activeTeams().map((team) => {
      const event = this.events.find((e) => e.teamId === team.teamId);
      return {
        teamId: team.teamId,
        answered: !!event,
        correct: event?.outcome === 'correct',
        delta: event?.delta || 0,
      };
    });

    this.setPhase(Phase.REVEAL, {
      questionId: q.id,
      correct: q.correct,
      perTeam,
      winnerTeamId,
      events: this.events,
    });
  }

  onTeamRemoved(teamId) {
    super.onTeamRemoved(teamId);
    this.queue = this.queue.filter((e) => e.teamId !== teamId);
    if (this.activeTeamId === teamId) {
      this.ctx.timers.clear('round:answer');
      this.activeTeamId = null;
      if (this.phase === Phase.QUESTION) this.activateNext();
    }
  }

  // o prazo de resposta muda com a pausa: recalcula em vez de reenviar o antigo
  getSnapshot() {
    if (this.phase === Phase.QUESTION) {
      this.phaseData = { ...this.phaseData, queueState: this.queueState() };
    }
    return super.getSnapshot();
  }

  getPrivateFor(teamId) {
    const queuePosition = this.queue.findIndex((e) => e.teamId === teamId);
    return {
      ...super.getPrivateFor(teamId),
      isActive: this.activeTeamId === teamId,
      queuePosition: queuePosition >= 0 ? queuePosition + 1 : null,
      lockedOut: this.lockedOut.has(teamId),
    };
  }
}

module.exports = BuzzQueueRound;
