const { test } = require('node:test');
const assert = require('node:assert');
const TimerService = require('../src/core/TimerService');

// Scheduler falso determinístico: controla o tempo manualmente.
function fakeClock() {
  let now = 1000;
  let nextHandle = 1;
  const scheduled = new Map(); // handle -> { at, fn }
  return {
    now: () => now,
    schedule: (fn, ms) => {
      const handle = nextHandle++;
      scheduled.set(handle, { at: now + ms, fn });
      return handle;
    },
    cancel: (handle) => scheduled.delete(handle),
    advance(ms) {
      const target = now + ms;
      let fired = true;
      while (fired) {
        fired = false;
        const due = [...scheduled.entries()]
          .filter(([, t]) => t.at <= target)
          .sort((a, b) => a[1].at - b[1].at)[0];
        if (due) {
          const [handle, t] = due;
          scheduled.delete(handle);
          now = t.at;
          t.fn();
          fired = true;
        }
      }
      now = target;
    },
    pending: () => scheduled.size,
  };
}

function makeTimers() {
  const clock = fakeClock();
  const timers = new TimerService({ now: clock.now, schedule: clock.schedule, cancel: clock.cancel });
  return { clock, timers };
}

test('set dispara uma vez e limpa-se', () => {
  const { clock, timers } = makeTimers();
  let fired = 0;
  timers.set('round:question', 500, () => fired++);
  assert.equal(timers.deadline('round:question'), 1500);
  clock.advance(499);
  assert.equal(fired, 0);
  clock.advance(1);
  assert.equal(fired, 1);
  assert.equal(timers.has('round:question'), false);
});

test('set com a mesma chave substitui o timer anterior', () => {
  const { clock, timers } = makeTimers();
  let a = 0;
  let b = 0;
  timers.set('round:question', 500, () => a++);
  timers.set('round:question', 1000, () => b++);
  clock.advance(2000);
  assert.equal(a, 0, 'timer substituído não pode disparar');
  assert.equal(b, 1);
});

test('every dispara repetidamente até clear', () => {
  const { clock, timers } = makeTimers();
  let ticks = 0;
  timers.every('round:drain', 100, () => {
    ticks++;
    if (ticks === 3) timers.clear('round:drain');
  });
  clock.advance(1000);
  assert.equal(ticks, 3);
  assert.equal(clock.pending(), 0);
});

test('clearPrefix limpa só as chaves do prefixo', () => {
  const { clock, timers } = makeTimers();
  let roundFired = 0;
  let otherFired = 0;
  timers.set('round:question', 100, () => roundFired++);
  timers.set('round:feedback', 100, () => roundFired++);
  timers.set('game:idle', 100, () => otherFired++);
  timers.clearPrefix('round:');
  clock.advance(200);
  assert.equal(roundFired, 0);
  assert.equal(otherFired, 1);
});

test('clearAll cancela tudo', () => {
  const { clock, timers } = makeTimers();
  let fired = 0;
  timers.set('a', 100, () => fired++);
  timers.every('b', 100, () => fired++);
  timers.clearAll();
  clock.advance(500);
  assert.equal(fired, 0);
  assert.equal(clock.pending(), 0);
});

test('pause congela e resume retoma com o tempo restante', () => {
  const { clock, timers } = makeTimers();
  let fired = 0;
  timers.set('round:question', 1000, () => fired++);
  clock.advance(600);
  timers.pause();
  clock.advance(5000); // tempo passa em pausa, nada dispara
  assert.equal(fired, 0);
  timers.resume();
  assert.equal(timers.deadline('round:question'), clock.now() + 400);
  clock.advance(399);
  assert.equal(fired, 0);
  clock.advance(1);
  assert.equal(fired, 1);
});

test('set durante pausa só arranca no resume', () => {
  const { clock, timers } = makeTimers();
  let fired = 0;
  timers.pause();
  timers.set('round:question', 300, () => fired++);
  clock.advance(1000);
  assert.equal(fired, 0);
  timers.resume();
  clock.advance(300);
  assert.equal(fired, 1);
});

test('interval sobrevive a pause/resume', () => {
  const { clock, timers } = makeTimers();
  let ticks = 0;
  timers.every('round:drain', 100, () => ticks++);
  clock.advance(250); // 2 ticks
  timers.pause();
  clock.advance(1000);
  assert.equal(ticks, 2);
  timers.resume();
  clock.advance(500);
  assert.ok(ticks >= 6, `esperava >=6 ticks, tive ${ticks}`);
  timers.clear('round:drain');
});
