const { S2C } = require('./protocol');
const { Phase } = require('./Round');
const GameState = require('./GameState');
const TimerService = require('./TimerService');
const ShowRunner = require('./ShowRunner');
const { createScoring } = require('./scoring');
const { createDrawPool, categoryInfo } = require('../questions');
const QuestionHistory = require('../questions/history');
const MatchRecorder = require('../profiles/MatchRecorder');
const { isSound } = require('../players/sound');
const PRESENTER_LOOKS = require('../../../shared/presenters/looks.json');

const FastFingerRound = require('../rounds/FastFingerRound');
const OrderingRound = require('../rounds/OrderingRound');
const PointThiefRound = require('../rounds/PointThiefRound');
const HighStakesRound = require('../rounds/HighStakesRound');
const BombRound = require('../rounds/BombRound');
const ReflexRound = require('../rounds/ReflexRound');
const WheelRound = require('../rounds/WheelRound');
const DartRound = require('../rounds/DartRound');
const BatoteiroRound = require('../rounds/BatoteiroRound');
const MentiraColetivaRound = require('../rounds/MentiraColetivaRound');
const InterpreteRound = require('../rounds/InterpreteRound');
const CadeiaRound = require('../rounds/CadeiaRound');
const ChaoCaiRound = require('../rounds/ChaoCaiRound');
const CofreRound = require('../rounds/CofreRound');
const OQueEIstoRound = require('../rounds/OQueEIstoRound');
const SaltoRound = require('../rounds/SaltoRound');
const TheFloorRound = require('../rounds/TheFloorRound');
const FinalCountdownRound = require('../rounds/FinalCountdownRound');

// Registo de rondas — completo (17 classes; a Roleta está desligada na config).
const ROUND_CLASSES = {
  fastFinger: FastFingerRound,
  ordering: OrderingRound,
  pointThief: PointThiefRound,
  highStakes: HighStakesRound,
  dart: DartRound,
  batoteiro: BatoteiroRound,
  mentiraColetiva: MentiraColetivaRound,
  interprete: InterpreteRound,
  cadeia: CadeiaRound,
  bomb: BombRound,
  reflex: ReflexRound,
  wheel: WheelRound,
  chaoCai: ChaoCaiRound,
  cofre: CofreRound,
  oQueEIsto: OQueEIstoRound,
  salto: SaltoRound,
  theFloor: TheFloorRound,
  finalCountdown: FinalCountdownRound,
};

// Como se joga, escolhido no lobby. show e remote correm sozinhos (ShowRunner);
// remote é para quem está fora de casa e precisa de um URL público.
const PLAY_MODES = ['show', 'hosted', 'remote'];

// O orquestrador: um jogo por processo. Dono do estado, da ronda ativa e dos
// timers. Todos os inputs dos sockets passam por aqui já resolvidos para teamId.
class Game {
  constructor(io, gameConfig, { random = Math.random, timers = null, profiles = null, questionHistory = new QuestionHistory(), remoteAvailable = false, playMode = 'show' } = {}) {
    this.io = io;
    this.config = gameConfig;
    this.random = random;
    this.state = new GameState({ maxTeams: gameConfig.maxTeams });
    this.timers = timers || new TimerService({ onError: (err, key) => this.abortRound(err, key) });
    this.profiles = profiles; // ProfileStore, ou null = sem perfis nem recordes
    this.recorder = profiles && new MatchRecorder({ store: profiles, state: this.state, now: () => this.gameNow() });
    this.scoring = createScoring(this.state, { emit: (event, payload) => this._broadcast(event, payload) });
    this.questionHistory = questionHistory; // sem pasta = só dura até o servidor fechar
    this.draw = createDrawPool(this.state.usedQuestionIds, questionHistory);
    this.round = null;
    this.phase = 'lobby'; // lobby | round | intermission | ended
    this.remoteAvailable = remoteAvailable;
    this.defaultPlayMode = this._playModeError(playMode) ? 'show' : playMode;
    this.playMode = this.defaultPlayMode;
    this.paused = false;
    this.pausedBy = null; // { teamId, name } | null (o admin, ou não está em pausa)
    this.pauseActions = new Map(); // teamId -> hora da última pausa/retoma (cooldown)
    this.pausedAt = null;
    this.pausedTotalMs = 0;
    this.playedRounds = [];
    this.gameResult = null;
    this.enabledCategories = null; // null = todas; Set<nome> = só estas nas escolhas de tema
    this.presenterLook = PRESENTER_LOOKS.default; // visual do apresentador 3D; o reset não lhe mexe
    this.show = new ShowRunner(this); // modo espetáculo; parado = modo manual
  }

  setEnabledCategories(categories) {
    this.enabledCategories =
      Array.isArray(categories) && categories.length > 0 ? new Set(categories.map(String)) : null;
    this.syncAll();
  }

  _playModeError(mode) {
    if (!PLAY_MODES.includes(mode)) return 'modo_invalido';
    return mode === 'remote' && !this.remoteAvailable ? 'sem_url_publico' : null;
  }

  setPlayMode(mode) {
    const code = this.phase === 'lobby' ? this._playModeError(mode) : 'so_no_lobby';
    if (code) return { ok: false, code };
    this.playMode = mode;
    this.syncAll();
    return { ok: true };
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

  // Rondas com `disabled: true` na config ficam fora do catálogo (e por isso dos
  // seletores do admin e do anfitrião) e das listas do espetáculo.
  catalog() {
    return this.config.rounds.filter((r) => !r.disabled).map((r) => ({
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
    return this.stampNow() - this.pausedTotalMs;
  }

  // Emite para todos e deixa o registo do jogo ouvir.
  _broadcast(event, payload) {
    this.io.emit(event, payload);
    if (event === S2C.PHASE) this.show.onPhase();
    this._record((recorder) => recorder.onEvent(event, payload));
  }

  // Um erro nas estatísticas (ou o disco cheio) nunca pode estragar o jogo.
  _record(action) {
    if (!this.recorder) return null;
    try {
      return action(this.recorder);
    } catch (err) {
      console.error('🛑 erro no registo do jogo (o jogo continua):', err);
      return null;
    }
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
      wallNow: () => this.stampNow(),
      serverNow: () => this.wallNow(),
      enabledCategories: () => this.enabledCategories,
      emit: (event, payload) => this._broadcast(event, payload),
      emitToTeam: (teamId, event, payload) => {
        const team = this.state.getTeam(teamId);
        if (team && team.socketId) this.io.to(team.socketId).emit(event, payload);
        this._record((recorder) => recorder.onPrivateEvent(teamId, event));
      },
      endRound: (summary) => this.onRoundEnded(summary),
      endGame: (result) => this.endGame(result),
    };
  }

  // ── controlo de rondas ─────────────────────────────────────────────
  // Arranque manual (admin ou anfitrião). Durante um espetáculo é preciso pará-lo
  // antes. Quem arranca rondas à mão está, por definição, a jogar com anfitrião.
  startRound(roundType, options = {}) {
    if (this.show.running) return { ok: false, code: 'show_a_decorrer' };
    const result = this.launchRound(roundType, options);
    if (result.ok && (this.playMode !== 'hosted' || this.show.show)) this._goManual();
    return result;
  }

  _goManual() {
    this.playMode = 'hosted';
    this.show.clear(); // também um espetáculo já acabado
    this.syncAll();
  }

  launchRound(roundType, options = {}) {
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
    this._broadcast(S2C.ROUND_STARTED, {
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
    this._broadcast(S2C.ROUND_ENDED, { summary });
    this.show.onRoundEnded();
    this.syncAll();
  }

  // result: { winner, winners?, finalLeaderboard, endedBy? }. `winners` tem mais do que
  // uma equipa só em caso de empate; `winner` é sempre a primeira (ou null).
  endGame({ winner = null, winners = winner ? [winner] : [], ...rest }) {
    const result = { winner: winner || winners[0] || null, winners, ...rest };
    const highlights = this._record((recorder) => recorder.finish(winners.map((team) => team.teamId)));
    this._teardownRound();
    this.phase = 'ended';
    this.gameResult = { ...result, highlights }; // { awards, unlocks } | null
    this.show.onGameEnded();
    this.io.emit(S2C.GAME_ENDED, this.gameResult);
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

  // Modo espetáculo: os mesmos comandos para o admin e para o anfitrião-jogador.
  showAction(action, { preset, rounds, phaseId, index } = {}) {
    switch (action) {
      case 'startShow':
        return this.show.start({ preset, rounds });
      case 'playAgain':
        return this.show.playAgain();
      case 'skipPhase':
        return this.show.skipPhase(phaseId);
      case 'skipRound':
        return this.show.skipRound(index);
      case 'stopShow':
        if (!this.show.running) return { ok: false, code: 'sem_show' };
        this._goManual(); // a ronda em curso continua de onde está
        return { ok: true };
      default:
        return { ok: false, code: 'acao_invalida' };
    }
  }

  // Pausa pedida de um telemóvel. Quando o jogo anda sozinho qualquer equipa a
  // pode pedir ou levantar; com anfitrião, é dele.
  handlePause(teamId, paused) {
    const team = this.state.getTeam(teamId);
    if (!team) return { accepted: false, reason: 'sem_equipa' };
    if (this.playMode === 'hosted') {
      if (teamId !== this.state.hostTeamId) return { accepted: false, reason: 'nao_es_anfitriao' };
      if (!this.round) return { accepted: false, reason: 'sem_ronda' };
    } else if (!this.show.running) {
      return { accepted: false, reason: 'sem_show' };
    }
    if (paused === this.paused) return { accepted: true };
    const now = this.wallNow();
    if (now - (this.pauseActions.get(teamId) ?? -Infinity) < this.config.show.pauseCooldownMs) {
      return { accepted: false, reason: 'espera_um_pouco' };
    }
    this.pauseActions.set(teamId, now);
    if (paused) this.pause({ teamId, name: team.name });
    else this.resume();
    return { accepted: true };
  }

  wallNow() {
    return Date.now();
  }

  // Hora real para carimbar animações: parada na pausa, para que uma fase aberta
  // em pausa comece do zero quando se retoma.
  stampNow() {
    return this.pausedAt ?? this.wallNow();
  }

  pause(pausedBy = null) {
    if (this.paused) return;
    this.paused = true;
    this.pausedBy = pausedBy;
    this.pausedAt = this.wallNow();
    this.timers.pause();
    this.io.emit(S2C.GAME_PAUSED, { paused: true, pausedBy, pausedAt: this.pausedAt });
    this.show.publish();
  }

  resume() {
    if (!this.paused) return;
    this.round?.shiftClock(this.wallNow() - this.pausedAt);
    this._endPause();
    this.timers.resume();
    this.io.emit(S2C.GAME_PAUSED, { paused: false, pausedBy: null, pausedAt: null });
    // nunca re-anunciar a fase: o som e as falas da TV disparam em round:phase
    this.syncAll(); // deadlines mudaram com o resume
  }

  _endPause() {
    if (this.pausedAt !== null) this.pausedTotalMs += this.wallNow() - this.pausedAt;
    this.pausedAt = null;
    this.paused = false;
    this.pausedBy = null;
  }

  // Outra vez com as mesmas equipas: pontos a zero e perguntas novas.
  newGame() {
    this._record((recorder) => recorder.reset());
    this.state.resetScores();
    this.questionHistory.newGame();
    this.playedRounds = [];
    this.gameResult = null;
    this.broadcastTeams();
  }

  resetGame() {
    this._record((recorder) => recorder.reset());
    this.show.clear();
    this.timers.clearAll();
    this.timers.resume(); // reiniciar em pausa não pode deixar os timers congelados
    this.round = null;
    this.state.reset();
    this.questionHistory.newGame();
    this.phase = 'lobby';
    this.playMode = this.defaultPlayMode;
    this.pauseActions.clear();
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
  // payload.profileId = entrar com um perfil guardado; payload.saveProfile =
  // equipa nova que quer ficar guardada.
  handleJoin(payload, socket) {
    let request = payload;
    const alreadyIn = this.state.resolveSocket(socket.id); // duplo toque em "Entrar"
    const profile = (payload.profileId && this.profiles?.get(payload.profileId)) || null;
    if (!alreadyIn && payload.profileId) {
      if (!profile) return { ok: false, code: 'perfil_inexistente' };
      // o lugar deste perfil no jogo: a equipa dele, ou uma caída com o mesmo nome
      const seat = this.state.teamByProfile(profile.id) || this.state.teamByName(profile.name);
      if (seat?.connected) return { ok: false, code: 'perfil_em_uso' };
      request = {
        name: profile.name,
        teamId: seat?.teamId,
        character: payload.character || profile.character,
        soundId: payload.soundId || profile.soundId,
        avatar: payload.avatar,
      };
    } else if (!alreadyIn && payload.saveProfile && this.profiles?.findByName(payload.name)) {
      return { ok: false, code: 'perfil_existe' };
    }

    const result = this.state.joinOrResume(request, socket.id);
    if (!result.ok) return result;
    if (!alreadyIn && profile) this._useProfile(result.team, profile, payload);
    else if (!alreadyIn && payload.saveProfile) this.saveProfile(result.team.teamId);
    if (result.replacedSocketId) {
      this.io.to(result.replacedSocketId).emit(S2C.SESSION_REPLACED, {});
    }
    this.state.ensureHost();
    this.broadcastTeams();
    return result;
  }

  _useProfile(team, profile, { character, avatar, soundId }) {
    team.profileId = profile.id;
    // o que escolheu de novo ao entrar fica no perfil (já validado pelo estado)
    this._updateProfile(profile, {
      character: character ? team.character : null,
      avatar: avatar ? this.state.getAvatar(team.teamId) : null,
      // o que PEDIU: se hoje estava ocupado, continua a ser o preferido dele
      soundId: isSound(soundId) ? soundId : null,
    });
    const saved = avatar ? null : this.profiles.avatar(profile.id);
    if (saved) this.state.setAvatar(team.teamId, `data:${saved.mime};base64,${saved.buffer.toString('base64')}`);
  }

  _updateProfile(profile, changes) {
    if (!Object.values(changes).some(Boolean)) return;
    try {
      this.profiles.update(profile.id, changes);
    } catch (err) {
      console.error('🛑 não foi possível guardar o perfil (o jogo continua):', err);
    }
  }

  // Trocar de som no lobby. Aceite ou não, todos ficam a ver o que está ocupado.
  setTeamSound(teamId, soundId) {
    if (!teamId) return { ok: false, code: 'sem_equipa' };
    const result = this.phase === 'lobby' ? this.state.setSound(teamId, soundId) : { ok: false, code: 'so_no_lobby' };
    const profile = result.ok && this.profiles?.get(this.state.getTeam(teamId).profileId);
    if (profile) this._updateProfile(profile, { soundId });
    this.broadcastTeams();
    return result;
  }

  // Guarda uma equipa em jogo como perfil novo — ao entrar ou já no fim.
  saveProfile(teamId) {
    const team = this.state.getTeam(teamId);
    if (!team || !this.profiles) return { ok: false, code: 'sem_equipa' };
    if (team.profileId) return { ok: true, profileId: team.profileId };
    try {
      const result = this.profiles.create({
        name: team.name,
        character: team.character,
        soundId: team.soundId,
        avatar: this.state.getAvatar(teamId),
      });
      if (!result.ok) return result;
      team.profileId = result.profile.id;
    } catch (err) {
      console.error('🛑 não foi possível guardar o perfil (o jogo continua):', err);
      return { ok: false, code: 'erro_ao_guardar' };
    }
    this._record((recorder) => recorder.onProfileLinked());
    this.broadcastTeams();
    this.io.emit(S2C.PROFILES_CHANGED, {});
    return { ok: true, profileId: team.profileId };
  }

  renameProfile(profileId, name) {
    const result = this.profiles?.rename(profileId, name) || { ok: false, code: 'perfil_inexistente' };
    if (!result.ok) return result;
    const team = this.state.teamByProfile(profileId);
    if (team) team.name = result.profile.name;
    this.broadcastTeams();
    this.io.emit(S2C.PROFILES_CHANGED, {});
    return result;
  }

  deleteProfile(profileId) {
    const team = this.state.teamByProfile(profileId);
    if (team) team.profileId = null; // continua a jogar, como convidado
    this.profiles?.remove(profileId);
    this.broadcastTeams();
    this.io.emit(S2C.PROFILES_CHANGED, {});
  }

  // Ações de anfitrião-jogador: subconjunto SEGURO do admin (sem PIN) para o
  // jogo funcionar remotamente sem ninguém na página de admin. A 1.ª equipa a
  // entrar conduz: avança fases (next) e escolhe/arranca rondas. Nunca expõe
  // ajustes de pontos, remoção de equipas, reset ou filtros de temas. Conduz
  // também o modo espetáculo. A pausa não passa por aqui: ver handlePause.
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
    const result = action === 'setPlayMode' ? this.setPlayMode(payload.mode) : this.showAction(action, payload);
    return result.ok ? { accepted: true } : { accepted: false, reason: result.code };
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
      serverTime: this.wallNow(),
      game: {
        phase: this.phase,
        playMode: this.playMode,
        remoteAvailable: this.remoteAvailable,
        paused: this.paused,
        pausedBy: this.pausedBy,
        pausedAt: this.pausedAt, // hora real da pausa: durante ela, é o "agora" das animações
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
      show: this.show.snapshot(), // null = modo manual
      showPresets: this.show.presets(),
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
