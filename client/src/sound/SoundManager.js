// Som do jogo — por omissão SINTETIZADO com Web Audio (sem ficheiros, funciona
// offline). Cada cue pode ser SUBSTITUÍDO por um mp3 em /media/sons/ui/<nome>.mp3
// (ver o README dessa pasta) — se o ficheiro existir, toca-o; senão usa o synth.
// Vive só na TV (Display). Precisa de um gesto do utilizador para arrancar
// (política de autoplay): o SoundGate trata disso.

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
};

class SoundManager {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.enabled = false;
    this.files = new Map(); // cue -> url de mp3 confirmado
  }

  unlock() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume();
      return;
    }
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    this.ctx = new AudioCtx();
    this.master = this.ctx.createGain();
    this.master.gain.value = 0.35;
    this.master.connect(this.ctx.destination);
    this.enabled = true;
    this._discoverFiles();
  }

  // Sonda /media/sons/ui/<nome>.mp3 para cada cue; só marca os que carregam mesmo
  // (um 404/SPA-fallback não descodifica como áudio, por isso nunca dá falso positivo).
  _discoverFiles() {
    for (const [cue, name] of Object.entries(CUE_FILES)) {
      const url = `/media/sons/ui/${name}.mp3`;
      const probe = new Audio();
      probe.preload = 'metadata';
      probe.addEventListener('canplaythrough', () => this.files.set(cue, url), { once: true });
      probe.addEventListener('error', () => {}, { once: true });
      probe.src = url;
    }
  }

  _playFile(cue) {
    const url = this.files.get(cue);
    if (!url) return false;
    const audio = new Audio(url);
    audio.volume = 0.8;
    audio.play().catch(() => {});
    return true;
  }

  // ── música (clips longos, um de cada vez, com fade-out) ────────────
  playMusic(cue) {
    const url = this.files.get(cue);
    if (!url) return false;
    this.stopMusic({ fadeMs: 0 });
    this.music = new Audio(url);
    this.music.volume = 0.7;
    this.music.play().catch(() => {});
    return true;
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

  _noise({ start = 0, dur = 0.3, gain = 0.5 } = {}) {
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
    src.connect(g);
    g.connect(this.master);
    src.start(t0);
  }

  // ── cues nomeados ─────────────────────────────────────────────────
  play(cue) {
    if (!this.enabled) return;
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
      default:
        break;
    }
  }
}

export const soundManager = new SoundManager();
