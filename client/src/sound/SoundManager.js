// Som do jogo — por omissão SINTETIZADO com Web Audio (sem ficheiros, funciona
// offline). Cada cue pode ser SUBSTITUÍDO por um mp3 em /media/sons/ui/<nome>.mp3
// (ver o README dessa pasta) — se o ficheiro existir, toca-o; senão usa o synth.
// Vive só na TV (Display). Precisa de um gesto do utilizador para arrancar
// (política de autoplay): o SoundGate trata disso.

import { createNameSpeaker } from './nameSpeaker';
import { createPausableTimers } from './pausableTimers';

// cue → nome do ficheiro opcional em /media/sons/ui/
const CUE_FILES = {
  buzz: 'buzz',
  lockin: 'lockin',
  correct: 'correct',
  wrong: 'wrong',
  tick: 'tick',
  tickUrgent: 'tick-urgent',
  reveal: 'reveal',
  explosion: 'explosion',
  bombPass: 'bomb-pass',
  steal: 'steal',
  wheel: 'wheel',
  eliminated: 'eliminated',
  victory: 'victory',
  roundStart: 'round-start',
  countdown: 'countdown',
  drain: 'drain',
  // movimentos das personagens e dos cenários (ver stageCues.js)
  fall: 'fall',
  steps: 'steps',
  rumble: 'rumble',
  plank: 'plank',
  splash: 'splash',
  whoosh: 'whoosh',
  jump: 'jump',
  thud: 'thud',
  clank: 'clank',
  snap: 'snap',
  lever: 'lever',
  pop: 'pop',
  // música de anúncio por ronda (toca no INTRO, fade-out no 3…2…1)
  'round-fastFinger': 'round-fastFinger',
  'round-ordering': 'round-ordering',
  'round-chaoCai': 'round-chaoCai',
  'round-salto': 'round-salto',
  'round-oQueEIsto': 'round-oQueEIsto',
  'round-theFloor': 'round-theFloor',
  'round-wheel': 'round-wheel',
  'round-highStakes': 'round-highStakes',
  'round-dart': 'round-dart',
  'round-bomb': 'round-bomb',
  'round-reflex': 'round-reflex',
  'round-pointThief': 'round-pointThief',
  'round-finalCountdown': 'round-finalCountdown',
  'round-batoteiro': 'round-batoteiro',
  'round-interprete': 'round-interprete',
  'round-cadeia': 'round-cadeia',
  // campainha de cada equipa, por colorId
  ...Object.fromEntries(Array.from({ length: 8 }, (_, i) => [`bell-${i}`, `campainha-${i}`])),
};

const UI = '/media/sons/ui';
// a gravação humana ganha à voz gerada (scripts/gerar-voz.py)
const VOICE_DIRS = ['/media/sons/voz', '/media/sons/voz/tts'];

// volume de cada canal; a música baixa enquanto o apresentador fala
const LEVELS = { music: 0.7, bed: 0.3, sfx: 0.35, files: 0.8, voice: 1 };
const DUCK = { music: 0.18, bed: 0.3, sfx: 0.6, files: 0.6, voice: 1 }; // × LEVELS
const PREFS_KEY = 'quiz:som';

const loadPrefs = () => {
  try {
    return { voice: true, bed: true, ...JSON.parse(localStorage.getItem(PREFS_KEY) || '{}') };
  } catch {
    return { voice: true, bed: true };
  }
};

class SoundManager {
  constructor() {
    this.ctx = null;
    this.enabled = false;
    this.files = new Map(); // cue -> url de mp3 confirmado
    this.lastPlayed = new Map(); // cue -> instante
    this.bus = {}; // canal -> GainNode
    this.prefs = loadPrefs(); // { voice, bed } — botões no canto da TV
    this.missingVoice = new Set(); // urls de falas que não existem
    this.bedBuffers = new Map(); // nome -> Promise<AudioBuffer|null>
    this.bedName = null; // o que DEVIA estar a tocar (vale mesmo antes do unlock)
    this.bed = null; // { name, src, gain }
    this.voice = null; // sessão de fala atual
    this.held = null; // fala interrompida pela pausa do jogo
    this.speaking = false; // há MESMO voz a sair (para a boca do boneco 3D)
    this.speakingListeners = new Set(); // avisados quando muda `speaking` ou `cue`
    this.cue = null; // deixa que está a ser dita (standings.js): o balão segue-a
    this.names = createNameSpeaker();
  }

  unlock() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume();
      return;
    }
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    this.ctx = new AudioCtx();
    // 8 equipas a tocar ao mesmo tempo + música + voz: o compressor evita distorção
    const limiter = this.ctx.createDynamicsCompressor();
    limiter.connect(this.ctx.destination);
    for (const [name, level] of Object.entries(LEVELS)) {
      const gain = this.ctx.createGain();
      gain.gain.value = level;
      gain.connect(limiter);
      this.bus[name] = gain;
    }
    this.master = this.bus.sfx; // destino dos sons sintetizados
    this.enabled = true;
    this.names.warm();
    this._discoverFiles();
    this._syncBed();
  }

  // Sonda cada ficheiro opcional; só marca os que carregam mesmo
  // (um 404/SPA-fallback não descodifica como áudio, por isso nunca dá falso positivo).
  _discoverFiles() {
    for (const [cue, name] of Object.entries(CUE_FILES)) {
      const url = `${UI}/${name}.mp3`;
      const probe = new Audio();
      probe.preload = 'metadata';
      probe.addEventListener('loadedmetadata', () => this.files.set(cue, url), { once: true });
      probe.addEventListener('error', () => {}, { once: true });
      probe.src = url;
    }
  }

  _audioOn(url, busName) {
    const audio = new Audio(url);
    this.ctx.createMediaElementSource(audio).connect(this.bus[busName]);
    return audio;
  }

  _playFile(cue) {
    const url = this.files.get(cue);
    if (!url) return false;
    this._audioOn(url, 'files').play().catch(() => {});
    return true;
  }

  // ── preferências (botões na TV) ────────────────────────────────────
  toggle(pref) {
    this.prefs = { ...this.prefs, [pref]: !this.prefs[pref] };
    try {
      localStorage.setItem(PREFS_KEY, JSON.stringify(this.prefs));
    } catch {
      /* modo privado: fica só para esta sessão */
    }
    if (pref === 'voice' && !this.prefs.voice) this.stopVoice();
    if (pref === 'bed') this._syncBed();
    return this.prefs;
  }

  _duck(on) {
    for (const [name, bus] of Object.entries(this.bus)) {
      bus.gain.setTargetAtTime(LEVELS[name] * (on ? DUCK[name] : 1), this.ctx.currentTime, on ? 0.08 : 0.3);
    }
  }

  _setSpeaking(on) {
    if (this.speaking === on) return;
    this.speaking = on;
    this._notifyVoice();
  }

  _setCue(cue) {
    if (this.cue === cue) return;
    this.cue = cue;
    this._notifyVoice();
  }

  _notifyVoice() {
    this.speakingListeners.forEach((listener) => listener());
  }

  // ── apresentador ───────────────────────────────────────────────────
  // Diz as falas de seguida. As que não têm ficheiro são saltadas em silêncio.
  // Quem chama decide prioridades (ver useHost); aqui só há uma voz de cada vez.
  // Cada fala é um id ou um passo com hora marcada, em ms desde o say():
  //   { id?, name?, at?, nameAt?, by?, cue? } — a frase gravada em `at` e a seguir o
  //   nome, dito pelo browser, em `nameAt`; passado `by` já não vale a pena dizê-la.
  async say(lines, { onEnd } = {}) {
    if (!this.enabled || !this.prefs.voice) return void onEnd?.();
    const previous = this.voice; // (a que está em espera pela pausa fica)
    if (previous) {
      this._silence();
      this._endVoice(previous);
    }
    const session = { audio: null, naming: null, cancelled: false, onEnd, startedAt: Date.now(), heldAt: null, timers: createPausableTimers() };
    this.voice = session;
    lines.slice(1).forEach((line) => this._prepare(typeof line === 'string' ? line : line.id));
    for (const line of lines) {
      const { id, name, at, nameAt, by, cue = null } = typeof line === 'string' ? { id: line } : line;
      if (at !== undefined) await this._until(session, at);
      if (session.cancelled) return;
      if (by !== undefined && Date.now() - session.startedAt > by) continue;
      this._setCue(cue);
      if (id) await this._speakLine(session, id);
      if (session.cancelled) return;
      if (!name) continue;
      if (nameAt !== undefined) await this._until(session, nameAt);
      if (session.cancelled) return;
      if (cue) this._setCue(`${cue}!`);
      await this._speakName(session, name);
      if (session.cancelled) return;
    }
    if (this.voice === session) this.voice = null;
    this._setCue(null);
    this._duck(false);
    onEnd?.();
  }

  // Traz já as falas seguintes: à hora delas não se perde tempo à procura do ficheiro.
  _prepare(id) {
    if (!id) return;
    const next = VOICE_DIRS.map((dir) => `${dir}/${id}.mp3`).find((url) => !this.missingVoice.has(url));
    if (!next) return;
    const probe = new Audio();
    probe.preload = 'auto';
    probe.onerror = () => {
      this.missingVoice.add(next);
      this._prepare(id);
    };
    probe.src = next;
  }

  async _speakLine(session, id) {
    for (const dir of VOICE_DIRS) {
      const url = `${dir}/${id}.mp3`;
      if (this.missingVoice.has(url)) continue;
      const played = await this._speak(session, url);
      if (session.cancelled || played) return;
      this.missingVoice.add(url);
    }
  }

  // Espera pela hora marcada (a pausa do jogo não conta).
  _until(session, at) {
    const wait = at - (Date.now() - session.startedAt);
    if (wait <= 0) return Promise.resolve();
    if (wait > 700) this._duck(false); // silêncio comprido: a música volta
    return new Promise((resolve) => {
      session.release = resolve;
      session.timers.set(resolve, wait);
    });
  }

  _speakName(session, name) {
    return new Promise((resolve) => {
      session.release = resolve;
      const start = () => {
        const naming = { start, voice: null };
        session.naming = naming;
        naming.voice = this.names.speak(name, {
          onStart: () => {
            this._duck(true);
            this._setSpeaking(true);
          },
          onEnd: () => {
            session.naming = null;
            this._setSpeaking(false);
            resolve();
          },
        });
      };
      start();
    });
  }

  _speak(session, url) {
    return new Promise((resolve) => {
      const audio = this._audioOn(url, 'voice');
      session.audio = audio;
      session.release = () => resolve(true);
      audio.onplaying = () => {
        if (session.cancelled) return;
        this._duck(true);
        this._setSpeaking(true);
      };
      audio.onended = () => {
        session.audio = null; // retomar uma pausa não a pode repetir
        if (!session.cancelled) this._setSpeaking(false);
        resolve(true);
      };
      audio.onerror = () => resolve(false);
      audio.play().catch(() => {}); // o erro de carregamento chega por onerror
    });
  }

  _endVoice(session) {
    if (!session) return;
    session.cancelled = true;
    session.timers.clear();
    session.naming?.voice?.cancel();
    session.audio?.pause();
    session.release?.();
    session.onEnd?.();
  }

  _silence() {
    this.voice = null;
    this._setCue(null);
    this._setSpeaking(false);
    this._duck(false);
  }

  stopVoice() {
    this.dropHeldVoice();
    const session = this.voice;
    if (!session) return;
    this._silence();
    this._endVoice(session);
  }

  // Pausa do jogo: a fala fica em espera e pode continuar do mesmo ponto. O canal
  // fica livre, para o apresentador poder comentar a própria pausa.
  holdVoice() {
    if (!this.voice || this.held) return;
    this.held = this.voice;
    this.held.heldAt = Date.now();
    this.held.timers.pause();
    this.held.audio?.pause();
    this.held.naming?.voice?.cancel(); // diz-se outra vez ao retomar
    this.held.cue = this.cue;
    this._silence();
  }

  // Cala o que se disse durante a pausa e continua a fala em espera (se houver).
  resumeVoice() {
    const session = this.held;
    this.held = null;
    this.stopVoice();
    if (!session) return false;
    this.voice = session;
    session.startedAt += Date.now() - session.heldAt;
    session.timers.resume();
    this._setCue(session.cue);
    if (session.naming) session.naming.start();
    else session.audio?.play().catch(() => {});
    return true;
  }

  dropHeldVoice() {
    const session = this.held;
    this.held = null;
    this._endVoice(session);
  }

  // ── campainha de cada equipa ───────────────────────────────────────
  playBell(colorId) {
    if (!this.enabled) return;
    const id = Math.abs(colorId ?? 0) % 8;
    if (this._playFile(`bell-${id}`)) return;
    switch (id) {
      case 0: // buzina de concurso
        this._tone(196, { dur: 0.4, type: 'sawtooth', gain: 0.5 });
        this._tone(208, { dur: 0.4, type: 'square', gain: 0.25 });
        break;
      case 1: // ding-dong
        this._tone(784, { dur: 0.35, type: 'sine', gain: 0.9 });
        this._tone(622, { start: 0.22, dur: 0.5, type: 'sine', gain: 0.9 });
        break;
      case 2: // mola
        this._tone(160, { dur: 0.16, type: 'triangle', gain: 1, slideTo: 640 });
        this._tone(560, { start: 0.15, dur: 0.24, type: 'triangle', gain: 0.8, slideTo: 200 });
        break;
      case 3: // campainha de bicicleta
        [0, 0.09, 0.26, 0.35].forEach((start) => {
          this._tone(2093, { start, dur: 0.16, gain: 0.45 });
          this._tone(2637, { start, dur: 0.12, gain: 0.3 });
        });
        break;
      case 4: // laser
        this._tone(1900, { dur: 0.16, type: 'square', gain: 0.35, slideTo: 220 });
        this._tone(1900, { start: 0.17, dur: 0.2, type: 'square', gain: 0.35, slideTo: 140 });
        break;
      case 5: // pato de borracha
        this._tone(620, { dur: 0.12, type: 'sawtooth', gain: 0.45, slideTo: 980 });
        this._tone(900, { start: 0.15, dur: 0.16, type: 'sawtooth', gain: 0.45, slideTo: 480 });
        break;
      case 6: // sonar
        this._tone(1175, { dur: 0.7, gain: 0.9 });
        this._tone(1175, { start: 0.28, dur: 0.5, gain: 0.3 });
        break;
      default: // buzina de carro: pó-pó
        [0, 0.17].forEach((start) => {
          this._tone(415, { start, dur: 0.13, type: 'sawtooth', gain: 0.35 });
          this._tone(523, { start, dur: 0.13, type: 'sawtooth', gain: 0.35 });
        });
    }
  }

  // ── música de fundo (loop sem costuras; muda com crossfade) ────────
  setBed(name) {
    if (name === this.bedName) return;
    this.bedName = name;
    this._syncBed();
  }

  _loadBed(name) {
    if (!this.bedBuffers.has(name)) {
      const load = async () => {
        try {
          const res = await fetch(`${UI}/${name}.mp3`);
          return await this.ctx.decodeAudioData(await res.arrayBuffer());
        } catch {
          return null; // não existe (o servidor devolve HTML)
        }
      };
      this.bedBuffers.set(name, load());
    }
    return this.bedBuffers.get(name);
  }

  _loadLoops() {
    this.loops ??= fetch(`${UI}/fundos.json`).then((res) => res.json()).catch(() => ({}));
    return this.loops;
  }

  async _syncBed() {
    if (!this.enabled) return;
    const wanted = this.prefs.bed ? this.bedName : null;
    if (this.bed && this.bed.name !== wanted) {
      const { src, gain } = this.bed;
      this.bed = null;
      gain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.2);
      src.stop(this.ctx.currentTime + 1.2);
    }
    if (!wanted || this.bed) return;
    const [buffer, loops] = await Promise.all([this._loadBed(wanted), this._loadLoops()]);
    // entretanto pode ter mudado de cena (ou outra chamada já a ter arrancado)
    if (!buffer || this.bed || !this.prefs.bed || this.bedName !== wanted) return;
    const src = this.ctx.createBufferSource();
    const gain = this.ctx.createGain();
    src.buffer = buffer;
    src.loop = true;
    // os nossos fundos trazem margem dos dois lados: repete-se só o miolo.
    // Um mp3 trocado à mão tem outra duração → repete inteiro.
    const length = loops.duracoes?.[wanted];
    if (length && Math.abs(buffer.duration - length - 2 * loops.margem) < 0.15) {
      src.loopStart = loops.margem / 2;
      src.loopEnd = src.loopStart + length;
    }
    gain.gain.value = 0;
    gain.gain.setTargetAtTime(1, this.ctx.currentTime, 0.4);
    src.connect(gain).connect(this.bus.bed);
    src.start();
    this.bed = { name: wanted, src, gain };
  }

  // ── música (clips longos, um de cada vez, com fade-out) ────────────
  playMusic(cue, { loop = false } = {}) {
    const url = this.enabled && this.files.get(cue);
    if (!url) return false;
    this.stopMusic({ fadeMs: 0 });
    this.music = this._audioOn(url, 'music');
    this.music.loop = loop;
    this.music.play().catch(() => {});
    return true;
  }

  pauseMusic(paused) {
    if (!this.music) return;
    if (paused) this.music.pause();
    else this.music.play().catch(() => {});
  }

  stopMusic({ fadeMs = 600 } = {}) {
    const audio = this.music;
    if (!audio) return;
    this.music = null;
    if (fadeMs <= 0) {
      audio.pause();
      return;
    }
    const steps = 12;
    const drop = audio.volume / steps;
    const id = setInterval(() => {
      if (audio.volume > drop) {
        audio.volume -= drop;
      } else {
        clearInterval(id);
        audio.pause();
      }
    }, fadeMs / steps);
  }

  // toca uma nota simples
  _tone(freq, { start = 0, dur = 0.15, type = 'sine', gain = 1, slideTo = null } = {}) {
    if (!this.enabled) return;
    const t0 = this.ctx.currentTime + start;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(gain, t0 + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(g);
    g.connect(this.master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }

  // filter: { type, freq, to } — sem ele é ruído branco
  _noise({ start = 0, dur = 0.3, gain = 0.5, filter = null } = {}) {
    if (!this.enabled) return;
    const t0 = this.ctx.currentTime + start;
    const bufferSize = this.ctx.sampleRate * dur;
    const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) data[i] = Math.random() * 2 - 1;
    const src = this.ctx.createBufferSource();
    src.buffer = buffer;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(gain, t0);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    if (filter) {
      const f = this.ctx.createBiquadFilter();
      f.type = filter.type;
      f.frequency.setValueAtTime(filter.freq, t0);
      if (filter.to) f.frequency.exponentialRampToValueAtTime(filter.to, t0 + dur);
      src.connect(f).connect(g);
    } else src.connect(g);
    g.connect(this.master);
    src.start(t0);
  }

  // ── cues nomeados ─────────────────────────────────────────────────
  play(cue) {
    if (!this.enabled) return;
    // 8 equipas certas = 8 eventos no mesmo instante: chega um som
    const now = performance.now();
    if (now - (this.lastPlayed.get(cue) ?? -Infinity) < 80) return;
    this.lastPlayed.set(cue, now);
    if (this._playFile(cue)) return; // ficheiro do Pedro ganha ao synth
    switch (cue) {
      case 'buzz':
        this._tone(180, { dur: 0.25, type: 'sawtooth', gain: 0.6, slideTo: 90 });
        break;
      case 'lockin':
        this._tone(660, { dur: 0.08, type: 'square', gain: 0.3 });
        break;
      case 'correct':
        this._tone(523, { dur: 0.12, type: 'triangle', gain: 0.5 });
        this._tone(784, { start: 0.1, dur: 0.2, type: 'triangle', gain: 0.5 });
        break;
      case 'wrong':
        this._tone(200, { dur: 0.3, type: 'sawtooth', gain: 0.5, slideTo: 110 });
        break;
      case 'tick':
        this._tone(880, { dur: 0.05, type: 'square', gain: 0.2 });
        break;
      case 'tickUrgent':
        this._tone(1200, { dur: 0.06, type: 'square', gain: 0.35 });
        break;
      case 'reveal':
        this._tone(440, { dur: 0.1, type: 'triangle', gain: 0.4 });
        this._tone(660, { start: 0.08, dur: 0.15, type: 'triangle', gain: 0.4 });
        break;
      case 'explosion':
        this._noise({ dur: 0.6, gain: 0.8 });
        this._tone(80, { dur: 0.5, type: 'sawtooth', gain: 0.6, slideTo: 40 });
        break;
      case 'steal':
        this._tone(300, { dur: 0.15, type: 'sawtooth', gain: 0.4, slideTo: 600 });
        break;
      case 'bombPass':
        // whoosh a subir: a bomba salta para outra equipa
        this._tone(220, { dur: 0.22, type: 'triangle', gain: 0.45, slideTo: 880 });
        this._noise({ dur: 0.15, gain: 0.15 });
        break;
      case 'wheel':
        this._tone(1000, { dur: 0.04, type: 'square', gain: 0.25 });
        break;
      case 'eliminated':
        this._tone(400, { dur: 0.6, type: 'sawtooth', gain: 0.5, slideTo: 60 });
        this._noise({ start: 0.1, dur: 0.4, gain: 0.4 });
        break;
      case 'victory':
        [523, 659, 784, 1046].forEach((f, i) =>
          this._tone(f, { start: i * 0.15, dur: 0.3, type: 'triangle', gain: 0.5 })
        );
        break;
      case 'roundStart':
        this._tone(392, { dur: 0.1, type: 'triangle', gain: 0.4 });
        this._tone(523, { start: 0.1, dur: 0.2, type: 'triangle', gain: 0.4 });
        break;
      case 'countdown':
        this._tone(660, { dur: 0.14, type: 'square', gain: 0.35 });
        break;
      case 'drain':
        // dreno da Contagem Final: pulso grave e DISCRETO (o som final vem de ficheiro)
        this._tone(180, { dur: 0.09, type: 'sine', gain: 0.08, slideTo: 140 });
        break;
      case 'fall':
        // apito a descer: alguém caiu
        this._tone(1100, { dur: 0.6, type: 'sine', gain: 0.6, slideTo: 160 });
        break;
      case 'steps': // corrida das personagens: ~1,4 s
        for (let i = 0; i < 12; i++) {
          this._noise({ start: i * 0.115, dur: 0.06, gain: 2.6, filter: { type: 'lowpass', freq: i % 2 ? 420 : 560 } });
        }
        break;
      case 'rumble': // o chão treme antes de cair
        this._noise({ dur: 0.65, gain: 1.4, filter: { type: 'lowpass', freq: 110, to: 220 } });
        this._tone(48, { dur: 0.6, type: 'triangle', gain: 0.8, slideTo: 62 });
        break;
      case 'plank': // tábua a soltar-se
        this._noise({ dur: 0.07, gain: 0.7, filter: { type: 'bandpass', freq: 900 } });
        this._tone(230, { dur: 0.1, type: 'triangle', gain: 0.6, slideTo: 120 });
        break;
      case 'splash': // mergulho na espuma
        this._noise({ dur: 0.45, gain: 0.8, filter: { type: 'lowpass', freq: 3200, to: 350 } });
        this._tone(150, { dur: 0.14, type: 'sine', gain: 0.6, slideTo: 70 });
        break;
      case 'whoosh':
        this._noise({ dur: 0.28, gain: 2.2, filter: { type: 'bandpass', freq: 500, to: 2600 } });
        break;
      case 'jump':
        this._tone(240, { dur: 0.22, type: 'triangle', gain: 0.6, slideTo: 760 });
        break;
      case 'thud': // aterragem
        this._tone(120, { dur: 0.16, type: 'sine', gain: 1, slideTo: 48 });
        this._noise({ dur: 0.07, gain: 0.5, filter: { type: 'lowpass', freq: 500 } });
        break;
      case 'clank': // elo ou cadeado a fechar
        [1870, 2790, 4130].forEach((f) => this._tone(f, { dur: 0.22, type: 'sine', gain: 0.2 }));
        this._noise({ dur: 0.03, gain: 0.4 });
        break;
      case 'snap': // elo a partir
        this._noise({ dur: 0.05, gain: 0.9 });
        this._tone(2400, { dur: 0.18, type: 'square', gain: 0.18, slideTo: 500 });
        break;
      case 'lever':
        this._tone(140, { dur: 0.35, type: 'sawtooth', gain: 0.25, slideTo: 90 });
        this._tone(95, { start: 0.36, dur: 0.12, type: 'triangle', gain: 0.9 });
        break;
      case 'pop': // balão rebentado pelo dardo
        this._noise({ dur: 0.06, gain: 1 });
        this._tone(700, { dur: 0.07, type: 'square', gain: 0.35, slideTo: 180 });
        break;
      default:
        break;
    }
  }
}

export const soundManager = new SoundManager();
