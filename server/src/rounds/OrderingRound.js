const { Round, Phase } = require('../core/Round');

// Ordena Lá Isso: escolhe categoria → N perguntas de ordenação.
// Resposta = array com a ordem tocada (índices das opções).
// Pontos: parcial por posição certa; ordem perfeita ganha bónus de tempo.
class OrderingRound extends Round {
  constructor(ctx, config) {
    super(ctx, config);
    this.questions = [];
    this.qIndex = -1;
    this.currentQuestion = null;
    this.questionStartAt = 0;
    this.totalQuestions = config.questionCount;
  }

  onAdminNext() {
    if (this.guard(Phase.INTRO)) return this.countdownThen(() => this.startPick());
    if (this.guard(Phase.REVEAL)) return this.advance();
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
      questionType: 'ordering',
      onChosen: (category) => {
        this.questions = this.ctx.draw.draw({
          type: 'ordering',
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
    this.openAnswers();
    this.questionStartAt = this.ctx.now();
    this.setPhase(
      Phase.QUESTION,
      { question: this.publicQuestion(this.currentQuestion), kind: 'ordering' },
      { inMs: this.config.timeLimit * 1000, key: 'round:question', onExpire: () => this.reveal() }
    );
  }

  onAnswer(teamId, value) {
    if (!Array.isArray(value) || value.length !== 4) {
      return { accepted: false, reason: 'valor_invalido' };
    }
    // tem de ser uma permutação de 0-3
    if ([...value].sort((a, b) => a - b).some((v, i) => v !== i)) {
      return { accepted: false, reason: 'valor_invalido' };
    }
    const result = this.acceptAnswer(teamId, value);
    if (result.accepted && this.allAnswered()) {
      this.ctx.timers.set('round:question', 700, () => this.reveal());
    }
    return result;
  }

  reveal() {
    if (this.phase !== Phase.QUESTION) return;
    const q = this.currentQuestion;
    const limitMs = this.config.timeLimit * 1000;
    const pointsPerPosition = this.config.basePoints / 4;
    const perTeam = [];

    for (const team of this.ctx.state.activeTeams()) {
      const answer = this.answers.get(team.teamId);
      let delta = 0;
      let correctPositions = 0;
      if (answer) {
        correctPositions = answer.value.filter((v, i) => v === q.correct[i]).length;
        delta = Math.round(correctPositions * pointsPerPosition);
        if (correctPositions === 4) {
          const elapsed = Math.min(limitMs, Math.max(0, answer.at - this.questionStartAt));
          delta += Math.round(this.config.maxTimeBonus * ((limitMs - elapsed) / limitMs));
        }
        if (delta > 0) {
          this.ctx.scoring.apply({ teamId: team.teamId, delta, reason: 'ordering:posicoes' });
        }
      }
      perTeam.push({
        teamId: team.teamId,
        answered: !!answer,
        value: answer ? answer.value : null,
        correct: correctPositions === 4,
        correctPositions,
        delta,
      });
    }

    this.setPhase(Phase.REVEAL, {
      questionId: q.id,
      correctOrder: q.correct,
      // hora real do início: uma TV que religa a meio retoma a animação no ponto certo
      revealAt: this.ctx.wallNow(),
      perTeam,
    });
  }
}

module.exports = OrderingRound;
