const { Round, Phase } = require('../core/Round');
const { imageLedCategories } = require('../questions');

// O Que É Isto?: uma imagem começa em grande plano extremo e a câmara recua
// devagar. Quem carregar no vermelho pára a imagem e responde SOZINHO; quanto
// mais cedo, mais vale. Errar (ou não responder a tempo) custa pontos, bloqueia
// a equipa nessa imagem e o recuo continua de onde parou.
//
// O recuo é um número, `progress` (0 = colado ao nariz, 1 = imagem inteira):
//   progress = zoom.progressStart + tempoNestaFase / zoom.totalMs   (a correr)
//   progress = zoom.progressStart                                  (parado)
// A TV calcula-o pelo relógio do servidor; aqui calcula-se por ctx.now().
class OQueEIstoRound extends Round {
  constructor(ctx, config) {
    super(ctx, config);
    this.questions = [];
    this.qIndex = -1;
    this.currentQuestion = null;
    this.focus = { x: 0.5, y: 0.5 };
    this.progress = 0; // no início do troço atual (ou onde a imagem parou)
    this.segmentStartedAt = 0;
    this.running = false;
    this.activeTeamId = null;
    this.lockedOut = new Set(); // já erraram nesta imagem
    this.events = new Map(); // teamId -> { outcome, delta } nesta imagem
    this.gone = new Set(); // removidas a meio (o Game avisa ANTES de as tirar do estado)
    this.totalQuestions = config.questionCount;
  }

  get totalMs() {
    return this.config.revealSec * 1000;
  }

  onStart() {
    this.questions = this.ctx.draw.draw({
      type: 'choice',
      categories: imageLedCategories(this.config.imageLedRatio),
      mediaType: 'image',
      count: this.config.questionCount,
    });
    this.totalQuestions = this.questions.length;
    super.onStart();
  }

  onAdminNext() {
    if (this.guard(Phase.INTRO)) return this.countdownThen(() => this.nextQuestion());
    if (this.guard(Phase.REVEAL)) return this.nextQuestion();
  }

  onAdminSkip() {
    if (this.guard(Phase.QUESTION)) this.reveal(null);
  }

  forceReveal() {
    this.reveal(null);
  }

  nextQuestion() {
    this.qIndex += 1;
    this.currentQuestion = this.questions[this.qIndex];
    if (!this.currentQuestion) return this.finish();
    this.questionNumber += 1;
    // ponto da imagem onde o grande plano está centrado: longe das margens
    this.focus = { x: 0.25 + this.ctx.random() * 0.5, y: 0.25 + this.ctx.random() * 0.5 };
    this.progress = 0;
    this.activeTeamId = null;
    this.lockedOut = new Set();
    this.events = new Map();
    this.openAnswers();
    this.runPullBack();
  }

  valueAt(progress) {
    const { maxPoints, minPoints } = this.config;
    return Math.round(maxPoints - (maxPoints - minPoints) * progress);
  }

  currentProgress() {
    if (!this.running) return this.progress;
    return Math.min(1, this.progress + (this.ctx.now() - this.segmentStartedAt) / this.totalMs);
  }

  // Sem `options` enquanto a imagem recua: as respostas denunciavam-na.
  questionData() {
    const q = this.currentQuestion;
    const active = this.activeTeamId ? this.ctx.state.getTeam(this.activeTeamId) : null;
    return {
      question: { id: q.id, category: q.category, text: q.text, media: q.media || null },
      kind: 'zoomBuzz',
      zoom: {
        progressStart: this.progress,
        totalMs: this.totalMs,
        startZoom: this.config.startZoom,
        focus: this.focus,
        running: this.running,
      },
      value: this.valueAt(this.progress),
      maxPoints: this.config.maxPoints,
      minPoints: this.config.minPoints,
      wrongPenalty: this.config.wrongPenalty,
      lockedOut: [...this.lockedOut],
      activeTeamId: this.activeTeamId,
      ...(active ? { activeTeamName: active.name, options: q.options } : {}),
    };
  }

  // (Re)começa o recuo a partir de this.progress; o prazo da fase é o que falta.
  runPullBack() {
    const remainingMs = Math.round((1 - this.progress) * this.totalMs);
    if (remainingMs <= 0) return this.reveal(null);
    this.activeTeamId = null;
    this.running = true;
    this.segmentStartedAt = this.ctx.now();
    this.setPhase(Phase.QUESTION, this.questionData(), {
      inMs: remainingMs,
      key: 'round:zoom',
      onExpire: () => this.reveal(null),
    });
  }

  teamsInPlay() {
    return this.ctx.state.activeTeams().filter((team) => !this.gone.has(team.teamId));
  }

  // "Todos" = os ligados (ou todos, se por momentos não houver ninguém ligado).
  everyoneLockedOut() {
    const teams = this.teamsInPlay();
    const connected = teams.filter((team) => team.connected);
    return (connected.length > 0 ? connected : teams).every((team) => this.lockedOut.has(team.teamId));
  }

  resumeOrReveal() {
    if (this.everyoneLockedOut()) return this.reveal(null);
    return this.runPullBack();
  }

  onBuzz(teamId) {
    if (this.phase !== Phase.QUESTION) return { accepted: false, reason: 'fora_de_tempo' };
    if (!this.ctx.state.getTeam(teamId)) return { accepted: false, reason: 'equipa_desconhecida' };
    if (this.lockedOut.has(teamId)) return { accepted: false, reason: 'bloqueado' };
    if (!this.running || this.activeTeamId) return { accepted: false, reason: 'imagem_parada' }; // sem fila

    this.progress = this.currentProgress();
    this.running = false;
    this.activeTeamId = teamId;
    this.setPhase(Phase.QUESTION, this.questionData(), {
      inMs: this.config.answerTimeoutSec * 1000,
      key: 'round:answer',
      onExpire: () => this.failActive('timeout'),
    });
    return { accepted: true };
  }

  onAnswer(teamId, value) {
    if (this.phase !== Phase.QUESTION) return { accepted: false, reason: 'fora_de_tempo' };
    if (!this.activeTeamId || teamId !== this.activeTeamId) return { accepted: false, reason: 'nao_e_a_tua_vez' };
    const index = Number(value);
    if (!Number.isInteger(index) || index < 0 || index >= this.currentQuestion.options.length) {
      return { accepted: false, reason: 'valor_invalido' };
    }

    if (index === this.currentQuestion.correct) {
      const delta = this.valueAt(this.progress);
      this.ctx.scoring.apply({ teamId, delta, reason: 'oQueEIsto:certa' });
      this.events.set(teamId, { outcome: 'correct', delta });
      this.reveal(teamId);
    } else {
      this.failActive('wrong');
    }
    return { accepted: true };
  }

  failActive(cause) {
    const teamId = this.activeTeamId;
    if (!teamId || this.phase !== Phase.QUESTION) return;
    // o delta que conta é o que foi mesmo aplicado (nunca se fica abaixo de 0)
    const before = this.ctx.state.getTeam(teamId)?.score ?? 0;
    this.ctx.scoring.apply({ teamId, delta: -this.config.wrongPenalty, reason: `oQueEIsto:${cause}`, clampMin: 0 });
    const after = this.ctx.state.getTeam(teamId)?.score ?? 0;
    this.events.set(teamId, { outcome: cause, delta: after - before });
    this.lockedOut.add(teamId);
    this.activeTeamId = null;
    this.resumeOrReveal();
  }

  reveal(winnerTeamId) {
    if (this.phase !== Phase.QUESTION) return;
    const q = this.currentQuestion;
    const progress = this.currentProgress();
    this.progress = progress;
    this.running = false;
    this.activeTeamId = null;
    const winner = winnerTeamId ? this.ctx.state.getTeam(winnerTeamId) : null;

    const perTeam = this.teamsInPlay().map((team) => {
      const event = this.events.get(team.teamId);
      return {
        teamId: team.teamId,
        answered: !!event, // carregou no vermelho nesta imagem
        correct: event?.outcome === 'correct',
        delta: event?.delta || 0,
      };
    });

    this.setPhase(Phase.REVEAL, {
      questionId: q.id,
      question: this.publicQuestion(q),
      kind: 'zoomBuzz',
      correct: q.correct,
      correctText: q.options[q.correct],
      winnerTeamId: winner ? winner.teamId : null,
      winnerName: winner ? winner.name : null,
      value: winner ? this.events.get(winner.teamId).delta : this.valueAt(progress),
      progress,
      zoom: { startZoom: this.config.startZoom, focus: this.focus },
      perTeam,
    });
  }

  onTeamRemoved(teamId) {
    super.onTeamRemoved(teamId);
    this.gone.add(teamId);
    this.lockedOut.delete(teamId);
    this.events.delete(teamId);
    if (this.phase !== Phase.QUESTION) return;
    if (this.activeTeamId === teamId) {
      // quem estava a responder saiu: a imagem volta a recuar de onde parou
      this.activeTeamId = null;
      this.resumeOrReveal();
    } else if (this.running && this.teamsInPlay().length > 0 && this.everyoneLockedOut()) {
      this.reveal(null);
    }
  }

  getPrivateFor(teamId) {
    return {
      ...super.getPrivateFor(teamId),
      isActive: this.activeTeamId === teamId,
      lockedOut: this.lockedOut.has(teamId),
    };
  }
}

module.exports = OQueEIstoRound;
