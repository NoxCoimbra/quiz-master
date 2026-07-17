const { Round, Phase } = require('../core/Round');
const { S2C } = require('../core/protocol');

// O Ladrão de Pontos: todos respondem; cada certa vale basePoints; o PRIMEIRO
// a acertar (timestamp do servidor) rouba stealPoints a uma vítima à escolha.
// Vítima nunca fica negativa (clamp 0). Escolha com timeout → auto-rouba ao líder.
class PointThiefRound extends Round {
  constructor(ctx, config) {
    super(ctx, config);
    this.questions = [];
    this.qIndex = -1;
    this.currentQuestion = null;
    this.thiefTeamId = null;
    this.stealDone = null;
    this.totalQuestions = config.questionCount;
  }

  onAdminNext() {
    if (this.guard(Phase.INTRO)) return this.countdownThen(() => this.startPick());
    if (this.guard(Phase.REVEAL) && !this.thiefTeamId) return this.advance();
    if (this.guard(Phase.STEAL_PICK) && this.stealDone) return this.advance();
  }

  onAdminSkip() {
    if (this.guard(Phase.QUESTION)) this.reveal();
  }

  forceReveal() {
    this.reveal();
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
    this.thiefTeamId = null;
    this.stealDone = null;
    this.openAnswers();
    this.setPhase(
      Phase.QUESTION,
      { question: this.publicQuestion(this.currentQuestion) },
      { inMs: this.config.timeLimit * 1000, key: 'round:question', onExpire: () => this.reveal() }
    );
  }

  onAnswer(teamId, value) {
    const result = this.acceptAnswer(teamId, Number(value));
    if (result.accepted && this.allAnswered()) {
      this.ctx.timers.set('round:question', 700, () => this.reveal());
    }
    return result;
  }

  reveal() {
    if (this.phase !== Phase.QUESTION) return;
    const q = this.currentQuestion;
    const perTeam = [];
    let first = null;

    for (const team of this.ctx.state.activeTeams()) {
      const answer = this.answers.get(team.teamId);
      const isCorrect = !!answer && Number(answer.value) === q.correct;
      let delta = 0;
      if (isCorrect) {
        delta = this.config.basePoints;
        this.ctx.scoring.apply({ teamId: team.teamId, delta, reason: 'pointThief:certa' });
        if (!first || answer.at < first.at) first = { teamId: team.teamId, at: answer.at };
      }
      perTeam.push({
        teamId: team.teamId,
        answered: !!answer,
        value: answer ? answer.value : null,
        correct: isCorrect,
        delta,
      });
    }

    this.thiefTeamId = first ? first.teamId : null;
    this.setPhase(Phase.REVEAL, {
      questionId: q.id,
      correct: q.correct,
      perTeam,
      thiefTeamId: this.thiefTeamId,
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
    const candidates = this.ctx.state
      .activeTeams()
      .filter((t) => t.teamId !== this.thiefTeamId)
      .map((t) => ({ teamId: t.teamId, name: t.name, score: t.score }));

    if (candidates.length === 0) {
      this.thiefTeamId = null;
      return;
    }

    this.setPhase(
      Phase.STEAL_PICK,
      { thiefTeamId: this.thiefTeamId, thiefName: thief.name, candidates, amount: this.config.stealPoints },
      {
        inMs: this.config.stealTimeoutSec * 1000,
        key: 'round:stealPick',
        onExpire: () => this.autoSteal(candidates),
      }
    );
  }

  autoSteal(candidates) {
    if (this.config.autoStealOnTimeout === 'none') {
      this.stealDone = { skipped: true };
      this.setPhase(Phase.STEAL_PICK, { ...this.phaseData, done: this.stealDone });
      return;
    }
    // rouba ao líder (entre os candidatos)
    const leader = [...candidates].sort((a, b) => b.score - a.score)[0];
    this.executeSteal(leader.teamId);
  }

  onPick(teamId, pick) {
    if (pick.kind !== 'victim') return super.onPick(teamId, pick);
    if (this.phase !== Phase.STEAL_PICK || this.stealDone) {
      return { accepted: false, reason: 'fora_de_tempo' };
    }
    if (teamId !== this.thiefTeamId) return { accepted: false, reason: 'nao_es_o_ladrao' };
    const victim = this.ctx.state.getTeam(pick.value);
    if (!victim || victim.teamId === teamId) return { accepted: false, reason: 'vitima_invalida' };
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

  getPrivateFor(teamId) {
    return {
      ...super.getPrivateFor(teamId),
      canSteal: this.phase === Phase.STEAL_PICK && !this.stealDone && teamId === this.thiefTeamId,
    };
  }
}

module.exports = PointThiefRound;
