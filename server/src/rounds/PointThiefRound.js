const { Round, Phase } = require('../core/Round');
const { S2C } = require('../core/protocol');
const { pickChooser } = require('../services/categoryChooser');

// O Ladrão de Pontos (à Buzz!): carrega-se no botão vermelho para entrar na
// fila; o primeiro responde SOZINHO. Certa = pontos + rouba stealPoints a uma
// vítima à escolha. Errada ou timeout = penalização e a vez passa ao seguinte.
// Só se rouba a quem tem pontos; se ninguém tiver, o roubo é saltado com aviso.
// Vítima nunca fica negativa (clamp 0). Escolha com timeout → auto-rouba ao líder.
// Estrutura: N blocos, cada um com escolha de tema + M perguntas — o tema dá
// vantagem a quem o escolhe, por isso o 2.º nunca vai para a mesma equipa.
class PointThiefRound extends Round {
  constructor(ctx, config) {
    super(ctx, config);
    this.block = 0;
    this.firstChooserId = null;
    this.questions = [];
    this.qIndex = -1;
    this.currentQuestion = null;
    this.queue = []; // [{teamId, at}] à espera
    this.activeTeamId = null;
    this.lockedOut = new Set(); // já erraram nesta pergunta
    this.events = []; // histórico da pergunta p/ reveal
    this.thiefTeamId = null;
    this.stealDone = null;
    this.totalQuestions = config.blocks * config.questionsPerBlock;
  }

  onAdminNext() {
    if (this.guard(Phase.INTRO)) return this.countdownThen(() => this.startBlock());
    if (this.guard(Phase.REVEAL) && !this.thiefTeamId) return this.advance();
    if (this.guard(Phase.STEAL_PICK) && this.stealDone) return this.advance();
  }

  onAdminSkip() {
    if (this.guard(Phase.QUESTION)) this.reveal(null);
  }

  forceReveal() {
    this.reveal(null);
  }

  startBlock() {
    this.block += 1;
    const chooserTeamId = this.blockChooserId();
    if (this.block === 1) this.firstChooserId = chooserTeamId;
    this.startCategoryPick({
      minSupply: this.config.questionsPerBlock,
      chooserTeamId,
      onChosen: (category) => {
        this.questions = this.ctx.draw.draw({
          type: 'choice',
          category: category || undefined,
          count: this.config.questionsPerBlock,
        });
        this.qIndex = -1;
        this.nextQuestion();
      },
    });
  }

  // O 2.º tema nunca vai para quem escolheu o 1.º: a ronda partiu-se em dois
  // blocos justamente para repartir a vantagem — repetir o escolhedor devolvia-a
  // inteira, e a dobrar. Com uma equipa só (ou se ela sair), cai no sorteio normal.
  blockChooserId() {
    const teams = this.ctx.state.presentTeams();
    const eligible = teams.filter((t) => t.teamId !== this.firstChooserId);
    const chooser = pickChooser(eligible.length > 0 ? eligible : teams, this.ctx.random);
    return chooser ? chooser.teamId : null;
  }

  advance() {
    if (this.qIndex + 1 < this.questions.length) return this.nextQuestion();
    if (this.block < this.config.blocks) return this.startBlock();
    return this.finish();
  }

  nextQuestion() {
    this.qIndex += 1;
    this.currentQuestion = this.questions[this.qIndex];
    if (!this.currentQuestion) return this.finish();
    this.questionNumber += 1;
    this.thiefTeamId = null;
    this.stealDone = null;
    this.queue = [];
    this.activeTeamId = null;
    this.lockedOut = new Set();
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
      currentValue: this.config.correctPoints,
      stealPoints: this.config.stealPoints,
    };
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

    if (Number(value) === this.currentQuestion.correct) {
      const delta = this.config.correctPoints;
      this.ctx.scoring.apply({ teamId, delta, reason: 'pointThief:certa' });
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
    const before = this.ctx.state.getTeam(teamId)?.score ?? 0;
    this.ctx.scoring.apply({ teamId, delta: -this.config.wrongPenalty, reason: `pointThief:${cause}`, clampMin: 0 });
    const after = this.ctx.state.getTeam(teamId)?.score ?? 0;
    this.events.push({ teamId, outcome: cause, delta: after - before });
    this.lockedOut.add(teamId);
    this.activeTeamId = null;
    this.activateNext();
  }

  onWindowExpired() {
    // janela de buzz fechou: se ninguém está a responder nem em fila → reveal;
    // caso contrário a fila resolve-se sozinha (activateNext trata do resto)
    if (!this.activeTeamId && this.queue.length === 0) this.reveal(null);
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

    this.activeTeamId = null;
    this.queue = [];
    this.thiefTeamId = winnerTeamId;
    this.setPhase(Phase.REVEAL, {
      questionId: q.id,
      correct: q.correct,
      perTeam,
      thiefTeamId: this.thiefTeamId,
      events: this.events,
    });

    // com ladrão: pausa dramática e abre a escolha da vítima
    if (this.thiefTeamId) {
      this.ctx.timers.set('round:toSteal', 3500, () => this.openStealPick());
    }
  }

  openStealPick() {
    if (this.phase !== Phase.REVEAL) return;
    const thief = this.ctx.state.getTeam(this.thiefTeamId);
    if (!thief) {
      this.thiefTeamId = null;
      return;
    }
    const others = this.ctx.state.activeTeams().filter((t) => t.teamId !== this.thiefTeamId);
    if (others.length === 0) {
      this.thiefTeamId = null;
      return;
    }
    const candidates = others.filter((t) => t.score > 0).map((t) => ({ teamId: t.teamId, name: t.name, score: t.score }));
    const scene = { thiefTeamId: this.thiefTeamId, thiefName: thief.name, candidates, amount: this.config.stealPoints };
    if (candidates.length === 0) return this.skipSteal('sem_pontos', scene);

    this.setPhase(
      Phase.STEAL_PICK,
      scene,
      {
        inMs: this.config.stealTimeoutSec * 1000,
        key: 'round:stealPick',
        onExpire: () => this.autoSteal(candidates),
      }
    );
  }

  autoSteal(candidates) {
    if (this.config.autoStealOnTimeout === 'none') {
      this.skipSteal();
      return;
    }
    // rouba ao líder (entre os candidatos que ainda estão em jogo e com pontos)
    const leader = candidates
      .map((c) => this.ctx.state.getTeam(c.teamId))
      .filter((team) => team?.score > 0)
      .sort((a, b) => b.score - a.score)[0];
    if (leader && this.ctx.state.getTeam(this.thiefTeamId)) return this.executeSteal(leader.teamId);
    this.skipSteal();
  }

  // Ninguém é roubado. reason: 'sem_pontos' = não havia a quem.
  skipSteal(reason, scene = this.phaseData) {
    this.stealDone = { skipped: true, ...(reason ? { reason } : {}) };
    this.setPhase(Phase.STEAL_PICK, { ...scene, done: this.stealDone });
  }

  onPick(teamId, pick) {
    if (pick.kind !== 'victim') return super.onPick(teamId, pick);
    if (this.phase !== Phase.STEAL_PICK || this.stealDone) {
      return { accepted: false, reason: 'fora_de_tempo' };
    }
    if (teamId !== this.thiefTeamId) return { accepted: false, reason: 'nao_es_o_ladrao' };
    const victim = this.ctx.state.getTeam(pick.value);
    if (!victim || victim.teamId === teamId) return { accepted: false, reason: 'vitima_invalida' };
    if (victim.score <= 0) return { accepted: false, reason: 'vitima_sem_pontos' };
    this.executeSteal(victim.teamId);
    return { accepted: true };
  }

  executeSteal(victimTeamId) {
    const victim = this.ctx.state.getTeam(victimTeamId);
    const amount = Math.min(this.config.stealPoints, Math.max(0, victim.score));
    this.ctx.timers.clear('round:stealPick');

    this.ctx.scoring.apply({ teamId: victimTeamId, delta: -amount, reason: 'pointThief:roubado', clampMin: 0 });
    this.ctx.scoring.apply({ teamId: this.thiefTeamId, delta: amount, reason: 'pointThief:roubo' });

    this.stealDone = { thiefId: this.thiefTeamId, victimId: victimTeamId, amount };
    this.ctx.emit(S2C.STEAL_DONE, this.stealDone);
    this.setPhase(Phase.STEAL_PICK, { ...this.phaseData, done: this.stealDone });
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
      canSteal: this.phase === Phase.STEAL_PICK && !this.stealDone && teamId === this.thiefTeamId,
    };
  }
}

module.exports = PointThiefRound;
