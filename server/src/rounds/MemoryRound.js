const { Round, Phase } = require('../core/Round');

// Memória: media na TV primeiro (MEDIA), pergunta depois (QUESTION).
// O relógio da pergunta só arranca quando a TV reporta mediaEnded
// (com failsafe maxMediaWaitSec e admin:next para forçar).
class MemoryRound extends Round {
  constructor(ctx, config) {
    super(ctx, config);
    this.questions = [];
    this.qIndex = -1;
    this.currentQuestion = null;
    this.totalQuestions = config.questionCount;
  }

  onStart() {
    this.questions = this.ctx.draw.draw({ type: 'memory', count: this.config.questionCount });
    this.totalQuestions = this.questions.length;
    super.onStart();
  }

  onAdminNext() {
    if (this.guard(Phase.INTRO)) return this.countdownThen(() => this.nextQuestion());
    if (this.guard(Phase.MEDIA)) return this.openQuestion(); // forçar fim do vídeo
    if (this.guard(Phase.REVEAL)) return this.advance();
  }

  onAdminSkip() {
    if (this.guard(Phase.QUESTION)) this.reveal();
    else if (this.guard(Phase.MEDIA)) this.openQuestion();
  }

  forceReveal() {
    this.reveal();
  }

  onDisplayEvent(name) {
    if (name === 'mediaEnded' && this.guard(Phase.MEDIA)) this.openQuestion();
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
    // imagens não disparam mediaEnded na TV — mostram-se um tempo fixo e seguem
    const isImage = this.currentQuestion.media.type === 'image';
    const waitMs = isImage
      ? (this.config.imageSec || 6) * 1000
      : this.config.maxMediaWaitSec * 1000;
    this.setPhase(
      Phase.MEDIA,
      { media: this.currentQuestion.media, questionId: this.currentQuestion.id },
      {
        inMs: waitMs,
        key: 'round:media',
        onExpire: () => this.openQuestion(),
      }
    );
  }

  openQuestion() {
    const q = this.currentQuestion;
    this.openAnswers();
    // pergunta sem o media original (já passou — agora é de memória);
    // perguntas "O Que Mudou" trazem uma SEGUNDA imagem (mediaAfter) para comparar de cor.
    this.setPhase(
      Phase.QUESTION,
      { question: { id: q.id, category: q.category, text: q.text, options: q.options, media: q.mediaAfter || null } },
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
    for (const team of this.ctx.state.activeTeams()) {
      const answer = this.answers.get(team.teamId);
      const isCorrect = !!answer && Number(answer.value) === q.correct;
      const delta = isCorrect ? this.config.pointsPerCorrect : 0;
      if (delta > 0) {
        this.ctx.scoring.apply({ teamId: team.teamId, delta, reason: 'memory:certa' });
      }
      perTeam.push({
        teamId: team.teamId,
        answered: !!answer,
        value: answer ? answer.value : null,
        correct: isCorrect,
        delta,
      });
    }
    this.setPhase(Phase.REVEAL, { questionId: q.id, correct: q.correct, perTeam });
  }
}

module.exports = MemoryRound;
