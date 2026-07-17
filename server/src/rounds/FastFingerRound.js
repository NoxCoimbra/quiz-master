const { Round, Phase } = require('../core/Round');

// O Dedo Mais Rapidinho: todas as equipas respondem; certa = basePoints +
// bónus proporcional ao tempo restante (timestamps do servidor). Errada = 0.
// Estrutura: N blocos, cada um com escolha de categoria + M perguntas.
class FastFingerRound extends Round {
  constructor(ctx, config) {
    super(ctx, config);
    this.block = 0;
    this.questions = [];
    this.qIndex = -1;
    this.currentQuestion = null;
    this.questionStartAt = 0;
    this.totalQuestions = config.blocks * config.questionsPerBlock;
  }

  onAdminNext() {
    if (this.guard(Phase.INTRO)) return this.countdownThen(() => this.startBlock());
    if (this.guard(Phase.REVEAL)) return this.advance();
  }

  onAdminSkip() {
    if (this.guard(Phase.QUESTION)) this.reveal();
  }

  forceReveal() {
    this.reveal();
  }

  startBlock() {
    this.block += 1;
    this.startCategoryPick({
      minSupply: this.config.questionsPerBlock,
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
    this.openAnswers();
    this.questionStartAt = this.ctx.now();
    this.setPhase(
      Phase.QUESTION,
      { question: this.publicQuestion(this.currentQuestion) },
      { inMs: this.config.timeLimit * 1000, key: 'round:question', onExpire: () => this.reveal() }
    );
  }

  onAnswer(teamId, value) {
    const result = this.acceptAnswer(teamId, Number(value));
    if (result.accepted && this.allAnswered()) {
      // todos responderam — pequena pausa de suspense e revela já
      this.ctx.timers.set('round:question', 700, () => this.reveal());
    }
    return result;
  }

  reveal() {
    if (this.phase !== Phase.QUESTION) return;
    const q = this.currentQuestion;
    const limitMs = this.config.timeLimit * 1000;
    const perTeam = [];
    const ranking = [];

    for (const team of this.ctx.state.activeTeams()) {
      const answer = this.answers.get(team.teamId);
      const isCorrect = !!answer && Number(answer.value) === q.correct;
      let delta = 0;
      if (isCorrect) {
        const elapsed = Math.min(limitMs, Math.max(0, answer.at - this.questionStartAt));
        const remainingRatio = (limitMs - elapsed) / limitMs;
        delta = this.config.basePoints + Math.round(this.config.speedBonus * remainingRatio);
        ranking.push({ teamId: team.teamId, name: team.name, ms: elapsed, delta });
        this.ctx.scoring.apply({ teamId: team.teamId, delta, reason: 'fastFinger:certa' });
      }
      perTeam.push({
        teamId: team.teamId,
        answered: !!answer,
        value: answer ? answer.value : null,
        correct: isCorrect,
        delta,
      });
    }

    ranking.sort((a, b) => a.ms - b.ms);
    this.setPhase(Phase.REVEAL, { questionId: q.id, correct: q.correct, perTeam, ranking });
  }
}

module.exports = FastFingerRound;
