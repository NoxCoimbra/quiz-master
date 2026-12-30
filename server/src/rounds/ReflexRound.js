const { Round, Phase } = require('../core/Round');
const { S2C } = require('../core/protocol');
const { shuffle } = require('../utils/shuffle');
const { banks } = require('../questions');

// Reflexo: pares aparecem no ecrã ao ritmo do servidor. Quando COMBINAM,
// o primeiro a carregar no botão vermelho ganha; carregar num par errado
// custa pontos. Auto-conduzida. A flag isMatch nunca vai no flash — só na
// resolução (senão dava para "ler" a resposta pela rede).
class ReflexRound extends Round {
  constructor(ctx, config) {
    super(ctx, config);
    this.sequence = [];
    this.flashIndex = -1;
    this.currentFlash = null;
    this.resolved = false;
    this.lastResult = null; // desfecho do flash atual (para quem religa a meio)
    this.buzzedThisFlash = new Set();
    this.history = []; // recap de fim de ronda: todos os flashes + desfecho
    this.totalQuestions = config.flashes;
  }

  onStart() {
    this.sequence = this.buildSequence();
    this.totalQuestions = this.sequence.length;
    super.onStart();
  }

  // Constrói flashes: uns são pares verdadeiros, outros têm o "right" trocado.
  buildSequence() {
    const pairs = shuffle(banks.pairs, this.ctx.random);
    // os pares por ver primeiro
    const drawn = this.ctx.draw.draw({ type: 'pair', count: this.config.flashes });
    const bases = drawn.length ? drawn : pairs;
    const seq = [];
    for (let i = 0; i < this.config.flashes; i++) {
      const base = bases[i % bases.length];
      const isMatch = this.ctx.random() < this.config.matchRatio;
      let right = base.right;
      if (!isMatch) {
        // right trocado DA MESMA categoria: um não-match tem de ser plausível
        // (Lisboa/França), nunca absurdo (Lisboa/Paracetamol). Só cai no banco
        // inteiro se a categoria não tiver alternativa.
        const sameCategory = pairs.filter((p) => p.category === base.category && p.right !== base.right);
        const others = sameCategory.length ? sameCategory : pairs.filter((p) => p.right !== base.right);
        right = others.length ? others[Math.floor(this.ctx.random() * others.length)].right : base.right;
      }
      seq.push({ left: base.left, right, isMatch: right === base.right });
    }
    return seq;
  }

  onAdminNext() {
    if (this.guard(Phase.INTRO)) return this.countdownThen(() => this.nextFlash());
  }

  onAdminSkip() {
    if (this.guard(Phase.QUESTION)) this.resolveFlash();
  }

  nextFlash() {
    this.flashIndex += 1;
    if (this.flashIndex >= this.sequence.length) return this.finish({ recap: this.history });
    this.currentFlash = this.sequence[this.flashIndex];
    this.resolved = false;
    this.lastResult = null;
    this.buzzedThisFlash = new Set();
    this.questionNumber = this.flashIndex + 1;

    // fase QUESTION reaproveitada como "janela de flash"
    this.phase = Phase.QUESTION;
    this.phaseData = {
      kind: 'reflex',
      flashNo: this.flashIndex + 1,
      of: this.sequence.length,
      left: this.currentFlash.left,
      right: this.currentFlash.right,
    };
    this.ctx.emit(S2C.REFLEX_FLASH, {
      left: this.currentFlash.left,
      right: this.currentFlash.right,
      flashNo: this.flashIndex + 1,
      of: this.sequence.length,
    });
    this.emitPhase();
    this.ctx.timers.set('round:reflex:flash', this.config.flashIntervalMs, () => this.resolveFlash());
  }

  onBuzz(teamId) {
    if (this.phase !== Phase.QUESTION || this.resolved) return { accepted: false, reason: 'fora_de_tempo' };
    if (this.buzzedThisFlash.has(teamId)) return { accepted: false, reason: 'ja_carregaste' };
    this.buzzedThisFlash.add(teamId);

    if (this.currentFlash.isMatch) {
      // primeiro certo a carregar num MATCH ganha e resolve já
      this.resolveFlash(teamId);
    } else {
      // carregou num não-match: penalização imediata
      this.ctx.scoring.apply({
        teamId,
        delta: -this.config.penaltyPoints,
        reason: 'reflex:erro',
      });
    }
    return { accepted: true };
  }

  resolveFlash(winnerTeamId = null) {
    if (this.resolved) return;
    this.resolved = true;
    this.ctx.timers.clear('round:reflex:flash');

    const penalizedIds = [];
    if (this.currentFlash.isMatch) {
      if (winnerTeamId) {
        this.ctx.scoring.apply({ teamId: winnerTeamId, delta: this.config.winPoints, reason: 'reflex:certa' });
      }
    } else {
      // no fim de um não-match, quem carregou já foi penalizado no onBuzz
      penalizedIds.push(...this.buzzedThisFlash);
    }

    // `at` = hora real do desfecho: a TV anima a partir dela, mesmo depois de recarregar
    this.lastResult = {
      isMatch: this.currentFlash.isMatch,
      winnerId: winnerTeamId,
      penalizedIds,
      points: this.currentFlash.isMatch ? this.config.winPoints : -this.config.penaltyPoints,
      at: this.ctx.wallNow(),
    };
    this.ctx.emit(S2C.REFLEX_RESULT, this.lastResult);
    this.history.push({
      left: this.currentFlash.left,
      right: this.currentFlash.right,
      isMatch: this.currentFlash.isMatch,
      winnerId: winnerTeamId,
      penalizedIds: [...penalizedIds],
    });

    // pequeno intervalo e próximo flash (auto-conduzido)
    this.ctx.timers.set('round:reflex:next', 1500, () => this.nextFlash());
  }

  shiftClock(ms) {
    super.shiftClock(ms);
    if (this.lastResult) this.lastResult = { ...this.lastResult, at: this.lastResult.at + ms };
  }

  getSnapshot() {
    return {
      ...this.phasePayload(),
      // reconstrói o flash atual para quem (re)liga a meio
      reflex: this.currentFlash
        ? { left: this.currentFlash.left, right: this.currentFlash.right, flashNo: this.flashIndex + 1, of: this.sequence.length, result: this.lastResult }
        : null,
    };
  }
}

module.exports = ReflexRound;
