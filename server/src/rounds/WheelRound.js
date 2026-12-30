const { Round, Phase } = require('../core/Round');
const { S2C } = require('../core/protocol');
const { pickChooser } = require('../services/categoryChooser');
const CHALLENGES = require('./wheel/challenges');

// Roleta da Sorte: uma equipa sorteada gira a roleta e o que sai é um DESAFIO
// (duelo, corrida de toques, desafio físico, pergunta às escuras…), pré-decidido
// pelo servidor. Cada fatia sai no máximo uma vez por ronda.
// Fatias ROXAS = o desafio é de quem girou · AMARELAS = jogam todas as equipas.
//
//   WHEEL (à espera → a girar → regras) → CHALLENGE (0–3 passos) → QUESTION? → REVEAL
//
// Aqui vive o que é comum: girar, passos com prazo, perguntas, pontos e REVEAL.
// O que cada fatia faz está em wheel/challenges.js. A TV anima até ao effectId do servidor.

const STEP_KEY = 'round:wheelStep';
const TAPS_EVERY_MS = 150; // de quanto em quanto tempo a TV recebe a contagem
const MAX_TAPS_PER_SEC = 20; // mais do que isto não são dedos

class WheelRound extends Round {
  constructor(ctx, config) {
    super(ctx, config);
    this.spinNumber = 0;
    this.spinnerTeamId = null;
    this.effect = null;
    this.usedEffectIds = new Set();
    this.spun = false; // a equipa sorteada já carregou para girar?
    this.landed = false; // a roleta já parou e estamos a mostrar as regras?
    this.totalQuestions = config.spins;
    this._resetChallenge();
  }

  _resetChallenge() {
    this.targetTeamId = null; // rival do duelo / quem foi apontado
    this.currentQuestion = null;
    this.step = null; // { name, kind, voters: Set, valid, done, now, at }
    this.inputs = new Map(); // teamId -> valor, no passo atual
    this.effectLog = []; // o que mudou nos pontos, para a TV animar
    this.deltas = {};
    this.answers = new Map();
    this.eligible = null;
  }

  get challenge() {
    return CHALLENGES[this.effect.id];
  }

  onAdminNext() {
    if (this.guard(Phase.INTRO)) return this.countdownThen(() => this.startSpin());
    if (this.guard(Phase.CHALLENGE)) return this.closeStep();
    if (this.guard(Phase.REVEAL)) {
      if (this.spinNumber < this.config.spins) return this.startSpin();
      return this.finish();
    }
  }

  onAdminSkip() {
    // saltar da roleta salta a espera/animação/regras e vai direto ao desafio
    if (this.guard(Phase.WHEEL)) return this.startChallenge();
    if (this.guard(Phase.CHALLENGE)) return this.closeStep();
    if (this.guard(Phase.QUESTION)) return this.reveal();
  }

  forceReveal() {
    this.reveal();
  }

  // ── girar ──────────────────────────────────────────────────────────
  startSpin() {
    this.spinNumber += 1;
    this.questionNumber = this.spinNumber;
    const spinner = pickChooser(this.ctx.state.presentTeams(), this.ctx.random);
    if (!spinner) return this.finish();
    this._resetChallenge();
    this.spinnerTeamId = spinner.teamId;
    this.effect = this.pickEffect();
    this.usedEffectIds.add(this.effect.id);
    this.spun = false;
    this.landed = false;

    // fase WHEEL, à espera que a equipa sorteada gire (a TV só anima quando spun=true).
    // Se não girar a tempo, a roleta gira sozinha — o jogo nunca encrava.
    this.setPhase(Phase.WHEEL, this.wheelData(), {
      inMs: this.config.spinTriggerTimeoutSec * 1000,
      key: 'round:wheelWait',
      onExpire: () => this.beginSpin(),
    });
    this.ctx.emit(S2C.WHEEL_SPIN, { effectId: this.effect.id, targetTeamId: spinner.teamId });
  }

  // as fatias da roda, para a TV a desenhar (também depois de o giro acabar)
  wheelFace() {
    return this.config.effects.map((e) => ({ id: e.id, label: e.label, color: e.color }));
  }

  wheelData(extra = {}) {
    const spinner = this.ctx.state.getTeam(this.spinnerTeamId);
    return {
      spinnerTeamId: this.spinnerTeamId,
      spinnerName: spinner ? spinner.name : '?',
      effects: this.wheelFace(),
      resultEffectId: this.effect.id,
      spun: this.spun,
      landed: this.landed,
      spinNumber: this.spinNumber,
      spins: this.config.spins,
      ...extra,
    };
  }

  // arranca a animação da roleta (por toque da equipa sorteada ou por timeout)
  beginSpin() {
    if (this.phase !== Phase.WHEEL || this.spun) return;
    this.spun = true;
    this.ctx.timers.clear('round:wheelWait');
    // failsafe: se a TV não reportar o fim da animação, mostra as regras à mesma
    this.setPhase(Phase.WHEEL, this.wheelData(), {
      inMs: 6000,
      key: 'round:wheelAnim',
      onExpire: () => this.showEffectRules(),
    });
  }

  // roleta parou: mostra em GRANDE o que saiu + as regras, durante uns segundos
  showEffectRules() {
    if (this.phase !== Phase.WHEEL || this.landed) return;
    this.landed = true;
    this.ctx.timers.clear('round:wheelAnim');
    this.setPhase(
      Phase.WHEEL,
      this.wheelData({
        effect: {
          id: this.effect.id,
          label: this.effect.label,
          color: this.effect.color,
          desc: this.effect.desc || '',
        },
      }),
      { inMs: this.config.effectRevealSec * 1000, key: 'round:wheelReveal', onExpire: () => this.startChallenge() }
    );
  }

  // Sorteio ponderado, sem repetir fatias na mesma ronda. Um duelo precisa de um
  // rival: os desafios com minTeams só saem se houver gente ligada que chegue.
  pickEffect() {
    const present = this.ctx.state.presentTeams().length;
    const playable = this.config.effects.filter((e) => present >= (e.minTeams || 1));
    const fresh = playable.filter((e) => !this.usedEffectIds.has(e.id));
    const effects = [fresh, playable, this.config.effects].find((list) => list.length > 0);
    const total = effects.reduce((sum, e) => sum + e.weight, 0);
    let r = this.ctx.random() * total;
    for (const effect of effects) {
      r -= effect.weight;
      if (r < 0) return effect;
    }
    return effects[effects.length - 1];
  }

  onDisplayEvent(name) {
    // a TV reporta o fim da animação → mostra as regras (não salta logo p/ o desafio)
    if (name === 'wheelDone' && this.guard(Phase.WHEEL) && this.spun) this.showEffectRules();
  }

  startChallenge() {
    if (this.phase !== Phase.WHEEL) return;
    this.ctx.timers.clearPrefix('round:wheel');
    this.challenge.start(this);
  }

  // ── equipas ────────────────────────────────────────────────────────
  teamIds() {
    return this.ctx.state.activeTeams().map((t) => t.teamId);
  }

  // as outras, a quem faz sentido dar a vez
  othersPresent() {
    const others = this.ctx.state.activeTeams().filter((t) => t.teamId !== this.spinnerTeamId);
    const connected = others.filter((t) => t.connected);
    return (connected.length ? connected : others).map((t) => t.teamId);
  }

  // quem pode votar ou apostar já
  othersConnected(exceptIds) {
    return this.ctx.state.activeTeams().filter((t) => t.connected && !exceptIds.includes(t.teamId)).map((t) => t.teamId);
  }

  // ── passos próprios (fase CHALLENGE) ───────────────────────────────
  // O que todas as fases do desafio levam, para a TV e os telemóveis se situarem.
  sharedData() {
    const { id, label, color } = this.effect;
    return {
      effect: { id, label, color },
      effects: this.wheelFace(),
      spinnerTeamId: this.spinnerTeamId,
      targetTeamId: this.targetTeamId,
    };
  }

  // Um passo recolhe UMA entrada por equipa em `voters` e chama done(inputs) quando
  // já não se espera por ninguém ligado — ou quando o prazo acaba.
  openStep(name, { data = {}, inMs, kind = null, voters = [], valid = () => false, now = false, done }) {
    this.inputs = new Map();
    this.step = { name, kind, voters: new Set(voters), valid, now, done, at: this.ctx.now() };
    this.setPhase(Phase.CHALLENGE, { ...this.sharedData(), step: name, voterIds: voters, ...data }, {
      inMs,
      key: STEP_KEY,
      onExpire: () => this.closeStep(),
    });
  }

  closeStep() {
    const { step } = this;
    if (this.phase !== Phase.CHALLENGE || !step) return;
    this.step = null;
    this.ctx.timers.clear(STEP_KEY);
    step.done(this.inputs);
  }

  _takeInput(teamId, value) {
    const { step } = this;
    if (!step.voters.has(teamId)) return { accepted: false, reason: 'nao_elegivel' };
    if (this.inputs.has(teamId)) return { accepted: false, reason: 'ja_respondeu' };
    if (!step.valid(value)) return { accepted: false, reason: 'valor_invalido' };
    this.inputs.set(teamId, value);
    const missing = this.waitingFor(this.inputs, (id) => step.voters.has(id)).length;
    this.ctx.emit(S2C.ANSWERED, { teamId, answeredCount: this.inputs.size, eligibleCount: this.inputs.size + missing });
    if (step.now) this.closeStep();
    else if (missing === 0) this.ctx.timers.set(STEP_KEY, 600, () => this.closeStep());
    return { accepted: true };
  }

  // Corrida de toques: o telemóvel conta e manda o TOTAL de vez em quando. Uma
  // mensagem perdida ou repetida não estraga nada, e religar continua a contagem.
  openTaps({ inMs, data, done }) {
    const taps = {};
    this.openStep('taps', { inMs, kind: 'taps', voters: this.teamIds(), data: { ...data, taps }, done: () => done(taps) });
    this.step.taps = taps;
    this.step.sentAt = this.step.at;
  }

  _takeTaps(teamId, value) {
    const { step } = this;
    if (!step.voters.has(teamId)) return { accepted: false, reason: 'nao_elegivel' };
    if (!Number.isInteger(value) || value < 0) return { accepted: false, reason: 'valor_invalido' };
    const now = this.ctx.now();
    const limit = Math.ceil(((now - step.at) / 1000) * MAX_TAPS_PER_SEC) + 2;
    step.taps[teamId] = Math.max(step.taps[teamId] || 0, Math.min(value, limit));
    if (now - step.sentAt >= TAPS_EVERY_MS) {
      step.sentAt = now;
      this.ctx.emit(S2C.WHEEL_TAPS, { taps: step.taps });
    }
    return { accepted: true };
  }

  onPick(teamId, pick) {
    if (pick.kind === 'spin') {
      // a equipa sorteada carrega para GIRAR → arranca a animação na TV
      if (this.phase !== Phase.WHEEL || this.spun || teamId !== this.spinnerTeamId) {
        return { accepted: false, reason: 'nao_aplicavel' };
      }
      this.beginSpin();
      return { accepted: true };
    }
    if (this.phase !== Phase.CHALLENGE || !this.step) return { accepted: false, reason: 'fora_de_tempo' };
    // 'challenge' = escolher uma equipa · 'vote' = opção · 'dare' = já fiz/trocar/passo
    if (pick.kind !== this.step.kind) return { accepted: false, reason: 'nao_aplicavel' };
    if (pick.kind === 'taps') return this._takeTaps(teamId, pick.value);
    return this._takeInput(teamId, pick.value);
  }

  // ── perguntas ──────────────────────────────────────────────────────
  // `fits`: preferência que o sorteio normal não sabe fazer (ex: comprimento do texto)
  drawQuestion(filter = {}, fits = null) {
    const { draw, state, random } = this.ctx;
    const pool = fits ? draw.available({ type: 'choice', ...filter }).filter(fits) : [];
    if (pool.length > 0) {
      const question = pool[Math.floor(random() * pool.length)];
      state.usedQuestionIds.add(question.id);
      return question;
    }
    const { category, ...rest } = filter;
    return [filter, rest, {}].reduce((found, f) => found || draw.draw({ type: 'choice', count: 1, ...f })[0], null);
  }

  // Desafio físico ou pergunta de opinião; só repete depois de esgotar a lista.
  drawPrompt(kind) {
    const used = this.ctx.state.usedQuestionIds;
    const all = this.config[kind].map((item, i) => ({ item, id: `wheel-${kind}-${i}` }));
    const fresh = all.filter(({ id }) => !used.has(id));
    const pool = fresh.length ? fresh : all;
    const { item, id } = pool[Math.floor(this.ctx.random() * pool.length)];
    used.add(id);
    return item;
  }

  // players: só estas equipas respondem (null = todas)
  askQuestion({ question = null, filter = {}, timeLimit = this.config.timeLimit, players = null, data = {} } = {}) {
    this.currentQuestion = question || this.drawQuestion(filter);
    if (!this.currentQuestion) return this.finish();
    this.openAnswers(players);
    this.setPhase(
      Phase.QUESTION,
      { ...this.sharedData(), question: this.publicQuestion(this.currentQuestion), playerIds: players, ...data },
      { inMs: timeLimit * 1000, key: 'round:question', onExpire: () => this.reveal() }
    );
  }

  _isCorrect(teamId) {
    const answer = this.answers.get(teamId);
    return !!answer && Number(answer.value) === this.currentQuestion.correct;
  }

  onAnswer(teamId, value) {
    const result = this.acceptAnswer(teamId, Number(value));
    if (!result.accepted) return result;
    const decided = this.challenge.answered?.(this, teamId, this._isCorrect(teamId));
    if (decided || this.allAnswered()) this.ctx.timers.set('round:question', 700, () => this.reveal());
    return result;
  }

  // quem acertou, do mais rápido para o mais lento
  correctInOrder() {
    return [...this.answers].filter(([id]) => this._isCorrect(id)).sort((a, b) => a[1].at - b[1].at).map(([id]) => id);
  }

  reveal() {
    if (this.phase !== Phase.QUESTION) return;
    const q = this.currentQuestion;
    const correct = Object.fromEntries(this.teamIds().map((id) => [id, this._isCorrect(id)]));
    const outcome = this.challenge.settle(this, correct) || {};
    this._setReveal(
      { questionId: q.id, correct: q.correct, outcome },
      (id) => {
        const answer = this.answers.get(id);
        return { played: this._isEligible(id), answered: !!answer, value: answer ? answer.value : null, correct: correct[id] };
      }
    );
  }

  // Desafios sem pergunta: `won` faz de "certa" (humor das personagens, som).
  revealChallenge({ outcome, played, won }) {
    this._setReveal({ questionId: null, outcome }, (id) => {
      const inIt = played.includes(id);
      return { played: inIt, answered: inIt, value: null, correct: inIt && !!won(id) };
    });
  }

  _setReveal(data, entryOf) {
    this.setPhase(Phase.REVEAL, {
      ...this.sharedData(),
      ...data,
      perTeam: this.teamIds().map((teamId) => ({ teamId, ...entryOf(teamId), delta: this.deltas[teamId] || 0 })),
      effectLog: this.effectLog,
      // hora real do início: uma TV que religa a meio retoma a animação no ponto certo
      revealAt: this.ctx.wallNow(),
    });
  }

  // ── pontos ─────────────────────────────────────────────────────────
  // Aplica e regista. from: de que equipa saem as moedas (a TV mostra).
  give(teamId, delta, effect = 'base', extra = {}) {
    const entry = delta && this.ctx.scoring.apply({ teamId, delta, reason: `wheel:${effect}`, clampMin: 0 });
    if (!entry?.delta) return;
    this.track(teamId, entry.delta);
    this.effectLog.push({ effect, teamId, delta: entry.delta, ...extra });
  }

  track(teamId, delta) {
    this.deltas[teamId] = (this.deltas[teamId] || 0) + delta;
  }

  // ── saídas e religações ────────────────────────────────────────────
  onTeamRemoved(teamId) {
    super.onTeamRemoved(teamId);
    this.inputs.delete(teamId);
    this.step?.voters.delete(teamId);
    if (this.step?.taps) delete this.step.taps[teamId];
  }

  actedTeamIds() {
    return this.phase === Phase.CHALLENGE ? [...this.inputs.keys()] : super.actedTeamIds();
  }

  getPrivateFor(teamId) {
    const inStep = this.phase === Phase.CHALLENGE;
    return {
      ...super.getPrivateFor(teamId),
      isSpinner: this.spinnerTeamId === teamId,
      // o que já fiz neste passo — só vale para este phaseId
      wheel: inStep ? { phaseId: this.phaseId, input: this.inputs.get(teamId) ?? null, taps: this.step?.taps?.[teamId] || 0 } : null,
    };
  }
}

module.exports = WheelRound;
