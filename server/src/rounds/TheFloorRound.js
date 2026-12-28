const { Round, Phase } = require('../core/Round');
const { S2C } = require('../core/protocol');
const { banks, duelCategories } = require('../questions');

// O Território (à "The Floor"): o chão é uma grelha repartida em territórios,
// um por equipa, cada um com um TEMA (categoria do banco de pares). A equipa
// sorteada desafia um vizinho; o duelo joga-se no tema do DESAFIADO, com dois
// relógios de xadrez: só corre o de quem tem a vez. Acertar passa a vez; errar
// custa segundos e a vez continua. O primeiro relógio a zero perde o território
// TODO. Quem está de fora aposta no vencedor. No fim paga-se por casa + bónus
// ao maior território.
//
// Fases: INTRO → DUEL_PICK (state 'choose' → 'matchup') → DUEL → REVEAL (duelo)
// → … → REVEAL (final: true) → SCOREBOARD. Todo o phaseData leva o tabuleiro.
class TheFloorRound extends Round {
  constructor(ctx, config) {
    super(ctx, config);
    this.cols = config.gridCols;
    this.rows = config.gridRows;
    this.tiles = []; // índice -> teamId | null
    this.topics = {}; // teamId -> tema
    this.removed = new Set(); // equipas removidas a meio (o state ainda as lista durante o onTeamRemoved)
    this.duelNumber = 0;
    this.pickState = null; // 'choose' | 'matchup'
    this.challengerId = null;
    this.defenderId = null;
    this.bets = new Map(); // teamId -> teamId em quem apostou
    this.duel = null;
    this.isFinal = false;
    this.maxDuels = config.maxDuels;
    this.totalQuestions = config.maxDuels;
  }

  // ── tabuleiro ──────────────────────────────────────────────────────
  onStart() {
    const teamIds = this.shuffle(this.ctx.state.activeTeams().map((t) => t.teamId));
    const total = this.cols * this.rows;
    // cada duelo elimina uma equipa: com poucas equipas joga-se menos duelos, para
    // sobrarem pelo menos dois territórios (senão uma só equipa levava os pontos todos)
    this.maxDuels = Math.min(this.config.maxDuels, Math.max(1, teamIds.length - 2));
    this.totalQuestions = this.maxDuels;
    this.tiles = new Array(total).fill(null);
    // ordem "cobra": cada equipa leva um troço seguido → territórios contíguos
    const snake = [];
    for (let row = 0; row < this.rows; row++) {
      for (let c = 0; c < this.cols; c++) {
        snake.push(row * this.cols + (row % 2 === 0 ? c : this.cols - 1 - c));
      }
    }
    if (teamIds.length > 0) {
      const base = Math.floor(total / teamIds.length);
      const extra = total % teamIds.length;
      let at = 0;
      teamIds.forEach((teamId, i) => {
        const size = base + (i < extra ? 1 : 0);
        for (let k = 0; k < size; k++) this.tiles[snake[at++]] = teamId;
      });
    }
    // temas jogados há mais tempo primeiro (o sort é estável: empates à sorte)
    const rank = this.ctx.draw.categoryRank('pair', 0);
    const topics = this.shuffle(duelCategories(this.config.minCategoryItems)).sort((a, b) => rank(a) - rank(b));
    this.ctx.draw.markOffered('pair', topics.slice(0, teamIds.length));
    teamIds.forEach((teamId, i) => {
      this.topics[teamId] = topics[i % topics.length];
    });
    this.setPhase(Phase.INTRO, { ...this.introData(), ...this.board() });
  }

  shuffle(list) {
    const out = [...list];
    for (let i = out.length - 1; i > 0; i--) {
      const j = Math.floor(this.ctx.random() * (i + 1));
      [out[i], out[j]] = [out[j], out[i]];
    }
    return out;
  }

  board() {
    return {
      grid: { cols: this.cols, rows: this.rows, tiles: [...this.tiles] },
      topics: { ...this.topics },
      duelNumber: this.duelNumber,
      maxDuels: this.maxDuels,
    };
  }

  teams() {
    return this.ctx.state.activeTeams().filter((t) => !this.removed.has(t.teamId));
  }

  nameOf(teamId) {
    const team = this.ctx.state.getTeam(teamId);
    return team ? team.name : '?';
  }

  tileCount(teamId) {
    return this.tiles.filter((owner) => owner === teamId).length;
  }

  // Equipas com pelo menos uma casa encostada (por um lado) a uma casa de teamId.
  neighbourIds(teamId) {
    const found = new Set();
    this.tiles.forEach((owner, i) => {
      if (owner !== teamId) return;
      const col = i % this.cols;
      const around = [i - this.cols, i + this.cols];
      if (col > 0) around.push(i - 1);
      if (col < this.cols - 1) around.push(i + 1);
      for (const j of around) {
        const other = this.tiles[j];
        if (other && other !== teamId) found.add(other);
      }
    });
    return [...found];
  }

  neighbourList(teamId) {
    return this.neighbourIds(teamId).map((id) => ({
      teamId: id,
      name: this.nameOf(id),
      topic: this.topics[id] || null,
      tiles: this.tileCount(id),
    }));
  }

  // ── avanço ─────────────────────────────────────────────────────────
  onAdminNext() {
    if (this.guard(Phase.INTRO)) return this.countdownThen(() => this.nextDuel());
    if (this.guard(Phase.DUEL_PICK)) return this.expirePick(); // emergência
    if (this.guard(Phase.REVEAL)) return this.isFinal ? this.finish() : this.nextDuel();
  }

  onAdminSkip() {
    this.forceReveal();
  }

  onAdminReveal() {
    this.forceReveal();
  }

  forceReveal() {
    if (this.guard(Phase.DUEL_PICK)) return this.expirePick();
    if (this.guard(Phase.DUEL)) return this.cutDuel();
  }

  expirePick() {
    if (this.pickState === 'choose') {
      const options = this.neighbourIds(this.challengerId);
      return this.startMatchup(options[Math.floor(this.ctx.random() * options.length)]);
    }
    if (this.pickState === 'matchup') return this.startDuel();
  }

  // Sorteio rotativo (como drawInTurn), mas só entre quem pode desafiar.
  drawChallenger(candidates) {
    const present = this.ctx.state.presentTeams().map((t) => t.teamId).filter((id) => candidates.includes(id));
    const able = present.length > 0 ? present : candidates;
    let pool = able.filter((id) => this.turnPool.includes(id));
    if (pool.length === 0) {
      this.turnPool = this.teams().map((t) => t.teamId);
      pool = able;
    }
    const chosen = pool[Math.floor(this.ctx.random() * pool.length)];
    this.turnPool = this.turnPool.filter((id) => id !== chosen);
    return chosen;
  }

  nextDuel() {
    this.duel = null;
    this.defenderId = null;
    this.bets = new Map();
    const candidates = this.teams()
      .map((t) => t.teamId)
      .filter((id) => this.tileCount(id) > 0 && this.neighbourIds(id).length > 0);
    if (this.duelNumber >= this.maxDuels || candidates.length === 0) return this.finalReveal();

    this.duelNumber += 1;
    this.questionNumber = this.duelNumber;
    this.challengerId = this.drawChallenger(candidates);
    this.pickState = 'choose';
    this.setPhase(Phase.DUEL_PICK, this.pickData(), {
      inMs: this.config.challengeTimeoutSec * 1000,
      key: 'round:challenge',
      onExpire: () => this.expirePick(),
    });
  }

  pickData() {
    const data = {
      ...this.board(),
      state: this.pickState,
      challengerTeamId: this.challengerId,
      challengerName: this.nameOf(this.challengerId),
      neighbours: this.neighbourList(this.challengerId),
    };
    if (this.pickState === 'matchup') {
      Object.assign(data, {
        defenderTeamId: this.defenderId,
        defenderName: this.nameOf(this.defenderId),
        topic: this.topics[this.defenderId],
        // quem já tinha apostado quando ESTA fase foi anunciada (vazio, salvo se
        // foi re-anunciada por uma equipa ter saído); as apostas seguintes vêm por ANSWERED
        bettorIds: [...this.bets.keys()],
      });
    }
    return data;
  }

  // Volta a anunciar a fase atual com dados novos, SEM mexer no prazo.
  refresh(phaseData) {
    this.phaseData = phaseData;
    this.emitPhase({ restart: false });
  }

  onPick(teamId, pick) {
    if (pick.kind === 'challenge') return this.handleChallenge(teamId, pick.value);
    if (pick.kind === 'bet') return this.handleBet(teamId, pick.value);
    return super.onPick(teamId, pick);
  }

  handleChallenge(teamId, value) {
    if (this.phase !== Phase.DUEL_PICK || this.pickState !== 'choose') return { accepted: false, reason: 'fora_de_tempo' };
    if (teamId !== this.challengerId) return { accepted: false, reason: 'nao_es_o_escolhido' };
    if (!this.neighbourIds(teamId).includes(value)) return { accepted: false, reason: 'valor_invalido' };
    this.startMatchup(value);
    return { accepted: true };
  }

  startMatchup(defenderId) {
    this.defenderId = defenderId;
    this.pickState = 'matchup';
    this.bets = new Map();
    this.setPhase(Phase.DUEL_PICK, this.pickData(), {
      inMs: this.config.matchupSec * 1000,
      key: 'round:matchup',
      onExpire: () => this.startDuel(),
    });
  }

  handleBet(teamId, value) {
    if (this.phase !== Phase.DUEL_PICK || this.pickState !== 'matchup') return { accepted: false, reason: 'fora_de_tempo' };
    if (teamId === this.challengerId || teamId === this.defenderId) return { accepted: false, reason: 'nao_elegivel' };
    if (value !== this.challengerId && value !== this.defenderId) return { accepted: false, reason: 'valor_invalido' };
    if (this.bets.has(teamId)) return { accepted: false, reason: 'ja_respondeu' };
    this.bets.set(teamId, value);
    // SEM re-anunciar a fase: um phaseId novo faria o servidor recusar a aposta
    // de outra equipa que já vinha a caminho. Quem apostou segue por ANSWERED
    // (o cliente acumula em answeredTeamIds) e, ao religar, por actedTeamIds().
    const waiting = this.waitingFor(this.bets, (id) => id !== this.challengerId && id !== this.defenderId && !this.removed.has(id));
    this.ctx.emit(S2C.ANSWERED, { teamId, answeredCount: this.bets.size, eligibleCount: this.bets.size + waiting.length });
    return { accepted: true };
  }

  // ── duelo ──────────────────────────────────────────────────────────
  startDuel() {
    const topic = this.topics[this.defenderId];
    const clock = this.config.clockSec * 1000;
    this.pickState = null;
    this.duel = {
      challengerTeamId: this.challengerId,
      defenderTeamId: this.defenderId,
      topic,
      challengerTopic: this.topics[this.challengerId],
      pool: banks.pairs.filter((p) => p.category === topic),
      queue: [],
      activeTeamId: this.challengerId,
      clocks: { [this.challengerId]: clock, [this.defenderId]: clock },
      item: null,
      itemNumber: 0,
      last: null,
    };
    this.nextItem();
  }

  opponentOf(teamId) {
    return teamId === this.duel.challengerTeamId ? this.duel.defenderTeamId : this.duel.challengerTeamId;
  }

  nextItem() {
    const duel = this.duel;
    if (duel.queue.length === 0) {
      // tema esgotado: recicla (sem repetir logo o item que acabou de sair)
      const lastId = duel.item ? duel.item.id : null;
      duel.queue = this.shuffle(duel.pool);
      if (duel.queue.length > 1 && duel.queue[0].id === lastId) duel.queue.push(duel.queue.shift());
    }
    const pair = duel.queue.shift();
    const wrong = this.shuffle([...new Set(duel.pool.map((p) => p.right))].filter((right) => right !== pair.right)).slice(0, 3);
    duel.item = { id: pair.id, prompt: pair.left, options: this.shuffle([pair.right, ...wrong]), correctText: pair.right };
    duel.itemNumber += 1;
    duel.turnStartedAt = this.ctx.now();
    this.setPhase(Phase.DUEL, this.duelData(), {
      inMs: duel.clocks[duel.activeTeamId],
      key: 'round:duelClock',
      onExpire: () => {
        duel.clocks[duel.activeTeamId] = 0;
        this.endDuel(duel.activeTeamId);
      },
    });
  }

  duelData() {
    const duel = this.duel;
    return {
      ...this.board(),
      bettorIds: [...this.bets.keys()],
      duel: {
        challengerTeamId: duel.challengerTeamId,
        challengerName: this.nameOf(duel.challengerTeamId),
        defenderTeamId: duel.defenderTeamId,
        defenderName: this.nameOf(duel.defenderTeamId),
        topic: duel.topic,
        activeTeamId: duel.activeTeamId,
        clocks: { ...duel.clocks },
        item: { id: duel.item.id, prompt: duel.item.prompt, options: [...duel.item.options] },
        itemNumber: duel.itemNumber,
        last: duel.last,
        wrongPenaltySec: this.config.wrongPenaltySec,
      },
    };
  }

  onAnswer(teamId, value) {
    const duel = this.duel;
    if (this.phase !== Phase.DUEL || !duel) return { accepted: false, reason: 'fora_de_tempo' };
    if (teamId !== duel.activeTeamId) return { accepted: false, reason: 'nao_e_a_tua_vez' };
    if (!Number.isInteger(value) || value < 0 || value >= duel.item.options.length) {
      return { accepted: false, reason: 'valor_invalido' };
    }
    const correct = duel.item.options[value] === duel.item.correctText;
    const charge = this.ctx.now() - duel.turnStartedAt + (correct ? 0 : this.config.wrongPenaltySec * 1000);
    duel.clocks[teamId] = Math.max(0, duel.clocks[teamId] - charge);
    duel.last = { teamId, correct, correctText: duel.item.correctText };
    if (duel.clocks[teamId] <= 0) {
      this.endDuel(teamId);
    } else {
      if (correct) duel.activeTeamId = this.opponentOf(teamId);
      this.nextItem();
    }
    return { accepted: true, correct };
  }

  // Corte do anfitrião: perde quem tem menos tempo (empate → quem tinha a vez).
  cutDuel() {
    const duel = this.duel;
    const active = duel.activeTeamId;
    const other = this.opponentOf(active);
    duel.clocks[active] = Math.max(0, duel.clocks[active] - (this.ctx.now() - duel.turnStartedAt));
    this.endDuel(duel.clocks[other] < duel.clocks[active] ? other : active);
  }

  endDuel(loserId) {
    const duel = this.duel;
    if (!duel || this.phase !== Phase.DUEL) return;
    const winnerId = this.opponentOf(loserId);
    const conquered = [];
    this.tiles.forEach((owner, i) => {
      if (owner === loserId) {
        this.tiles[i] = winnerId;
        conquered.push(i);
      }
    });
    // como no formato da TV: o vencedor fica com o tema que NÃO se jogou
    const previousTopic = this.topics[winnerId];
    delete this.topics[loserId];
    if (duel.challengerTopic) this.topics[winnerId] = duel.challengerTopic;

    const betOn = Object.fromEntries(this.bets);
    const betWinners = [...this.bets.entries()].filter(([, on]) => on === winnerId).map(([id]) => id);
    for (const teamId of betWinners) {
      this.ctx.scoring.apply({ teamId, delta: this.config.betPoints, reason: 'theFloor:aposta' });
    }
    const perTeam = this.teams().map((team) => {
      const id = team.teamId;
      const inDuel = id === winnerId || id === loserId;
      const wonBet = betWinners.includes(id);
      return {
        teamId: id,
        answered: inDuel || this.bets.has(id),
        correct: id === winnerId || wonBet,
        delta: wonBet ? this.config.betPoints : 0,
      };
    });

    this.duel = null;
    this.lastResult = {
      winnerTeamId: winnerId,
      winnerName: this.nameOf(winnerId),
      loserTeamId: loserId,
      loserName: this.nameOf(loserId),
      tilesWon: conquered.length,
      tiles: conquered,
      topic: duel.topic,
      previousTopic: previousTopic || null,
      newTopic: this.topics[winnerId] || null,
      clocks: { ...duel.clocks },
      betOn,
      betWinners,
      betPoints: this.config.betPoints,
    };
    this.lastPerTeam = perTeam;
    this.setPhase(Phase.REVEAL, { ...this.board(), result: this.lastResult, perTeam });
  }

  finalReveal() {
    this.isFinal = true;
    this.pickState = null;
    const rows = this.teams().map((team) => ({ teamId: team.teamId, tiles: this.tileCount(team.teamId) }));
    const most = Math.max(0, ...rows.map((r) => r.tiles));
    const territory = rows
      .map((row) => {
        const biggest = most > 0 && row.tiles === most;
        const delta = row.tiles * this.config.tilePoints + (biggest ? this.config.biggestBonus : 0);
        if (delta > 0) this.ctx.scoring.apply({ teamId: row.teamId, delta, reason: 'theFloor:territorio' });
        return { ...row, delta, biggest };
      })
      .sort((a, b) => b.tiles - a.tiles);
    const perTeam = territory.map((row) => ({ teamId: row.teamId, answered: row.tiles > 0, correct: row.tiles > 0, delta: row.delta }));
    this.setPhase(Phase.REVEAL, {
      ...this.board(),
      final: true,
      territory,
      perTeam,
      tilePoints: this.config.tilePoints,
      biggestBonus: this.config.biggestBonus,
    });
  }

  // ── equipa removida a meio ─────────────────────────────────────────
  onTeamRemoved(teamId) {
    super.onTeamRemoved(teamId);
    if (this.finished || this.removed.has(teamId)) return;
    this.removed.add(teamId);
    this.tiles = this.tiles.map((owner) => (owner === teamId ? null : owner));
    delete this.topics[teamId];
    this.turnPool = this.turnPool.filter((id) => id !== teamId);
    this.bets.delete(teamId);
    for (const [bettor, on] of [...this.bets]) if (on === teamId) this.bets.delete(bettor);

    if (this.phase === Phase.INTRO) return this.refresh({ ...this.introData(), ...this.board() });

    if (this.phase === Phase.DUEL_PICK) {
      const involved = teamId === this.challengerId || teamId === this.defenderId;
      const stillPossible = !involved && this.neighbourIds(this.challengerId).length > 0;
      if (stillPossible) return this.refresh(this.pickData());
      // o desafio caiu: este duelo não conta, sorteia-se outro
      this.duelNumber -= 1;
      return this.nextDuel();
    }

    if (this.phase === Phase.DUEL && this.duel) {
      if (teamId === this.duel.challengerTeamId || teamId === this.duel.defenderTeamId) return this.endDuel(teamId);
      return this.refresh(this.duelData());
    }

    if (this.phase === Phase.REVEAL && !this.isFinal) {
      this.lastPerTeam = this.lastPerTeam.filter((p) => p.teamId !== teamId);
      return this.refresh({ ...this.board(), result: this.lastResult, perTeam: this.lastPerTeam });
    }
  }

  // ── leituras ───────────────────────────────────────────────────────
  actedTeamIds() {
    return this.phase === Phase.DUEL_PICK && this.pickState === 'matchup' ? [...this.bets.keys()] : [];
  }

  getPrivateFor(teamId) {
    const duelists = this.duel
      ? [this.duel.challengerTeamId, this.duel.defenderTeamId]
      : this.pickState === 'matchup'
        ? [this.challengerId, this.defenderId]
        : [];
    return {
      tiles: this.tileCount(teamId),
      inDuel: duelists.includes(teamId),
      isActive: !!this.duel && this.duel.activeTeamId === teamId,
      isChallenger: this.guard(Phase.DUEL_PICK, Phase.DUEL) && this.challengerId === teamId,
      bet: this.bets.get(teamId) || null,
    };
  }
}

module.exports = TheFloorRound;
