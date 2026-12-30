const { S2C } = require('./protocol');
const { Phase } = require('./Round');

// O realizador automático: com um espetáculo a correr, faz o que o anfitrião
// faria — avança as fases que esperam por alguém e arranca a ronda seguinte.
//
// As rondas não sabem que isto existe. A regra é uma só: uma fase SEM nenhum timer
// 'round:' está à espera de um humano; fica no ar o tempo de config.show.dwell e
// avança pelo mesmo caminho do botão "Avançar" (game.adminNext). As fases com
// timers próprios (perguntas, escolhas, votos) resolvem-se sozinhas.
//
// Três timers, todos no TimerService (param na pausa, morrem no reset):
//   show:check    corre logo a seguir a cada fase — as rondas podem armar timers
//                 DEPOIS de a anunciarem, por isso não se decide no próprio evento
//   show:advance  o avanço marcado; é o prazo que os ecrãs mostram
//   show:stuck    a mesma fase há demasiado tempo, com ou sem timers
// e um cão de guarda periódico (show:watchdog) que apanha fases que perderam o timer.
const CHECK = 'show:check';
const ADVANCE = 'show:advance';
const STUCK = 'show:stuck';
const WATCHDOG = 'show:watchdog';
const FINALE = 'finalCountdown';

class ShowRunner {
  constructor(game) {
    this.game = game;
    this.config = game.config.show;
    this.show = null; // { status: 'running'|'ended', preset, playlist: [type], index }
    this.advanceMs = 0;
    this.published = null;
  }

  get timers() {
    return this.game.timers;
  }

  get running() {
    return this.show?.status === 'running';
  }

  // ── comandos ───────────────────────────────────────────────────────
  // preset: id de config.show.presets, ou 'custom' com `rounds`: [type]
  start({ preset, rounds } = {}) {
    if (this.running) return { ok: false, code: 'show_a_decorrer' };
    if (this.game.round) return { ok: false, code: 'ronda_a_decorrer' };
    if (this.game.playMode === 'hosted') return { ok: false, code: 'modo_com_anfitriao' };
    if (this.game.state.teams.size === 0) return { ok: false, code: 'sem_equipas' };
    const playlist = preset === 'custom' ? this._customPlaylist(rounds) : this._presetPlaylist(preset);
    if (!playlist) return { ok: false, code: 'lista_invalida' };
    if (this.game.phase === 'ended') this.game.newGame();
    return this._run(preset, playlist);
  }

  playAgain() {
    if (this.show?.status !== 'ended') return { ok: false, code: 'jogo_nao_acabou' };
    if (this.game.state.teams.size === 0) return { ok: false, code: 'sem_equipas' };
    this.game.newGame();
    return this._run(this.show.preset, this.show.playlist);
  }

  // phaseId: a fase que quem carregou estava a ver (0 = nenhuma ronda no ar) —
  // um duplo toque não pode saltar também a fase seguinte.
  skipPhase(phaseId) {
    if (!this.running) return { ok: false, code: 'sem_show' };
    if (Number.isInteger(phaseId) && phaseId !== (this.game.round?.phaseId ?? 0)) {
      return { ok: false, code: 'fase_ultrapassada' };
    }
    if (this.game.round) this._push();
    else this._launch(this.show.index + 1);
    return { ok: true };
  }

  // index: a ronda da lista que quem carregou queria saltar (as fases mudam
  // depressa demais para se comparar o phaseId).
  skipRound(index) {
    if (!this.running) return { ok: false, code: 'sem_show' };
    if (!this.game.round) return { ok: false, code: 'sem_ronda' };
    if (Number.isInteger(index) && index !== this.show.index) return { ok: false, code: 'fase_ultrapassada' };
    this.game.adminEndRound();
    return { ok: true };
  }

  clear() {
    this.show = null;
    this.published = null;
    this.timers.clearPrefix('show:');
  }

  // ── listas ─────────────────────────────────────────────────────────
  _presetPlaylist(id) {
    const preset = this.config.presets.find((p) => p.id === id);
    if (!preset) return null;
    if (preset.rounds !== 'all') return preset.rounds.filter((type) => this._playable().includes(type));
    return this._customPlaylist(this._playable());
  }

  // As rondas em jogo: as da config sem as desligadas (`disabled: true` em gameConfig.js).
  // É o que os presets e o catálogo (Game.catalog) oferecem.
  _playable() {
    return this.game.config.rounds.filter((r) => !r.disabled).map((r) => r.type);
  }

  // Vem da rede: só rondas que existem, sem repetições, com a final no fim. Uma ronda
  // desligada não é oferecida em lado nenhum, mas pedida pelo nome ainda arranca
  // (ensaios de palco e testes da Roleta).
  _customPlaylist(rounds) {
    if (!Array.isArray(rounds)) return null;
    const known = this.game.config.rounds.map((r) => r.type);
    const playlist = [...new Set(rounds)].filter((type) => type !== FINALE && known.includes(type));
    return playlist.length > 0 ? [...playlist, FINALE] : null;
  }

  // ── o que o Game nos conta ─────────────────────────────────────────
  onPhase() {
    if (!this.running) return;
    this.timers.clear(ADVANCE);
    this.timers.set(CHECK, 0, () => this._check());
    this.timers.set(STUCK, this.config.stuckMs, () => this._forceAhead());
  }

  onRoundEnded() {
    if (!this.running) return;
    this._clearPhaseTimers();
    if (this.show.index + 1 < this.show.playlist.length) this._check();
    else this.game.endGame(this._resultByScore()); // a final foi saltada ou rebentou
  }

  onGameEnded() {
    if (!this.running) return;
    this.timers.clearPrefix('show:');
    this.show.status = 'ended';
  }

  // ── motor ──────────────────────────────────────────────────────────
  _run(preset, playlist) {
    this.show = { status: 'running', preset, playlist, index: -1 };
    if (this.game.paused) this.game.resume();
    this.timers.every(WATCHDOG, this.config.watchdogMs, () => {
      if (!this.timers.has(ADVANCE) && !this.timers.has(CHECK)) this._check();
    });
    return this._launch(0);
  }

  _launch(index) {
    this._clearPhaseTimers();
    this.show.index = index;
    const result = this.game.launchRound(this.show.playlist[index]);
    if (!result.ok) {
      this.clear(); // já não há equipas: não há jogo para continuar
      this.game.syncAll();
    }
    return result;
  }

  _clearPhaseTimers() {
    [ADVANCE, CHECK, STUCK].forEach((key) => this.timers.clear(key));
  }

  // Marca o avanço, se o que está no ar estiver à espera de alguém.
  _check() {
    if (!this.running) return;
    const { round, phase } = this.game;
    if (phase === 'intermission') {
      this._arm(this._standingsMs(), () => this._launch(this.show.index + 1));
    } else if (round && !this.timers.hasPrefix('round:')) {
      this._arm(this._dwellFor(round), () => this._forceAhead());
    }
    this.publish();
  }

  _arm(ms, fn) {
    this.advanceMs = ms;
    this.timers.set(ADVANCE, ms, fn);
  }

  // Quanto demora o apresentador nesta fase: nunca se avança a meio da frase dele.
  _voiceMs(round) {
    const { voice } = this.config;
    if (!voice) return 0;
    if (round.phase === Phase.INTRO) {
      const opening = this.show.index === 0 ? voice.openingMs : 0;
      return voice.leadMs + opening + voice.rulesMs[round.type] + voice.marginMs;
    }
    if (round.phase === Phase.SCOREBOARD) {
      return voice.outroLeadMs + voice.outroMs[round.type] + voice.roundBestMs + voice.outroMarginMs;
    }
    return 0;
  }

  // A classificação revela-se equipa a equipa: com mais equipas, mais tempo.
  _standingsMs() {
    const { baseMs, perTeamMs } = this.config.dwell.intermission;
    return baseMs + perTeamMs * this.game.state.teams.size;
  }

  _dwellFor(round) {
    return Math.max(this._stageMs(round), this._voiceMs(round) || 0);
  }

  // Quanto demora a ler as regras no ecrã, a ver a animação ou a olhar para o placar.
  _stageMs(round) {
    const { dwell, rounds, revealBeatMs } = this.config;
    const value = rounds[round.type]?.[round.phase] ?? dwell[round.phase] ?? dwell.default;
    if (typeof value === 'object') {
      const chars = (round.phaseData.rules || []).join(' ').length;
      return Math.min(value.maxMs, Math.max(value.minMs, value.baseMs + chars * value.perCharMs));
    }
    return round.phaseData.revealMs ? Math.max(value, round.phaseData.revealMs + revealBeatMs) : value;
  }

  // Avança a fase atual pelos caminhos do anfitrião, do mais suave ao mais bruto:
  // Avançar, Saltar, Revelar e, por fim, o prazo da própria fase a acabar já.
  _push() {
    const { game, timers } = this;
    const { round } = game;
    const { phaseId } = round;
    const moved = () => game.round !== round || round.phaseId !== phaseId;
    for (const step of ['adminNext', 'adminSkip', 'adminReveal']) {
      game[step]();
      if (moved()) return true;
    }
    for (let key = timers.nextKey('round:'); key; key = timers.nextKey('round:')) {
      timers.fire(key);
      if (moved()) return true;
    }
    return false;
  }

  // Para o relógio, não para pessoas: se nem assim a fase mudar, fecha a ronda.
  _forceAhead() {
    if (this.running && this.game.round && !this._push()) this.game.adminEndRound();
  }

  _resultByScore() {
    const finalLeaderboard = this.game.state.leaderboard();
    const winners = finalLeaderboard.filter((team) => team.score === finalLeaderboard[0].score);
    return { winners, finalLeaderboard };
  }

  // ── leituras ───────────────────────────────────────────────────────
  _entry(type) {
    const cfg = this.game.config.rounds.find((r) => r.type === type);
    return cfg ? { type, name: cfg.name } : null;
  }

  presets() {
    return this.config.presets.map((p) => ({
      id: p.id,
      name: p.name,
      minutes: p.minutes,
      rounds: this._presetPlaylist(p.id).map((type) => this._entry(type)),
    }));
  }

  // null = modo manual. autoAdvance = null quando a fase tem prazo próprio
  // (round.deadline); em pausa, deadline é null e remainingMs é o que falta.
  snapshot() {
    if (!this.show) return null;
    const { status, preset, playlist, index } = this.show;
    const remainingMs = this.timers.remaining(ADVANCE);
    return {
      running: this.running,
      status,
      preset,
      playlist: playlist.map((type) => this._entry(type)),
      index,
      next: this._entry(playlist[index + 1]),
      autoAdvance:
        remainingMs === null
          ? null
          : {
              deadline: this.timers.paused ? null : this.timers.deadline(ADVANCE),
              durationMs: this.advanceMs,
              remainingMs: this.timers.paused ? remainingMs : null,
            },
    };
  }

  // Só quando muda: entre fases com prazo próprio não há nada de novo a dizer.
  publish() {
    const show = this.snapshot();
    const json = JSON.stringify(show);
    if (json === this.published) return;
    this.published = json;
    this.game.io.emit(S2C.SHOW, { show });
  }
}

module.exports = ShowRunner;
