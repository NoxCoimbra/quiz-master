const { Round, Phase } = require('../core/Round');

// Sequência V/F: verdadeiro/falso a alta velocidade, auto-conduzida.
// pontos = round(base × (1 + tempoRestante/limite) × (1 + streak × step)).
// Não responder = 0 pontos mas NÃO reseta a streak (o skip clássico).
class StreakRound extends Round {
  constructor(ctx, config) {
    super(ctx, config);
    this.questions = [];
    this.qIndex = -1;
    this.currentQuestion = null;
    this.questionStartAt = 0;
    this.streaks = new Map(); // teamId -> streak atual
    this.totalQuestions = config.questionCount;
  }

  onStart() {
    this.questions = this.ctx.draw.draw({ type: 'boolean', count: this.config.questionCount });
    this.totalQuestions = this.questions.length;
    super.onStart();
  }

  onAdminNext() {
    if (this.guard(Phase.INTRO)) return this.countdownThen(() => this.nextQuestion());
    // auto-conduzida; admin:next em QUESTION força o reveal (emergência)
    if (this.guard(Phase.QUESTION)) return this.reveal();
    if (this.guard(Phase.REVEAL)) return this.advance();
  }

  onAdminSkip() {
    if (this.guard(Phase.QUESTION)) this.reveal();
  }

  forceReveal() {
    this.reveal();
  }

  streakFor(teamId) {
    return this.streaks.get(teamId) || 0;
  }

  advance() {
    if (this.qIndex + 1 < this.questions.length) return this.nextQuestion();
    // extras no scoreboard: melhores streaks da ronda
    return this.finish({
      streaks: [...this.streaks.entries()].map(([teamId, streak]) => ({ teamId, streak })),
    });
  }

  nextQuestion() {
    this.qIndex += 1;
    this.currentQuestion = this.questions[this.qIndex];
    if (!this.currentQuestion) return this.advance();
    this.questionNumber += 1;
    this.openAnswers();
    this.questionStartAt = this.ctx.now();
    this.setPhase(
      Phase.QUESTION,
      {
        question: { id: this.currentQuestion.id, text: this.currentQuestion.text },
        kind: 'boolean',
        streaks: this.publicStreaks(),
      },
      { inMs: this.config.timeLimit * 1000, key: 'round:question', onExpire: () => this.reveal() }
    );
  }

  publicStreaks() {
    return [...this.streaks.entries()]
      .filter(([, streak]) => streak >= 2)
      .map(([teamId, streak]) => ({ teamId, streak }));
  }

  onAnswer(teamId, value) {
    if (typeof value !== 'boolean') return { accepted: false, reason: 'valor_invalido' };
    const result = this.acceptAnswer(teamId, value);
    if (result.accepted && this.allAnswered()) {
      this.ctx.timers.set('round:question', 400, () => this.reveal());
    }
    return result;
  }

  reveal() {
    if (this.phase !== Phase.QUESTION) return;
    const q = this.currentQuestion;
    const limitMs = this.config.timeLimit * 1000;
    const perTeam = [];

    for (const team of this.ctx.state.activeTeams()) {
      const answer = this.answers.get(team.teamId);
      let delta = 0;
      let streak = this.streakFor(team.teamId);

      if (answer) {
        if (answer.value === q.correct) {
          const elapsed = Math.min(limitMs, Math.max(0, answer.at - this.questionStartAt));
          const speedMultiplier = 1 + (limitMs - elapsed) / limitMs;
          // teto no multiplicador de sequência: sem ele, uma run perfeita de 15
          // valia 720 pontos — o dobro do máximo de qualquer outra ronda
          const streakMultiplier = Math.min(
            this.config.maxStreakMultiplier || 2,
            1 + streak * this.config.streakStep
          );
          delta = Math.round(this.config.basePoints * speedMultiplier * streakMultiplier);
          streak += 1;
          this.ctx.scoring.apply({ teamId: team.teamId, delta, reason: 'streak:certa' });
        } else {
          streak = 0; // errar reseta; não responder preserva
        }
        this.streaks.set(team.teamId, streak);
      }

      perTeam.push({
        teamId: team.teamId,
        answered: !!answer,
        value: answer ? answer.value : null,
        correct: !!answer && answer.value === q.correct,
        delta,
        streak,
      });
    }

    this.setPhase(
      Phase.REVEAL,
      { questionId: q.id, correct: q.correct, perTeam, kind: 'boolean' },
      { inMs: this.config.interQuestionMs, key: 'round:next', onExpire: () => this.advance() }
    );
  }
}

module.exports = StreakRound;
