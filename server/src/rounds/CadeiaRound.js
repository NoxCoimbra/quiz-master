const { Round, Phase } = require('../core/Round');

// A Cadeia: pergunta de lista na TV com itens certos MISTURADOS com intrusos.
// À vez, cada equipa escolhe um item ainda livre: certo = pontos e continua;
// intruso ou tempo esgotado = eliminada desta lista. Na sua vez, a equipa pode
// sempre FECHAR a lista (risco): se já não houver certas por escolher, é como
// se tivesse acertado mais uma; se ainda houver, perde pontos por cada certa
// em falta. A lista NÃO fecha sozinha quando as certas acabam — perceber que
// acabou É o jogo. Fecha também quando só resta uma equipa ou caem todos.
// Quem estiver vivo no fecho leva o bónus de sobrevivência.
class CadeiaRound extends Round {
  constructor(ctx, config) {
    super(ctx, config);
    this.lists = [];
    this.lIndex = -1;
    this.currentList = null;
    this.picked = new Map(); // itemIndex -> { teamId, correct }
    this.aliveIds = [];
    this.eliminatedIds = [];
    this.turnIdx = 0;
    this.lastMove = null; // { teamId, kind: 'certa'|'intruso'|'tempo', index? } — o que a TV encena
    this.totalQuestions = config.listCount;
  }

  onStart() {
    this.lists = this.ctx.draw.draw({ type: 'lista', count: this.config.listCount });
    this.totalQuestions = this.lists.length;
    super.onStart();
  }

  onAdminNext() {
    if (this.guard(Phase.INTRO)) return this.countdownThen(() => this.nextList());
    if (this.guard(Phase.REVEAL)) return this.advance();
  }

  onAdminSkip() {
    if (this.guard(Phase.QUESTION)) this.closeList('skip');
  }

  forceReveal() {
    this.closeList('skip');
  }

  advance() {
    if (this.lIndex + 1 < this.lists.length) return this.nextList();
    return this.finish();
  }

  nextList() {
    this.lIndex += 1;
    this.currentList = this.lists[this.lIndex];
    if (!this.currentList) return this.finish();
    this.questionNumber += 1;
    this.picked = new Map();
    this.eliminatedIds = [];
    this.lastMove = null;
    this.aliveIds = this.ctx.state.activeTeams().map((t) => t.teamId);
    // quem começa roda com a lista (1.ª lista começa a equipa 0, 2.ª a equipa 1…)
    this.turnIdx = this.aliveIds.length > 0 ? this.lIndex % this.aliveIds.length : 0;
    this.startTurn();
  }

  correctRemaining() {
    return this.currentList.correct.filter((i) => !this.picked.has(i)).length;
  }

  currentTeamId() {
    return this.aliveIds[this.turnIdx % this.aliveIds.length] || null;
  }

  startTurn() {
    if (this.aliveIds.length === 0) return this.closeList('todos_eliminados');
    if (this.aliveIds.length === 1) return this.closeList('ultimo_sobrevivente');
    // NOTA: certas esgotadas NÃO fecham a lista — a equipa da vez tem de o
    // declarar (e ganhar por isso) ou arriscar um intruso sem saber.

    const teamId = this.currentTeamId();
    const team = this.ctx.state.getTeam(teamId);
    this.setPhase(
      Phase.QUESTION,
      {
        list: { text: this.currentList.text, items: this.currentList.items },
        picked: this.pickedSnapshot(),
        currentTeamId: teamId,
        currentTeamName: team ? team.name : '?',
        aliveIds: [...this.aliveIds],
        eliminatedIds: [...this.eliminatedIds],
        lastMove: this.lastMove,
      },
      {
        inMs: this.config.turnSec * 1000,
        key: 'round:cadeiaTurn',
        onExpire: () => this.eliminateCurrent('tempo'),
      }
    );
  }

  pickedSnapshot() {
    return [...this.picked.entries()].map(([index, info]) => ({ index, ...info }));
  }

  onPick(teamId, pick) {
    if (pick.kind === 'chainStop') return this.declareStop(teamId);
    if (pick.kind !== 'chain') return super.onPick(teamId, pick);
    if (this.phase !== Phase.QUESTION) return { accepted: false, reason: 'fora_de_tempo' };
    if (teamId !== this.currentTeamId()) return { accepted: false, reason: 'nao_e_a_tua_vez' };
    const index = Number(pick.value);
    if (!Number.isInteger(index) || index < 0 || index >= this.currentList.items.length) {
      return { accepted: false, reason: 'valor_invalido' };
    }
    if (this.picked.has(index)) return { accepted: false, reason: 'ja_escolhido' };

    const isCorrect = this.currentList.correct.includes(index);
    this.picked.set(index, { teamId, correct: isCorrect });
    this.lastMove = { teamId, kind: isCorrect ? 'certa' : 'intruso', index };

    if (isCorrect) {
      this.ctx.scoring.apply({ teamId, delta: this.config.pointsPerPick, reason: 'cadeia:certa' });
      this.turnIdx = (this.turnIdx + 1) % this.aliveIds.length;
      this.startTurn();
    } else {
      this.eliminateCurrent('intruso');
    }
    return { accepted: true };
  }

  // "Acabou — fecho a lista": aposta da equipa da vez em como já não há certas.
  declareStop(teamId) {
    if (this.phase !== Phase.QUESTION) return { accepted: false, reason: 'fora_de_tempo' };
    if (teamId !== this.currentTeamId()) return { accepted: false, reason: 'nao_e_a_tua_vez' };

    const remaining = this.correctRemaining();
    let declarerDelta;
    if (remaining === 0) {
      // leu bem a grelha: paga como se tivesse acertado mais uma
      declarerDelta = this.config.pointsPerPick;
      this.ctx.scoring.apply({ teamId, delta: declarerDelta, reason: 'cadeia:fechou_bem' });
    } else {
      // fechar mal tem custo fixo + custo por certa em falta — só fecha quem tem a CERTEZA
      declarerDelta = -(this.config.stopPenaltyBase + this.config.stopPenaltyPerMissing * remaining);
      this.ctx.scoring.apply({ teamId, delta: declarerDelta, reason: 'cadeia:fechou_cedo', clampMin: 0 });
    }
    this.declaration = { teamId, remaining, delta: declarerDelta };
    this.closeList(remaining === 0 ? 'declarada_certa' : 'declarada_cedo');
    return { accepted: true };
  }

  eliminateCurrent(motivo) {
    const teamId = this.currentTeamId();
    if (!teamId) return this.closeList('todos_eliminados');
    this.eliminatedIds.push(teamId);
    const idx = this.aliveIds.indexOf(teamId);
    this.aliveIds.splice(idx, 1);
    // o turnIdx já aponta para a próxima equipa depois do splice
    if (this.aliveIds.length > 0) this.turnIdx = idx % this.aliveIds.length;
    if (motivo === 'tempo') this.lastMove = { teamId, kind: 'tempo' };
    this.startTurn();
  }

  closeList(reason) {
    if (!this.currentList || this.phase === Phase.REVEAL) return;
    this.ctx.timers.clear('round:cadeiaTurn');

    // bónus de sobrevivência: quem está vivo quando a lista fecha
    const survivors = [...this.aliveIds];
    if (reason !== 'skip') {
      for (const teamId of survivors) {
        this.ctx.scoring.apply({
          teamId,
          delta: this.config.survivorPoints,
          reason: 'cadeia:sobreviveu',
        });
      }
    }

    this.setPhase(Phase.REVEAL, {
      list: { text: this.currentList.text, items: this.currentList.items },
      correct: [...this.currentList.correct],
      picked: this.pickedSnapshot(),
      survivors,
      eliminatedIds: [...this.eliminatedIds],
      survivorPoints: reason !== 'skip' ? this.config.survivorPoints : 0,
      reason,
      declaration: this.declaration || null,
      lastMove: this.lastMove,
      revealAt: this.ctx.wallNow(),
    });
    this.declaration = null;
  }

  onTeamRemoved(teamId) {
    super.onTeamRemoved(teamId);
    if (this.phase === Phase.QUESTION) {
      const wasCurrent = teamId === this.currentTeamId();
      const idx = this.aliveIds.indexOf(teamId);
      if (idx >= 0) {
        this.aliveIds.splice(idx, 1);
        if (idx < this.turnIdx) this.turnIdx -= 1; // a vez continua a ser da mesma equipa
        if (this.aliveIds.length > 0) this.turnIdx = this.turnIdx % this.aliveIds.length;
        if (wasCurrent) this.startTurn();
      }
    }
  }

  getPrivateFor(teamId) {
    return {
      ...super.getPrivateFor(teamId),
      myTurn: this.phase === Phase.QUESTION && teamId === this.currentTeamId(),
      eliminatedFromList: this.eliminatedIds.includes(teamId),
    };
  }
}

module.exports = CadeiaRound;
