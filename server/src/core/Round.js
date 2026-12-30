const { S2C } = require('./protocol');
const { pickChooser, offerCategories } = require('../services/categoryChooser');

const Phase = Object.freeze({
  INTRO: 'intro', // TV mostra as regras; espera admin:next
  COUNTDOWN: 'countdown', // 3…2…1 na TV antes da ronda arrancar a sério
  CATEGORY_PICK: 'categoryPick', // equipa sorteada escolhe 1 de 4 categorias
  STAKE_PICK: 'stakePick', // Apostas: apostas secretas
  DECISION: 'decision', // O Cofre: sair ou ficar, em segredo; depois a revelação (phaseData.done)
  MEDIA: 'media', // Memória: vídeo/imagem a passar na TV
  QUESTION: 'question', // respostas abertas
  STEAL_PICK: 'stealPick', // Ladrão: vencedor escolhe a vítima
  PASS_PICK: 'passPick', // Bomba: portador escolhe a quem passa
  WHEEL: 'wheel', // Roleta: TV a animar o giro
  CHALLENGE: 'challenge', // Roleta: passo de um desafio (phaseData.step)
  DART: 'dart', // Lança o Dardo: alvo a saltar, atirador carrega no vermelho
  VOTE: 'vote', // Batoteiro: em quem fez batota; Mentira Coletiva: na resposta verdadeira
  DUEL_PICK: 'duelPick', // Território: o desafiador escolhe o vizinho (e depois apostas)
  DUEL: 'duel', // Território: duelo de relógios em curso
  REVEAL: 'reveal', // resposta certa + deltas por equipa
  SCOREBOARD: 'scoreboard', // classificação de fim de ronda
  ENDED: 'ended',
});

// Identifica cada entrada numa fase. Único no processo: um input atrasado de uma
// ronda anterior também não acerta por acaso numa fase desta.
let lastPhaseId = 0;

// Carimbos de hora real no phaseData, a partir dos quais a TV anima. Um carimbo
// guardado noutro sítio obriga a ronda a estender shiftClock().
const STAMPS = ['revealAt', 'explodedAt'];

// Contrato base das rondas. O Game chama o ciclo de vida; as rondas nunca veem
// socket ids nem timers soltos — tudo passa pelo ctx:
//   ctx = { config (global), state, timers, scoring, draw, emit, emitToTeam, endRound, endGame, random,
//           now (relógio de jogo), wallNow (carimbos de animação), serverNow (hora real) }
class Round {
  constructor(ctx, config) {
    this.ctx = ctx;
    this.config = config;
    this.phase = Phase.INTRO;
    this.phaseId = ++lastPhaseId;
    this.lastQuestion = null; // última pergunta pública (o REVEAL não a transporta)
    this.turnPool = []; // ver drawInTurn
    this.phaseData = {};
    this.startedAt = null; // hora real a que a fase começou, descontadas as pausas
    this.answers = new Map(); // teamId -> { value, at } — O mecanismo de dedup
    this.eligible = null; // Set<teamId> | null (null = todas as equipas)
    this.questionNumber = 0;
    this.totalQuestions = 0;
    this.finished = false;
    this._deadlineKey = null;
  }

  get type() {
    return this.config.type;
  }

  // ── ciclo de vida (chamado pelo Game) ──────────────────────────────
  onStart() {
    this.setPhase(Phase.INTRO, this.introData());
  }

  introData() {
    return {
      name: this.config.name,
      tagline: this.config.tagline,
      rules: this.config.rules || [],
    };
  }

  onAdminNext() {} // tabela de avanço por fase, definida em cada ronda
  onAdminSkip() {} // saltar a pergunta atual (opcional por ronda)

  onAdminReveal() {
    if (this.phase === Phase.QUESTION) this.forceReveal();
  }

  forceReveal() {} // rondas com fase QUESTION implementam

  onEnd() {
    this.phase = Phase.ENDED;
  }

  // ── inputs (Game já resolveu teamId) ───────────────────────────────
  onAnswer(_teamId, _value) {
    return { accepted: false, reason: 'sem_pergunta' };
  }

  onBuzz(_teamId) {
    return { accepted: false, reason: 'nao_aplicavel' };
  }

  onPick(teamId, pick) {
    if (pick && pick.kind === 'category') return this.handleCategoryPick(teamId, pick.value);
    return { accepted: false, reason: 'nao_aplicavel' };
  }

  onDisplayEvent(_name, _payload) {}

  onTeamRemoved(teamId) {
    this.answers.delete(teamId);
    if (this.eligible) this.eligible.delete(teamId);
  }

  // ── helpers ────────────────────────────────────────────────────────
  // deadline: { inMs, key?, onExpire } — regista timer e expõe o timestamp no snapshot
  setPhase(phase, phaseData = {}, deadline = null) {
    this.phase = phase;
    this.phaseData = phaseData;
    if (this._deadlineKey) {
      this.ctx.timers.clear(this._deadlineKey);
      this._deadlineKey = null;
      this._deadlineDurationMs = null;
    }
    if (deadline) {
      const key = deadline.key || 'round:phase';
      this.ctx.timers.set(key, deadline.inMs, deadline.onExpire);
      this._deadlineKey = key;
      this._deadlineDurationMs = deadline.inMs;
    }
    this.emitPhase();
  }

  // ÚNICA forma de anunciar uma fase: garante phaseId novo em cada uma.
  // restart: false = a mesma fase com dados novos (a animação não recomeça).
  emitPhase({ restart = true } = {}) {
    this.phaseId = ++lastPhaseId;
    if (restart) this.startedAt = this.ctx.wallNow();
    if (this.phaseData.question) this.lastQuestion = this.phaseData.question;
    this.ctx.emit(S2C.PHASE, this.phasePayload());
  }

  phasePayload() {
    return {
      roundType: this.type,
      phase: this.phase,
      phaseId: this.phaseId,
      phaseData: this.phaseData,
      deadline: this._deadlineKey ? this.ctx.timers.deadline(this._deadlineKey) : null,
      durationMs: this._deadlineKey ? this._deadlineDurationMs : null,
      startedAt: this.startedAt,
      serverTime: this.ctx.serverNow(),
      questionNumber: this.questionNumber,
      totalQuestions: this.totalQuestions,
    };
  }

  // Fim de uma pausa de `ms`: as animações da TV continuam de onde pararam. Os
  // tempos de jogo (ctx.now) já descontam a pausa e não se mexem aqui.
  shiftClock(ms) {
    this.startedAt += ms;
    this.phaseData = { ...this.phaseData };
    for (const key of STAMPS) if (this.phaseData[key]) this.phaseData[key] += ms;
  }

  guard(...phases) {
    return phases.includes(this.phase);
  }

  openAnswers(eligibleTeamIds = null) {
    this.answers = new Map();
    this.eligible = eligibleTeamIds ? new Set(eligibleTeamIds) : null;
  }

  acceptAnswer(teamId, value) {
    if (this.phase !== Phase.QUESTION) return { accepted: false, reason: 'fora_de_tempo' };
    if (this.eligible && !this.eligible.has(teamId)) return { accepted: false, reason: 'nao_elegivel' };
    if (this.answers.has(teamId)) return { accepted: false, reason: 'ja_respondeu' };
    this.answers.set(teamId, { value, at: this.ctx.now() });
    this.ctx.emit(S2C.ANSWERED, {
      teamId,
      answeredCount: this.answers.size,
      eligibleCount: this.eligibleCount(),
    });
    return { accepted: true };
  }

  // De quem ainda se espera input: as equipas ligadas (e elegíveis) que faltam
  // em `done` (Map/Set de teamIds). Compara IDENTIDADES e não contagens: quem
  // respondeu e caiu não pode "tapar" o lugar de quem ainda está a pensar.
  waitingFor(done, isEligible = () => true) {
    return this.ctx.state
      .activeTeams()
      .filter((t) => t.connected && isEligible(t.teamId) && !done.has(t.teamId));
  }

  _isEligible(teamId) {
    return !this.eligible || this.eligible.has(teamId);
  }

  eligibleCount() {
    return this.answers.size + this.waitingFor(this.answers, (id) => this._isEligible(id)).length;
  }

  allAnswered() {
    return this.answers.size > 0 && this.waitingFor(this.answers, (id) => this._isEligible(id)).length === 0;
  }

  // Sorteio rotativo: todos têm a vez uma vez antes de alguém repetir. Quem está
  // desligado guarda o lugar para quando voltar.
  drawInTurn() {
    const present = this.ctx.state.presentTeams().map((t) => t.teamId);
    let candidates = present.filter((id) => this.turnPool.includes(id));
    if (candidates.length === 0) {
      this.turnPool = this.ctx.state.activeTeams().map((t) => t.teamId);
      candidates = present;
    }
    const chosen = candidates[Math.floor(this.ctx.random() * candidates.length)];
    this.turnPool = this.turnPool.filter((id) => id !== chosen);
    return chosen;
  }

  // Pergunta sem o campo da resposta certa — o que vai para o ar
  publicQuestion(q) {
    return { id: q.id, category: q.category, text: q.text, options: q.options, media: q.media || null };
  }

  // 3…2…1 na TV antes da ação arrancar (usado por todas as rondas ao sair do INTRO)
  countdownThen(fn, seconds = 3) {
    this.setPhase(
      Phase.COUNTDOWN,
      { seconds },
      { inMs: seconds * 1000, key: 'round:countdown', onExpire: fn }
    );
  }

  // ── escolha de categoria (partilhada por fastFinger/ordering/pointThief/buzzQueue/bomb/wheel) ──
  // Sorteia o escolhedor (lotaria ponderada para os últimos) — ou usa chooserTeamId
  // quando a ronda já sabe quem escolhe (ex: roleta "Escolhe o tema") —, oferece
  // 4 categorias com oferta suficiente e chama onChosen(categoria | null se não há).
  startCategoryPick({ minSupply, onChosen, questionType = 'choice', chooserTeamId = null, supplyFilters = {} }) {
    const chooser = chooserTeamId
      ? this.ctx.state.activeTeams().find((t) => t.teamId === chooserTeamId) ||
        pickChooser(this.ctx.state.presentTeams(), this.ctx.random)
      : pickChooser(this.ctx.state.presentTeams(), this.ctx.random);
    let available = this.ctx.draw.categoriesWithSupply(questionType, minSupply, supplyFilters);
    // seletor de temas do admin: filtra as ofertas (se esvaziar, ignora o filtro)
    const enabled = this.ctx.enabledCategories ? this.ctx.enabledCategories() : null;
    if (enabled) {
      const filtered = available.filter((c) => enabled.has(c));
      if (filtered.length > 0) available = filtered;
    }
    const options = offerCategories(available, this.ctx.state.usedCategories, {
      random: this.ctx.random,
      rank: this.ctx.draw.categoryRank(questionType, minSupply, supplyFilters),
    });
    if (!chooser || options.length === 0) {
      onChosen(null);
      return;
    }
    this.ctx.draw.markOffered(questionType, options);
    this._categoryPick = { chooserTeamId: chooser.teamId, options, onChosen };
    this.setPhase(
      Phase.CATEGORY_PICK,
      { chooserTeamId: chooser.teamId, chooserName: chooser.name, options },
      {
        inMs: this.ctx.config.pickTimeoutSec * 1000,
        key: 'round:categoryPick',
        onExpire: () => {
          const auto = options[Math.floor(this.ctx.random() * options.length)];
          this._resolveCategoryPick(auto);
        },
      }
    );
  }

  handleCategoryPick(teamId, value) {
    if (this.phase !== Phase.CATEGORY_PICK || !this._categoryPick) {
      return { accepted: false, reason: 'fora_de_tempo' };
    }
    if (teamId !== this._categoryPick.chooserTeamId) {
      return { accepted: false, reason: 'nao_es_o_escolhido' };
    }
    if (!this._categoryPick.options.includes(value)) {
      return { accepted: false, reason: 'categoria_invalida' };
    }
    this._resolveCategoryPick(value);
    return { accepted: true };
  }

  _resolveCategoryPick(category) {
    const pick = this._categoryPick;
    if (!pick) return;
    this._categoryPick = null;
    this.ctx.state.usedCategories.add(category);
    // micro-fase: TV revela a categoria escolhida e segue automaticamente
    this.setPhase(
      Phase.CATEGORY_PICK,
      { chosen: category, chooserTeamId: pick.chooserTeamId, options: pick.options },
      { inMs: 2500, key: 'round:categoryReveal', onExpire: () => pick.onChosen(category) }
    );
  }

  finish(extras = {}) {
    if (this.finished) return;
    this.finished = true;
    this.ctx.timers.clearPrefix('round:');
    this._deadlineKey = null;
    this.setPhase(Phase.SCOREBOARD, { leaderboard: this.ctx.state.leaderboard(), ...extras });
  }

  // ── leituras (sem efeitos secundários) ─────────────────────────────
  getSnapshot() {
    return this.phasePayload();
  }

  // Quem já agiu na fase atual (rondas com apostas/votos acrescentam os seus)
  actedTeamIds() {
    return this.phase === Phase.QUESTION ? [...this.answers.keys()] : [];
  }

  // O que os clientes acumulam por eventos e perdem ao religar a meio.
  getResyncState() {
    return { answeredTeamIds: this.actedTeamIds(), lastQuestion: this.lastQuestion };
  }

  getPrivateFor(teamId) {
    const answer = this.answers.get(teamId);
    return {
      answered: !!answer,
      answer: answer ? answer.value : null,
      eligible: this.eligible ? this.eligible.has(teamId) : true,
    };
  }

  isFinished() {
    return this.finished;
  }

  getSummary() {
    return { roundType: this.type, name: this.config.name, leaderboard: this.ctx.state.leaderboard() };
  }
}

module.exports = { Round, Phase };
