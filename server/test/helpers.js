const GameState = require('../src/core/GameState');
const TimerService = require('../src/core/TimerService');
const { createScoring } = require('../src/core/scoring');
const { createDrawPool } = require('../src/questions');
const { Phase } = require('../src/core/Round');
const gameConfig = require('../src/config/gameConfig');

// Relógio/scheduler falso: o tempo só avança quando o teste manda.
function fakeClock(start = 1_000_000) {
  let now = start;
  let nextHandle = 1;
  const scheduled = new Map();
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

// PRNG determinístico (mulberry32)
function seededRandom(seed = 42) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Harness para testar rondas isoladas com ctx completo e determinístico.
function createRoundHarness(RoundClass, roundType, { teams = 3, configOverrides = {}, seed = 42 } = {}) {
  const clock = fakeClock();
  const random = seededRandom(seed);
  const state = new GameState({ maxTeams: gameConfig.maxTeams });
  const timers = new TimerService({ now: clock.now, schedule: clock.schedule, cancel: clock.cancel });

  const emitted = [];
  const toTeam = [];
  const roundEnds = [];
  const gameEnds = [];
  const io = { emit: (event, payload) => emitted.push({ event, payload }) };
  const scoring = createScoring(state, io);
  const draw = createDrawPool(state.usedQuestionIds);

  const teamIds = [];
  for (let i = 0; i < teams; i++) {
    const result = state.joinOrResume({ name: `Equipa ${i + 1}` }, `socket-${i + 1}`);
    teamIds.push(result.team.teamId);
  }

  const roundCfg = { ...gameConfig.rounds.find((r) => r.type === roundType), ...configOverrides };
  const harnessState = { enabledCategories: null };
  const ctx = {
    config: gameConfig,
    state,
    timers,
    scoring,
    draw,
    random,
    now: clock.now,
    wallNow: clock.now,
    serverNow: clock.now,
    enabledCategories: () => harnessState.enabledCategories,
    emit: io.emit,
    emitToTeam: (teamId, event, payload) => toTeam.push({ teamId, event, payload }),
    endRound: (summary) => roundEnds.push(summary),
    endGame: (result) => gameEnds.push(result),
  };
  const round = new RoundClass(ctx, roundCfg);

  const harness = {};
  // O 3…2…1 ao sair do INTRO é avançado automaticamente — os testes das rondas
  // testam a ação, não o countdown. Para testar o countdown: h.autoCountdown = false.
  const origAdminNext = round.onAdminNext.bind(round);
  round.onAdminNext = (...args) => {
    const wasIntro = round.phase === Phase.INTRO;
    const result = origAdminNext(...args);
    if (wasIntro && round.phase === Phase.COUNTDOWN && harness.autoCountdown !== false) {
      clock.advance(3000);
    }
    return result;
  };

  return Object.assign(harness, {
    round,
    roundCfg,
    clock,
    state,
    timers,
    teamIds,
    emitted,
    toTeam,
    roundEnds,
    gameEnds,
    setEnabledCategories: (list) => {
      harnessState.enabledCategories = list ? new Set(list) : null;
    },
    // últimos eventos de um tipo
    lastEvent(name) {
      for (let i = emitted.length - 1; i >= 0; i--) {
        if (emitted[i].event === name) return emitted[i].payload;
      }
      return null;
    },
    eventsOf(name) {
      return emitted.filter((e) => e.event === name).map((e) => e.payload);
    },
  });
}

module.exports = { fakeClock, seededRandom, createRoundHarness };
