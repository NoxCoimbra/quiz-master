const { Round, Phase } = require('../core/Round');

// O Salto: a resposta é um NÚMERO. Cada equipa salta para o seu palpite numa ponte
// que vai de min a max; a ponte parte-se no número certo: ganha quem ficar mais perto
// SEM passar; quem passa cai. Todos voltam a saltar na pergunta seguinte.
// O reveal não tem prazo: a TV anima durante revealMs e o anfitrião avança.
class SaltoRound extends Round {
  constructor(ctx, config) {
    super(ctx, config);
    this.questions = [];
    this.currentQuestion = null;
    this.totalQuestions = config.questionCount;
  }

  onStart() {
    this.questions = this.ctx.draw.draw({ type: 'numeric', count: this.config.questionCount });
    this.totalQuestions = this.questions.length;
    super.onStart();
  }

  onAdminNext() {
    if (this.guard(Phase.INTRO)) return this.countdownThen(() => this.nextQuestion());
    if (this.guard(Phase.QUESTION)) return this.reveal();
    if (this.guard(Phase.REVEAL)) return this.nextQuestion();
  }

  onAdminSkip() {
    if (this.guard(Phase.QUESTION)) this.reveal();
  }

  forceReveal() {
    this.reveal();
  }

  nextQuestion() {
    this.currentQuestion = this.questions[this.questionNumber];
    if (!this.currentQuestion) return this.finish();
    this.questionNumber += 1;
    const q = this.currentQuestion;
    this.openAnswers();
    this.setPhase(
      Phase.QUESTION,
      {
        question: { id: q.id, text: q.text, category: q.category, unit: q.unit, min: q.min, max: q.max, step: q.step },
        kind: 'numeric',
      },
      { inMs: this.config.timeLimit * 1000, key: 'round:question', onExpire: () => this.reveal() }
    );
  }

  // Encosta o palpite ao intervalo e à grelha do slider (min + k·passo).
  snap(value) {
    const { min, max, step } = this.currentQuestion;
    const steps = Math.round((Math.min(max, Math.max(min, value)) - min) / step);
    const snapped = Math.min(max, min + steps * step);
    return Number(snapped.toFixed(6)); // sem lixo de vírgula flutuante em passos decimais
  }

  onAnswer(teamId, value) {
    if (typeof value !== 'number' || !Number.isFinite(value)) return { accepted: false, reason: 'valor_invalido' };
    if (this.phase !== Phase.QUESTION) return { accepted: false, reason: 'fora_de_tempo' };
    const result = this.acceptAnswer(teamId, this.snap(value));
    if (result.accepted && this.allAnswered()) {
      this.ctx.timers.set('round:question', 600, () => this.reveal());
    }
    return result;
  }

  reveal() {
    if (this.phase !== Phase.QUESTION) return;
    const q = this.currentQuestion;
    const points = this.config.points || [];

    const perTeam = this.ctx.state.activeTeams().map((team) => {
      const answer = this.answers.get(team.teamId);
      const guess = answer ? answer.value : null;
      return {
        teamId: team.teamId,
        answered: !!answer,
        guess,
        over: !!answer && guess > q.answer,
        exact: !!answer && guess === q.answer,
        rank: null,
        correct: false,
        delta: 0,
      };
    });

    // quem ficou na ponte, do mais perto da ponta ao mais longe;
    // palpites iguais partilham o lugar e o seguinte é saltado (1, 1, 3)
    const landed = perTeam.filter((p) => p.answered && !p.over).sort((a, b) => b.guess - a.guess);
    landed.forEach((entry, index) => {
      entry.rank = index > 0 && landed[index - 1].guess === entry.guess ? landed[index - 1].rank : index + 1;
      entry.delta = (points[entry.rank - 1] || 0) + (entry.exact ? this.config.exactBonus : 0);
      entry.correct = entry.delta > 0;
      if (entry.delta > 0) {
        this.ctx.scoring.apply({ teamId: entry.teamId, delta: entry.delta, reason: entry.exact ? 'salto:em_cheio' : 'salto:aterrou' });
      }
    });

    this.setPhase(Phase.REVEAL, {
      questionId: q.id,
      answer: q.answer,
      unit: q.unit,
      min: q.min,
      max: q.max,
      step: q.step,
      kind: 'numeric',
      revealMs: this.config.revealMs,
      // hora real do início: uma TV que religa a meio retoma a animação no ponto certo
      revealAt: this.ctx.wallNow(),
      last: this.questionNumber >= this.questions.length,
      perTeam,
    });
  }
}

module.exports = SaltoRound;
