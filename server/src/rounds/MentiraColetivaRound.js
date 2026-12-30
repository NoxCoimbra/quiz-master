const { Round, Phase } = require('../core/Round');
const { S2C } = require('../core/protocol');
const { shuffle } = require('../utils/shuffle');
const { cleanText, keyOf, isTruth } = require('./mentira/lies');

// A Mentira Coletiva: cada equipa escreve uma resposta falsa; depois vota-se entre
// todas elas e a verdadeira. QUESTION (escrever) → VOTE → REVEAL encenado → pontos.
//
// Os autores nunca vão no phaseData antes do REVEAL. Cada telemóvel sabe qual é a
// sua opção por um evento privado, para não poder votar nela.
class MentiraColetivaRound extends Round {
  constructor(ctx, config) {
    super(ctx, config);
    this.questions = [];
    this.qIndex = -1;
    this.currentQuestion = null;
    this.options = []; // { id, text, truth, authorIds }
    this.votes = new Map(); // teamId -> id da opção
    this.pending = null; // resultado por pagar, enquanto a TV o encena
    this.totalQuestions = config.questionCount;
  }

  onStart() {
    this.questions = this.ctx.draw.draw({ type: 'open', count: this.config.questionCount });
    this.totalQuestions = this.questions.length;
    super.onStart();
  }

  onAdminNext() {
    if (this.guard(Phase.INTRO)) return this.countdownThen(() => this.nextQuestion());
    if (!this.guard(Phase.REVEAL)) return undefined;
    return this.pending ? this.payout() : this.advance();
  }

  onAdminSkip() {
    if (this.guard(Phase.QUESTION)) this.openVote();
    else if (this.guard(Phase.VOTE)) this.reveal();
  }

  forceReveal() {
    this.openVote();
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
    this.options = [];
    this.votes = new Map();
    this.openAnswers();
    return this.setPhase(
      Phase.QUESTION,
      { question: this.publicQuestion(this.currentQuestion), maxLength: this.config.maxLength },
      { inMs: this.config.writeSec * 1000, key: 'round:question', onExpire: () => this.openVote() }
    );
  }

  onPick(teamId, pick) {
    if (pick.kind === 'lie') return this.handleLie(teamId, pick.value);
    if (pick.kind === 'vote') return this.handleVote(teamId, pick.value);
    return super.onPick(teamId, pick);
  }

  // ── escrever ───────────────────────────────────────────────────────
  handleLie(teamId, value) {
    if (this.phase !== Phase.QUESTION) return { accepted: false, reason: 'fora_de_tempo' };
    // o corte evita tratar textos gigantes vindos da rede
    const text = typeof value === 'string' ? cleanText(value.slice(0, 500), this.config.maxLength) : '';
    if (!keyOf(text)) return { accepted: false, reason: 'resposta_vazia' };
    if (isTruth(text, this.currentQuestion)) return { accepted: false, reason: 'e_a_verdade' };
    const result = this.acceptAnswer(teamId, text);
    if (result.accepted && this.allAnswered()) {
      this.ctx.timers.set('round:question', 700, () => this.openVote());
    }
    return result;
  }

  // Mentiras iguais juntam-se numa só opção, com vários autores. Com poucas mentiras
  // entram iscos da casa, para a verdade nunca ficar sozinha.
  buildOptions() {
    const q = this.currentQuestion;
    const byKey = new Map();
    for (const [teamId, { value }] of this.answers) {
      const key = keyOf(value);
      if (byKey.has(key)) byKey.get(key).authorIds.push(teamId);
      else byKey.set(key, { text: value, truth: false, authorIds: [teamId] });
    }
    for (const decoy of shuffle(q.decoys)) {
      if (byKey.size + 1 >= this.config.minOptions) break;
      if (!byKey.has(keyOf(decoy))) byKey.set(keyOf(decoy), { text: cleanText(decoy), truth: false, authorIds: [] });
    }
    const all = [...byKey.values(), { text: cleanText(q.correct), truth: true, authorIds: [] }];
    return shuffle(all).map((option, id) => ({ id, ...option }));
  }

  // ── votar ──────────────────────────────────────────────────────────
  openVote() {
    if (this.phase !== Phase.QUESTION) return;
    this.options = this.buildOptions();
    this.setPhase(
      Phase.VOTE,
      { question: this.publicQuestion(this.currentQuestion), options: this.options.map(({ id, text }) => ({ id, text })) },
      { inMs: this.config.voteSec * 1000, key: 'round:vote', onExpire: () => this.reveal() }
    );
    for (const { id, authorIds } of this.options) {
      for (const teamId of authorIds) {
        this.ctx.emitToTeam(teamId, S2C.MENTIRA_OWN, { questionId: this.currentQuestion.id, optionId: id });
      }
    }
  }

  handleVote(teamId, value) {
    if (this.phase !== Phase.VOTE) return { accepted: false, reason: 'fora_de_tempo' };
    if (this.votes.has(teamId)) return { accepted: false, reason: 'ja_votou' };
    const option = this.options.find((o) => o.id === value);
    if (!option) return { accepted: false, reason: 'voto_invalido' };
    if (option.authorIds.includes(teamId)) return { accepted: false, reason: 'voto_proprio' };
    this.votes.set(teamId, option.id);
    const missing = this.waitingFor(this.votes).length;
    this.ctx.emit(S2C.ANSWERED, { teamId, answeredCount: this.votes.size, eligibleCount: this.votes.size + missing });
    if (missing === 0) this.ctx.timers.set('round:vote', 600, () => this.reveal());
    return { accepted: true };
  }

  actedTeamIds() {
    return this.phase === Phase.VOTE ? [...this.votes.keys()] : super.actedTeamIds();
  }

  // ── revelar ────────────────────────────────────────────────────────
  // A TV mostra as mentiras que enganaram alguém, da menos à mais votada, e no fim a
  // verdade. Os pontos só entram depois disso: antes, denunciavam o resultado.
  reveal() {
    if (this.phase !== Phase.VOTE) return;
    const votersOf = (id) => [...this.votes].filter(([, voted]) => voted === id).map(([teamId]) => teamId);
    const options = this.options.map((option) => ({ ...option, voterIds: votersOf(option.id) }));
    const truth = options.find((option) => option.truth);
    const fooling = options.filter((o) => !o.truth && o.voterIds.length).sort((a, b) => a.voterIds.length - b.voterIds.length);
    const steps = [...fooling, truth].map((option) => option.id);
    const { revealLeadMs, revealStepMs, revealMaxMs, revealTailMs } = this.config;
    const stepMs = Math.min(revealStepMs, Math.floor(revealMaxMs / steps.length));

    const perTeam = this.ctx.state.activeTeams().map(({ teamId }) => {
      const correct = this.votes.get(teamId) === truth.id;
      const fooled = fooling.find((o) => o.authorIds.includes(teamId))?.voterIds.length || 0;
      return {
        teamId,
        answered: this.votes.has(teamId),
        correct,
        fooled,
        delta: (correct ? this.config.pointsPerCorrect : 0) + fooled * this.config.pointsPerFooled,
      };
    });
    this.pending = perTeam;
    this.setPhase(Phase.REVEAL, {
      question: this.publicQuestion(this.currentQuestion),
      options,
      steps,
      leadMs: revealLeadMs,
      stepMs,
      perTeam,
      paid: false,
      revealAt: this.ctx.wallNow(),
    });
    this.ctx.timers.set('round:payout', revealLeadMs + steps.length * stepMs + revealTailMs, () => this.payout());
  }

  payout() {
    this.applyPoints();
    this.ctx.timers.clear('round:payout');
    this.phaseData = { ...this.phaseData, paid: true };
    this.emitPhase({ restart: false });
  }

  applyPoints() {
    for (const { teamId, correct, fooled } of this.pending || []) {
      if (!this.ctx.state.getTeam(teamId)) continue; // saiu a meio
      if (correct) this.ctx.scoring.apply({ teamId, delta: this.config.pointsPerCorrect, reason: 'mentiraColetiva:certa' });
      if (fooled) this.ctx.scoring.apply({ teamId, delta: fooled * this.config.pointsPerFooled, reason: 'mentiraColetiva:enganou' });
    }
    this.pending = null;
  }

  // ronda fechada a meio da encenação: os pontos já estavam ganhos
  onEnd() {
    this.applyPoints();
    super.onEnd();
  }

  onTeamRemoved(teamId) {
    super.onTeamRemoved(teamId);
    this.votes.delete(teamId);
  }

  getPrivateFor(teamId) {
    const own = this.options.find((option) => option.authorIds.includes(teamId));
    const mine = super.getPrivateFor(teamId);
    return {
      ...mine,
      answered: this.phase === Phase.VOTE ? this.votes.has(teamId) : mine.answered,
      ownOptionId: own ? own.id : null,
    };
  }
}

module.exports = MentiraColetivaRound;
