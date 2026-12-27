// Todos os timeouts/intervals do jogo passam por aqui, com uma chave nomeada.
// Convenção de chaves: 'round:question', 'round:drain', 'round:bomb:fuse', ...
// endRound() faz clearPrefix('round:'); reset faz clearAll().
// Clock/scheduler injetáveis para testes determinísticos. Suporta pause/resume.
class TimerService {
  constructor({ now = Date.now, schedule = setTimeout, cancel = clearTimeout, onError = null } = {}) {
    this._onError = onError; // (err, key) — sem ele, a exceção propaga-se
    this._now = now;
    this._schedule = schedule;
    this._cancel = cancel;
    this._timers = new Map(); // key -> { handle, fn, deadline, interval, remaining }
    this._paused = false;
  }

  _run(key, fn) {
    if (!this._onError) return fn();
    try {
      return fn();
    } catch (err) {
      return this._onError(err, key);
    }
  }

  // Timeout único; substitui qualquer timer com a mesma chave.
  set(key, ms, fn) {
    this.clear(key);
    const entry = { fn, interval: null, deadline: this._now() + ms, remaining: null };
    if (this._paused) {
      entry.remaining = ms;
    } else {
      entry.handle = this._schedule(() => {
        this._timers.delete(key);
        this._run(key, fn);
      }, ms);
    }
    this._timers.set(key, entry);
  }

  // Interval; deadline reflete o próximo tick.
  every(key, ms, fn) {
    this.clear(key);
    const entry = { fn, interval: ms, deadline: this._now() + ms, remaining: null };
    const tick = () => {
      entry.deadline = this._now() + ms;
      entry.handle = this._schedule(tick, ms);
      this._run(key, fn);
    };
    if (this._paused) {
      entry.remaining = ms;
    } else {
      entry.handle = this._schedule(tick, ms);
    }
    this._timers.set(key, entry);
  }

  clear(key) {
    const entry = this._timers.get(key);
    if (!entry) return;
    if (entry.handle !== undefined) this._cancel(entry.handle);
    this._timers.delete(key);
  }

  clearPrefix(prefix) {
    for (const key of Array.from(this._timers.keys())) {
      if (key.startsWith(prefix)) this.clear(key);
    }
  }

  clearAll() {
    for (const key of Array.from(this._timers.keys())) this.clear(key);
  }

  // Timestamp absoluto do próximo disparo — alimenta os snapshots (countdowns no cliente).
  deadline(key) {
    const entry = this._timers.get(key);
    return entry ? entry.deadline : null;
  }

  has(key) {
    return this._timers.has(key);
  }

  hasPrefix(prefix) {
    return [...this._timers.keys()].some((key) => key.startsWith(prefix));
  }

  // Quanto falta (também em pausa), ou null se não existe.
  remaining(key) {
    const entry = this._timers.get(key);
    if (!entry) return null;
    return entry.remaining ?? Math.max(0, entry.deadline - this._now());
  }

  // O próximo timeout único com este prefixo (os intervals não contam).
  nextKey(prefix) {
    const keys = [...this._timers].filter(([key, entry]) => key.startsWith(prefix) && entry.interval === null);
    keys.sort(([a], [b]) => this.remaining(a) - this.remaining(b));
    return keys.length > 0 ? keys[0][0] : null;
  }

  // Dispara já um timeout, como se o prazo tivesse acabado agora.
  fire(key) {
    const entry = this._timers.get(key);
    if (!entry) return;
    this.clear(key);
    this._run(key, entry.fn);
  }

  get paused() {
    return this._paused;
  }

  // Congela todos os timers guardando o tempo restante de cada um.
  pause() {
    if (this._paused) return;
    this._paused = true;
    const now = this._now();
    for (const entry of this._timers.values()) {
      entry.remaining = Math.max(0, entry.deadline - now);
      if (entry.handle !== undefined) {
        this._cancel(entry.handle);
        entry.handle = undefined;
      }
    }
  }

  resume() {
    if (!this._paused) return;
    this._paused = false;
    const now = this._now();
    for (const [key, entry] of this._timers.entries()) {
      const ms = entry.remaining ?? 0;
      entry.remaining = null;
      entry.deadline = now + ms;
      if (entry.interval !== null) {
        const tick = () => {
          entry.deadline = this._now() + entry.interval;
          entry.handle = this._schedule(tick, entry.interval);
          this._run(key, entry.fn);
        };
        entry.handle = this._schedule(tick, ms);
      } else {
        entry.handle = this._schedule(() => {
          this._timers.delete(key);
          this._run(key, entry.fn);
        }, ms);
      }
    }
  }
}

module.exports = TimerService;
