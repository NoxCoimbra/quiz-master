const { Round, Phase } = require('../core/Round');
const { S2C } = require('../core/protocol');

// A Bomba: rastilho escondido (25-45s). Quem tem a bomba responde a perguntas
// rápidas; certa → a bomba SALTA SOZINHA para outra equipa (sorteio ponderado);
// errada/timeout → continua com ela. Quando explode, o portador perde pontos.
//
// Sorteio: começa uniforme (4 equipas = 25% cada) e a probabilidade de receber
// a bomba DESCE quanto mais vezes já a tiveste (peso = 1/(1+vezes)). Assim a
// bomba anda à roda em vez de as equipas combinarem mandá-la sempre à mesma.
// O rastilho NUNCA aparece em snapshots.
class BombRound extends Round {
  constructor(ctx, config) {
    super(ctx, config);
    this.bombNumber = 0;
    this.holderTeamId = null;
    this.currentQuestion = null;
    this.category = null;
    this.exploded = null;
    this.holdCount = new Map(); // teamId -> nº de vezes que segurou a bomba (na ronda toda)
    this.totalQuestions = config.bombs; // "pergunta" x/y = bomba x/y
  }

  onAdminNext() {
    if (this.guard(Phase.INTRO)) return this.countdownThen(() => this.startBomb());
    if (this.guard(Phase.REVEAL)) {
      if (this.bombNumber < this.config.bombs) return this.startBomb();
      return this.finish();
    }
  }

  onAdminSkip() {
    // saltar a pergunta do portador (ex: telemóvel morto) sem mexer no rastilho
    if (this.guard(Phase.QUESTION)) this.nextHolderQuestion();
  }

  startBomb() {
    this.bombNumber += 1;
    this.questionNumber = this.bombNumber;
    this.exploded = null;
    // só oferecer temas com perguntas utilizáveis suficientes para uma bomba
    // inteira (5-9 perguntas por rastilho) — senão o tema esgota a meio e o
    // sorteio saltava em silêncio para outro tema qualquer. Texto e imagem
    // contam; áudio/vídeo não (não cabem no ritmo de 10s).
    this.startCategoryPick({
      minSupply: this.config.categoryMinSupply,
      supplyFilters: { excludeMediaTypes: ['audio', 'video'] },
      onChosen: (category) => {
        this.category = category;
        this.igniteBomb();
      },
    });
  }

  igniteBomb() {
    const teams = this.connectedTeams();
    if (teams.length === 0) return this.finish();
    // portador inicial: sorteio ponderado (com todos a 0, é uniforme = 25% p/ 4)
    this.setHolder(this.weightedPick(teams).teamId);

    const fuseMs =
      this.config.fuseMinMs +
      Math.floor(this.ctx.random() * (this.config.fuseMaxMs - this.config.fuseMinMs));
    this.ctx.timers.set('round:bomb:fuse', fuseMs, () => this.fuseBurnt());

    this.nextHolderQuestion();
  }

  connectedTeams() {
    return this.ctx.state.activeTeams().filter((t) => t.connected);
  }

  // Sorteio ponderado: peso = 1/(1+vezes que já teve a bomba). Menos bombas = mais provável.
  weightedPick(candidates) {
    const weights = candidates.map((t) => 1 / (1 + (this.holdCount.get(t.teamId) || 0)));
    const total = weights.reduce((a, b) => a + b, 0);
    let r = this.ctx.random() * total;
    for (let i = 0; i < candidates.length; i++) {
      r -= weights[i];
      if (r <= 0) return candidates[i];
    }
    return candidates[candidates.length - 1];
  }

  setHolder(teamId) {
    this.holderTeamId = teamId;
    this.holdCount.set(teamId, (this.holdCount.get(teamId) || 0) + 1);
  }

  drawQuestion() {
    // preferir perguntas rápidas da categoria; esgotada → qualquer rápida.
    // Imagens entram (a cena mostra-as); áudio/vídeo ficam fora — clips de
    // 20-30s não cabem numa pergunta de 10s com o rastilho a ticar.
    const excludeMediaTypes = ['audio', 'video'];
    let [q] = this.ctx.draw.draw({
      type: 'choice',
      category: this.category || undefined,
      tags: ['quick'],
      excludeMediaTypes,
      count: 1,
    });
    if (!q) [q] = this.ctx.draw.draw({ type: 'choice', tags: ['quick'], excludeMediaTypes, count: 1 });
    return q || null;
  }

  nextHolderQuestion() {
    if (this.exploded) return;
    this.currentQuestion = this.drawQuestion();
    if (!this.currentQuestion) {
      // sem perguntas: a bomba fica ao colo do portador até explodir
      this.setPhase(Phase.QUESTION, {
        question: null,
        holderTeamId: this.holderTeamId,
        bombNumber: this.bombNumber,
        bombs: this.config.bombs,
      });
      return;
    }
    this.openAnswers([this.holderTeamId]);
    this.setPhase(
      Phase.QUESTION,
      {
        question: this.publicQuestion(this.currentQuestion),
        holderTeamId: this.holderTeamId,
        bombNumber: this.bombNumber,
        bombs: this.config.bombs,
      },
      {
        inMs: this.config.questionTimeLimit * 1000,
        key: 'round:question',
        onExpire: () => this.nextHolderQuestion(), // timeout: continua com a bomba
      }
    );
  }

  onAnswer(teamId, value) {
    if (this.exploded) return { accepted: false, reason: 'fora_de_tempo' };
    const result = this.acceptAnswer(teamId, Number(value));
    if (!result.accepted) return result;

    if (Number(value) === this.currentQuestion.correct) {
      this.autoPassBomb(); // certa: a bomba salta sozinha
    } else {
      this.nextHolderQuestion(); // errou: fica com ela, próxima pergunta
    }
    return result;
  }

  // A bomba salta SOZINHA para outra equipa (sorteio ponderado). Mostra um beat
  // de suspense (para quem foi) antes da próxima pergunta.
  autoPassBomb() {
    const candidates = this.connectedTeams().filter((t) => t.teamId !== this.holderTeamId);
    if (candidates.length === 0) {
      this.nextHolderQuestion();
      return;
    }
    const fromId = this.holderTeamId;
    const fromTeam = this.ctx.state.getTeam(fromId);
    const target = this.weightedPick(candidates);
    this.setHolder(target.teamId);
    this.ctx.emit(S2C.BOMB_PASSED, { fromId, toId: target.teamId });

    this.setPhase(
      Phase.PASS_PICK,
      {
        autoPassed: true,
        holderTeamId: this.holderTeamId,
        fromId,
        fromName: fromTeam ? fromTeam.name : '?',
        toId: target.teamId,
        toName: target.name,
        bombNumber: this.bombNumber,
        bombs: this.config.bombs,
      },
      { inMs: this.config.passRevealMs, key: 'round:passReveal', onExpire: () => this.nextHolderQuestion() }
    );
  }

  passBomb(toTeamId) {
    const fromId = this.holderTeamId;
    this.setHolder(toTeamId);
    this.ctx.emit(S2C.BOMB_PASSED, { fromId, toId: toTeamId });
    this.nextHolderQuestion();
  }

  // Rastilho gasto com a bomba no ar: rebenta quando chega às mãos (fração de segundo).
  // A vítima é a mesma: quem a vai receber já é o portador desde o início do passe.
  fuseBurnt() {
    const airborne = this.phase === Phase.PASS_PICK ? this.config.passCatchMs - (this.ctx.wallNow() - this.startedAt) : 0;
    if (airborne > 0) this.ctx.timers.set('round:bomb:fuse', airborne, () => this.explode());
    else this.explode();
  }

  explode() {
    const holderId = this.holderTeamId;
    this.exploded = { holderId, penalty: this.config.explosionPenalty };
    this.ctx.timers.clear('round:question');
    this.ctx.timers.clear('round:passReveal');

    this.ctx.scoring.apply({
      teamId: holderId,
      delta: -this.config.explosionPenalty,
      reason: 'bomb:explosao',
      clampMin: 0,
    });
    this.ctx.emit(S2C.BOMB_EXPLODED, this.exploded);

    const holder = this.ctx.state.getTeam(holderId);
    this.setPhase(Phase.REVEAL, {
      explosion: { ...this.exploded, holderName: holder ? holder.name : '?' },
      explodedAt: this.ctx.wallNow(), // esta fase não tem prazo: a TV anima a explosão a partir daqui
      bombNumber: this.bombNumber,
      bombs: this.config.bombs,
      isLastBomb: this.bombNumber >= this.config.bombs,
    });
  }

  onTeamRemoved(teamId) {
    super.onTeamRemoved(teamId);
    if (teamId !== this.holderTeamId) return;
    // portador saiu a meio: a bomba salta para outra equipa (ponderado)
    const teams = this.connectedTeams().filter((t) => t.teamId !== teamId);
    if (teams.length === 0 || this.exploded) return;
    if (this.phase === Phase.QUESTION || this.phase === Phase.PASS_PICK) {
      this.passBomb(this.weightedPick(teams).teamId);
    }
  }

  getPrivateFor(teamId) {
    return {
      ...super.getPrivateFor(teamId),
      isHolder: this.holderTeamId === teamId && !this.exploded,
    };
  }
}

module.exports = BombRound;
