const { Round, Phase } = require('../core/Round');

// O Chão Cai: verdadeiro/falso por ONDAS. Em cada onda todos começam de pé;
// quem erra (ou não responde) cai e fica de fora até à onda seguinte. A onda
// acaba quando resta uma equipa, quando caem todas, ou ao fim de
// maxQuestionsPerWave perguntas. Auto-conduzida, como a antiga Sequência V/F.
// Pontos: cada pergunta sobrevivida + bónus para quem fica sozinho de pé (ou,
// se a onda chegar ao limite com várias equipas, um bónus menor para cada uma).
class ChaoCaiRound extends Round {
  constructor(ctx, config) {
    super(ctx, config);
    this.questions = [];
    this.qIndex = -1;
    this.currentQuestion = null;
    this.wave = 0;
    this.questionInWave = 0;
    this.alive = new Set(); // equipas de pé na onda atual
    this.waveStartCount = 0;
    this.waveOver = true; // a 1.ª pergunta abre a 1.ª onda
    this.totalQuestions = config.waves;
  }

  onStart() {
    this.questions = this.ctx.draw.draw({
      type: 'boolean',
      count: this.config.waves * this.config.maxQuestionsPerWave,
    });
    super.onStart();
  }

  onAdminNext() {
    if (this.guard(Phase.INTRO)) return this.countdownThen(() => this.nextQuestion());
    // auto-conduzida; admin:next só serve de emergência
    if (this.guard(Phase.QUESTION)) return this.reveal();
    if (this.guard(Phase.REVEAL)) return this.advance();
  }

  onAdminSkip() {
    if (this.guard(Phase.QUESTION)) this.reveal();
  }

  forceReveal() {
    this.reveal();
  }

  advance() {
    const outOfQuestions = this.qIndex + 1 >= this.questions.length;
    if ((this.waveOver && this.wave >= this.config.waves) || outOfQuestions) return this.finish();
    return this.nextQuestion();
  }

  // Sorteiam-se perguntas para o pior caso; as que sobram ficam para outro dia.
  finish(extras) {
    if (!this.finished) this.ctx.draw.release(this.questions.slice(this.qIndex + 1));
    super.finish(extras);
  }

  startWave() {
    this.wave += 1;
    this.questionNumber = this.wave; // o cabeçalho conta ondas, não perguntas
    this.questionInWave = 0;
    this.alive = new Set(this.ctx.state.activeTeams().map((t) => t.teamId));
    this.waveStartCount = this.alive.size;
    this.waveOver = false;
  }

  nextQuestion() {
    if (this.waveOver) this.startWave();
    this.qIndex += 1;
    this.currentQuestion = this.questions[this.qIndex];
    if (!this.currentQuestion) return this.finish();
    this.questionInWave += 1;
    this.openAnswers([...this.alive]);
    this.setPhase(
      Phase.QUESTION,
      {
        question: {
          id: this.currentQuestion.id,
          text: this.currentQuestion.text,
          category: this.currentQuestion.category,
        },
        kind: 'boolean',
        ...this.waveInfo(),
      },
      { inMs: this.config.timeLimit * 1000, key: 'round:question', onExpire: () => this.reveal() }
    );
  }

  waveInfo() {
    return {
      wave: this.wave,
      waves: this.config.waves,
      questionInWave: this.questionInWave,
      maxQuestionsPerWave: this.config.maxQuestionsPerWave,
      alive: [...this.alive],
    };
  }

  onAnswer(teamId, value) {
    if (typeof value !== 'boolean') return { accepted: false, reason: 'valor_invalido' };
    const result = this.acceptAnswer(teamId, value);
    if (result.accepted && this.allAnswered()) {
      this.ctx.timers.set('round:question', 600, () => this.reveal());
    }
    return result;
  }

  reveal() {
    if (this.phase !== Phase.QUESTION) return;
    const q = this.currentQuestion;
    const standingBefore = new Set(this.alive);
    const perTeam = [];

    for (const team of this.ctx.state.activeTeams()) {
      const inWave = standingBefore.has(team.teamId);
      const answer = inWave ? this.answers.get(team.teamId) : null;
      const correct = !!answer && answer.value === q.correct;
      let delta = 0;
      if (inWave && correct) {
        delta = this.config.surviveQuestionPoints;
        this.ctx.scoring.apply({ teamId: team.teamId, delta, reason: 'chaoCai:aguentou' });
      } else if (inWave) {
        this.alive.delete(team.teamId);
      }
      perTeam.push({
        teamId: team.teamId,
        inWave,
        answered: !!answer,
        value: answer ? answer.value : null,
        correct,
        fell: inWave && !correct,
        delta,
      });
    }

    // fim da onda: um sozinho de pé, todos no chão, ou limite de perguntas
    const lastStanding = this.alive.size === 1 && this.waveStartCount > 1;
    const capped = this.questionInWave >= this.config.maxQuestionsPerWave;
    let waveWinnerIds = [];
    if (this.alive.size === 0 || lastStanding || capped) {
      this.waveOver = true;
      waveWinnerIds = [...this.alive];
      const bonus = lastStanding ? this.config.waveWinPoints : this.config.waveSharePoints;
      for (const teamId of waveWinnerIds) {
        this.ctx.scoring.apply({ teamId, delta: bonus, reason: 'chaoCai:onda' });
        const mine = perTeam.find((p) => p.teamId === teamId);
        if (mine) {
          mine.delta += bonus;
          mine.waveBonus = bonus;
        }
      }
    }

    this.setPhase(
      Phase.REVEAL,
      {
        questionId: q.id,
        correct: q.correct,
        kind: 'boolean',
        perTeam,
        ...this.waveInfo(),
        waveOver: this.waveOver,
        waveWinnerIds,
        lastWave: this.waveOver && this.wave >= this.config.waves,
      },
      {
        inMs: this.waveOver ? this.config.waveEndMs : this.config.interQuestionMs,
        key: 'round:next',
        onExpire: () => this.advance(),
      }
    );
  }

  onTeamRemoved(teamId) {
    super.onTeamRemoved(teamId);
    this.alive.delete(teamId);
  }

  getPrivateFor(teamId) {
    return { ...super.getPrivateFor(teamId), standing: this.alive.has(teamId) };
  }
}

module.exports = ChaoCaiRound;
