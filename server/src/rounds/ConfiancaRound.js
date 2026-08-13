const { Round, Phase } = require('../core/Round');

// Medidor de Confiança: responde E diz quão certo estás (0-100%).
// Certa: ganhas maxPoints × confiança. Errada: PERDES maxPoints × confiança
// (nunca abaixo de 0 no total). Premeia calibração, não só conhecimento:
// 100% só quando tens a certeza absoluta; 0% é um palpite grátis.
class ConfiancaRound extends Round {
  constructor(ctx, config) {
    super(ctx, config);
    this.questions = [];
    this.qIndex = -1;
    this.currentQuestion = null;
    this.totalQuestions = config.questionCount;
  }

  onStart() {
    this.questions = this.ctx.draw.draw({ type: 'choice', count: this.config.questionCount });
    this.totalQuestions = this.questions.length;
    super.onStart();
  }

  onAdminNext() {
    if (this.guard(Phase.INTRO)) return this.countdownThen(() => this.nextQuestion());
    if (this.guard(Phase.REVEAL)) return this.advance();
  }

  onAdminSkip() {
    if (this.guard(Phase.QUESTION)) this.reveal();
  }

  forceReveal() {
    this.reveal();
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
    this.openAnswers();
    this.setPhase(
      Phase.QUESTION,
      { question: this.publicQuestion(this.currentQuestion), maxPoints: this.config.maxPoints },
      { inMs: this.config.timeLimit * 1000, key: 'round:question', onExpire: () => this.reveal() }
    );
  }

  // value = { option: 0-3, confidence: 0-100 }
  onAnswer(teamId, value) {
    const option = Number(value && value.option);
    if (!Number.isInteger(option) || option < 0 || option > 3) {
      return { accepted: false, reason: 'valor_invalido' };
    }
    const confidence = Math.max(0, Math.min(100, Math.round(Number(value.confidence) || 0)));
    const result = this.acceptAnswer(teamId, { option, confidence });
    if (result.accepted && this.allAnswered()) {
      this.ctx.timers.set('round:question', 700, () => this.reveal());
    }
    return result;
  }

  reveal() {
    if (this.phase !== Phase.QUESTION) return;
    const q = this.currentQuestion;
    const perTeam = this.ctx.state.activeTeams().map((team) => {
      const answer = this.answers.get(team.teamId);
      const option = answer ? answer.value.option : null;
      const confidence = answer ? answer.value.confidence : null;
      const isCorrect = answer !== undefined && answer !== null && option === q.correct;
      let delta = 0;
      if (answer) {
        const stake = Math.round((this.config.maxPoints * confidence) / 100);
        delta = isCorrect ? stake : -stake;
        if (delta !== 0) {
          this.ctx.scoring.apply({
            teamId: team.teamId,
            delta,
            reason: isCorrect ? 'confianca:certa' : 'confianca:errada',
            ...(delta < 0 ? { clampMin: 0 } : {}),
          });
        }
      }
      return {
        teamId: team.teamId,
        answered: !!answer,
        value: option,
        confidence,
        correct: isCorrect,
        delta,
      };
    });

    this.setPhase(Phase.REVEAL, { questionId: q.id, correct: q.correct, perTeam });
  }
}

module.exports = ConfiancaRound;
