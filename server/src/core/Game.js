const { S2C } = require('./protocol');
const { Phase } = require('./Round');
const GameState = require('./GameState');
const TimerService = require('./TimerService');
const { createScoring } = require('./scoring');
const { createDrawPool, categoryInfo } = require('../questions');
const PRESENTER_LOOKS = require('../../../shared/presenters/looks.json');

const FastFingerRound = require('../rounds/FastFingerRound');
const OrderingRound = require('../rounds/OrderingRound');
const MemoryRound = require('../rounds/MemoryRound');
const StreakRound = require('../rounds/StreakRound');
const PointThiefRound = require('../rounds/PointThiefRound');
const BuzzQueueRound = require('../rounds/BuzzQueueRound');
const HighStakesRound = require('../rounds/HighStakesRound');
const BombRound = require('../rounds/BombRound');
const ReflexRound = require('../rounds/ReflexRound');
const WheelRound = require('../rounds/WheelRound');
const DartRound = require('../rounds/DartRound');
const BatoteiroRound = require('../rounds/BatoteiroRound');
const InterpreteRound = require('../rounds/InterpreteRound');
const ConfiancaRound = require('../rounds/ConfiancaRound');
const CadeiaRound = require('../rounds/CadeiaRound');
const FinalCountdownRound = require('../rounds/FinalCountdownRound');

// Registo de rondas — completo (16 rondas).
const ROUND_CLASSES = {
  fastFinger: FastFingerRound,
  ordering: OrderingRound,
  memory: MemoryRound,
  streak: StreakRound,
  pointThief: PointThiefRound,
  buzzQueue: BuzzQueueRound,
  highStakes: HighStakesRound,
  dart: DartRound,
  batoteiro: BatoteiroRound,
  interprete: InterpreteRound,
  confianca: ConfiancaRound,
  cadeia: CadeiaRound,
  bomb: BombRound,
  reflex: ReflexRound,
  wheel: WheelRound,
  finalCountdown: FinalCountdownRound,
};

// O orquestrador: um jogo por processo. Dono do estado, da ronda ativa e dos
// timers. Todos os inputs dos sockets passam por aqui já resolvidos para teamId.
class Game {
  constructor(io, gameConfig, { random = Math.random, timers = null } = {}) {
    this.io = io;
    this.config = gameConfig;
    this.random = random;
    this.state = new GameState({ maxTeams: gameConfig.maxTeams });
    this.timers = timers || new TimerService({ onError: (err, key) => this.abortRound(err, key) });
    this.scoring = createScoring(this.state, io);
    this.draw = createDrawPool(this.state.usedQuestionIds);
    this.round = null;
    this.phase = 'lobby'; // lobby | round | intermission | ended
    this.paused = false;
    this.pausedAt = null;
    this.pausedTotalMs = 0;
    this.playedRounds = [];
    this.gameResult = null;
    this.enabledCategories = null; // null = todas; Set<nome> = só estas nas escolhas de tema
    this.presenterLook = PRESENTER_LOOKS.default; // visual do apresentador 3D; o reset não lhe mexe
  }

  setEnabledCategories(categories) {
    this.enabledCategories =
      Array.isArray(categories) && categories.length > 0 ? new Set(categories.map(String)) : null;
    this.syncAll();
  }

  setPresenterLook(look) {
    if (this.phase !== 'lobby') return { ok: false, code: 'so_no_lobby' };
    if (!PRESENTER_LOOKS.looks.includes(look)) return { ok: false, code: 'visual_invalido' };
    this.presenterLook = look;
    this.syncAll();
    return { ok: true };
  }

  // temas para o painel do admin: todas as categorias escolhíveis + estado
  themes() {
    return categoryInfo().map((info) => ({
      ...info,
      enabled: !this.enabledCategories || this.enabledCategories.has(info.category),
    }));
  }

  catalog() {
    return this.config.rounds.map((r) => ({
      type: r.type,
      name: r.name,
      tagline: r.tagline,
      rules: r.rules,
      pointsInfo: r.pointsInfo || [],
      implemented: !!ROUND_CLASSES[r.type],
      played: this.playedRounds.includes(r.type),
    }));
  }

  // Relógio de JOGO: para durante a pausa, para que o tempo parado não conte
  // como demora a responder. Os deadlines continuam em hora real (TimerService).
  gameNow() {
    return (this.pausedAt ?? Date.now()) - this.pausedTotalMs;
  }

  _roundCtx() {
    return {
      config: this.config,
      state: this.state,
      timers: this.timers,
      scoring: this.scoring,
      draw: this.draw,
      random: this.random,
      now: () => this.gameNow(),
      wallNow: () => Date.now(),
      enabledCategories: () => this.enabledCategories,
      emit: (event, payload) => this.io.emit(event, payload),
      emitToTeam: (teamId, event, payload) => {
        const team = this.state.getTeam(teamId);
        if (team && team.socketId) this.io.to(team.socketId).emit(event, payload);
      },
      endRound: (summary) => this.onRoundEnded(summary),
      endGame: (result) => this.endGame(result),
    };
  }

  // ── controlo de rondas ─────────────────────────────────────────────
  startRound(roundType, options = {}) {
    let roundCfg = this.config.rounds.find((r) => r.type === roundType);
    const RoundClass = ROUND_CLASSES[roundType];
    if (!roundCfg || !RoundClass) return { ok: false, code: 'ronda_invalida' };
    if (this.state.teams.size === 0) return { ok: false, code: 'sem_equipas' };

    // opções do anfitrião (whitelist — nunca merge cego do que vem da rede):
    // Palavras Proibidas: nº de perguntas à escolha (default = nº de equipas)
    if (roundType === 'interprete' && Number.isInteger(options?.questionCount)) {
      const chosen = Math.max(1, Math.min(16, options.questionCount));
      roundCfg = { ...roundCfg, questionCountChosen: chosen };
    }

    if (this.round) this._teardownRound();
    this.phase = 'round';
    this.gameResult = null;
    this.round = new RoundClass(this._roundCtx(), roundCfg);
    this.io.emit(S2C.ROUND_STARTED, {
      type: roundType,
      name: roundCfg.name,
      tagline: roundCfg.tagline,
      rules: roundCfg.rules,
    });
    this.round.onStart();
    this.syncAll();
    return { ok: true };
  }

  _teardownRound() {
    if (!this.round) return;
    this.playedRounds.push(this.round.type);
    this.round.onEnd();
    this.timers.clearPrefix('round:');
    this.round = null;
  }

  // Um timer rebentou: sem ele a ronda nunca mais avançava e o jogo ficava
  // encravado. Fecha-se a ronda; pontos e equipas ficam intactos.
  abortRound(err, source) {
    console.error(`🛑 ronda ${this.round?.type} abortada (${source}):`, err);
    if (this.round) this.onRoundEnded(this.round.getSummary());
  }

  onRoundEnded(summary) {
    this._teardownRound();
    this.phase = 'intermission';
    this.io.emit(S2C.ROUND_ENDED, { summary });
    this.syncAll();
  }

  endGame(result) {
    this._teardownRound();
    this.phase = 'ended';
    this.gameResult = result;
    this.io.emit(S2C.GAME_ENDED, result);
    this.syncAll();
  }

  // ── comandos de admin ──────────────────────────────────────────────
  // phaseId (opcional): a fase que o anfitrião estava a ver. Um duplo toque
  // não pode saltar também a fase seguinte.
  adminNext(phaseId) {
    if (!this.round || this._isStale(phaseId)) return;
    if (this.round.phase === Phase.SCOREBOARD) {
      this.onRoundEnded(this.round.getSummary());
      return;
    }
    this.round.onAdminNext();
  }

  adminReveal() {
    if (this.round) this.round.onAdminReveal();
  }

  adminSkip() {
    if (this.round) this.round.onAdminSkip();
  }

  adminEndRound() {
    if (this.round) this.onRoundEnded(this.round.getSummary());
  }

  pause() {
    if (this.paused) return;
    this.paused = true;
    this.pausedAt = Date.now();
    this.timers.pause();
    this.io.emit(S2C.GAME_PAUSED, { paused: true });
  }

  resume() {
    if (!this.paused) return;
    this._endPause();
    this.timers.resume();
    this.io.emit(S2C.GAME_PAUSED, { paused: false });
    this.syncAll(); // deadlines mudaram com o resume
  }

  _endPause() {
    if (this.pausedAt !== null) this.pausedTotalMs += Date.now() - this.pausedAt;
    this.pausedAt = null;
    this.paused = false;
  }

  resetGame() {
    this.timers.clearAll();
    this.timers.resume(); // reiniciar em pausa não pode deixar os timers congelados
    this.round = null;
    this.state.reset();
    this.phase = 'lobby';
    this._endPause();
    this.playedRounds = [];
    this.gameResult = null;
    this.enabledCategories = null;
    this.io.emit(S2C.GAME_RESET, {});
    this.syncAll();
  }

  adjustScore(teamId, delta) {
    this.scoring.apply({ teamId, delta, reason: 'admin:ajuste' });
    this.broadcastTeams();
  }

  removeTeam(teamId) {
    if (this.round) this.round.onTeamRemoved(teamId);
    const team = this.state.getTeam(teamId);
    if (team && team.socketId) this.io.to(team.socketId).emit(S2C.SESSION_REPLACED, {});
    this.state.removeTeam(teamId);
    this.state.ensureHost();
    this.broadcastTeams();
  }

  // ── inputs de jogadores ────────────────────────────────────────────
  handleJoin(payload, socket) {
    const result = this.state.joinOrResume(payload, socket.id);
    if (!result.ok) return result;
    if (result.replacedSocketId) {
      this.io.to(result.replacedSocketId).emit(S2C.SESSION_REPLACED, {});
    }
    this.state.ensureHost();
    this.broadcastTeams();
    return result;
  }

  // Ações de anfitrião-jogador: subconjunto SEGURO do admin (sem PIN) para o
  // jogo funcionar remotamente sem ninguém na página de admin. A 1.ª equipa a
  // entrar conduz: avança fases (next) e escolhe/arranca rondas. Nunca expõe
  // ajustes de pontos, remoção de equipas, reset ou filtros de temas.
  handleHostAction(teamId, action, payload = {}) {
    if (!teamId || teamId !== this.state.hostTeamId) {
      return { accepted: false, reason: 'nao_es_anfitriao' };
    }
    if (action === 'next') {
      if (!this.round) return { accepted: false, reason: 'sem_ronda' };
      if (this._isStale(payload.phaseId)) return { accepted: false, reason: 'fase_ultrapassada' };
      this.adminNext();
      return { accepted: true };
    }
    if (action === 'startRound') {
      // só fora de ronda (lobby/intermission/ended) — o anfitrião não pode
      // matar uma ronda a decorrer, isso fica para o admin com PIN
      if (this.round) return { accepted: false, reason: 'ronda_a_decorrer' };
      const result = this.startRound(String(payload.roundType || ''));
      return result.ok ? { accepted: true } : { accepted: false, reason: result.code };
    }
    return { accepted: false, reason: 'acao_invalida' };
  }

  // O cliente reagiu a uma fase que já passou? (sem phaseId não há como saber)
  _isStale(phaseId) {
    return Number.isInteger(phaseId) && !!this.round && phaseId !== this.round.phaseId;
  }

  _roundInput(phaseId, apply) {
    if (!this.round) return { accepted: false, reason: 'sem_ronda' };
    if (this.paused) return { accepted: false, reason: 'em_pausa' };
    if (this._isStale(phaseId)) return { accepted: false, reason: 'fase_ultrapassada' };
    return apply(this.round);
  }

  handleAnswer(teamId, value, phaseId) {
    return this._roundInput(phaseId, (round) => round.onAnswer(teamId, value));
  }

  handleBuzz(teamId, phaseId) {
    return this._roundInput(phaseId, (round) => round.onBuzz(teamId));
  }

  handlePick(teamId, pick, phaseId) {
    return this._roundInput(phaseId, (round) => round.onPick(teamId, pick));
  }

  handleDisplayEvent(name, payload) {
    if (this.round && !this.paused) this.round.onDisplayEvent(name, payload);
  }

  handleDisconnect(socketId) {
    const teamId = this.state.markDisconnected(socketId);
    if (teamId) {
      this.state.ensureHost();
      this.broadcastTeams();
    }
  }

  // ── snapshots / broadcast ──────────────────────────────────────────
  broadcastTeams() {
    this.io.emit(S2C.TEAMS, {
      teams: this.state.publicTeams(),
      hostTeamId: this.state.hostTeamId,
    });
  }

  snapshotFor(role, teamId = null) {
    const snapshot = {
      role,
      serverTime: Date.now(),
      game: {
        phase: this.phase,
        paused: this.paused,
        maxTeams: this.config.maxTeams,
        playedRounds: this.playedRounds,
        result: this.gameResult,
        hostTeamId: this.state.hostTeamId,
        presenterLook: this.presenterLook,
      },
      teams: this.state.publicTeams(),
      round: this.round ? { ...this.round.getSnapshot(), ...this.round.getResyncState() } : null,
      you: teamId
        ? { teamId, ...(this.round ? this.round.getPrivateFor(teamId) : {}) }
        : null,
      // o catálogo vai a todos: o anfitrião-jogador escolhe a ronda no telemóvel
      catalog: this.catalog(),
    };
    if (role === 'admin') snapshot.themes = this.themes();
    return snapshot;
  }

  syncSocket(socket) {
    const role = socket.data.role || 'player';
    const teamId = this.state.resolveSocket(socket.id);
    socket.emit(S2C.SYNC, this.snapshotFor(role, teamId));
  }

  syncAll() {
    for (const [, socket] of this.io.sockets.sockets) {
      this.syncSocket(socket);
    }
  }
}

module.exports = Game;
module.exports.ROUND_CLASSES = ROUND_CLASSES;
