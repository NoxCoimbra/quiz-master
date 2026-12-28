// Harness E2E: arranca o servidor REAL num porto próprio e liga clientes
// socket.io verdadeiros (admin + jogadores + TV). Ao contrário dos testes de
// ronda (que chamam onAnswer/onPick diretamente), isto passa pela camada de
// sockets — foi lá que se esconderam os bugs do voto do Batoteiro e da Cadeia.
const { spawn } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const io = require('socket.io-client');

const SERVER = path.join(__dirname, '../../server.js');

function waitFor(emitter, event, predicate = () => true, timeoutMs = 8000) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      emitter.off(event, onEvent);
      reject(new Error(`timeout à espera de "${event}"`));
    }, timeoutMs);
    function onEvent(payload) {
      if (!predicate(payload)) return;
      clearTimeout(timer);
      emitter.off(event, onEvent);
      resolve(payload);
    }
    emitter.on(event, onEvent);
  });
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function startServer({ port = 3999, pin = '1234' } = {}) {
  const proc = spawn('node', [SERVER], {
    env: { ...process.env, PORT: String(port), ADMIN_PIN: pin, QUIZ_DATA_DIR: fs.mkdtempSync(path.join(os.tmpdir(), 'quiz-e2e-')) },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  const errors = [];
  proc.stderr.on('data', (d) => errors.push(String(d)));
  await new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(`servidor não arrancou:\n${errors.join('')}`)), 15000);
    proc.stdout.on('data', (d) => {
      if (String(d).includes('Servidor:')) {
        clearTimeout(timer);
        resolve();
      }
    });
    proc.on('exit', (code) => {
      clearTimeout(timer);
      reject(new Error(`servidor saiu com código ${code}:\n${errors.join('')}`));
    });
  });
  return {
    proc,
    url: `http://localhost:${port}`,
    pin,
    stop() {
      proc.kill('SIGKILL');
    },
    errors,
  };
}

// Cliente com histórico de fases — os testes esperam por fases, não por tempo.
function connect(url, role, extras = {}) {
  const socket = io(url, { transports: ['websocket'], forceNew: true });
  const state = { phases: [], you: null, teams: [], snapshot: null, secrets: [] };
  socket.on('round:phase', (p) => state.phases.push(p));
  socket.on('state:sync', (s) => {
    state.snapshot = s;
    state.you = s.you;
    state.teams = s.teams;
  });
  socket.on('teams:update', ({ teams }) => (state.teams = teams));
  // O cliente real deriva a pontuação destes eventos (ver bindSocket.js) —
  // 'teams:update' só chega em joins/remoções, não a cada ponto marcado.
  socket.on('score:applied', ({ teamId, balance }) => {
    state.teams = state.teams.map((t) => (t.teamId === teamId ? { ...t, score: balance } : t));
  });
  socket.on('drain:tick', ({ scores }) => {
    if (!scores) return;
    state.teams = state.teams.map((t) =>
      scores[t.teamId] !== undefined ? { ...t, score: scores[t.teamId] } : t
    );
  });
  socket.on('batoteiro:secret', (p) => state.secrets.push({ kind: 'batoteiro', ...p }));
  socket.on('interprete:secret', (p) => state.secrets.push({ kind: 'interprete', ...p }));

  const api = {
    socket,
    state,
    get lastPhase() {
      return state.phases[state.phases.length - 1] || null;
    },
    async ready() {
      if (!socket.connected) await waitFor(socket, 'connect');
      // à escuta ANTES do hello: ack e sync podem chegar no mesmo pacote
      const synced = waitFor(socket, 'state:sync');
      synced.catch(() => {}); // se o hello falhar, o erro que conta é o do ack
      socket.emit('client:hello', { role, ...extras });
      const ack = await waitFor(socket, 'hello:ack');
      if (!ack.ok) throw new Error(`hello falhou (${role}): ${ack.reason}`);
      await synced;
      return api;
    },
    async join(name) {
      socket.emit('player:join', { name });
      const joined = await waitFor(socket, 'player:joined');
      if (!joined.ok) throw new Error(`join falhou: ${joined.code}`);
      api.teamId = joined.teamId;
      return joined;
    },
    answer: (value) => socket.emit('player:answer', { value }),
    buzz: () => socket.emit('player:buzz'),
    pick: (kind, value) => socket.emit('player:pick', { kind, value }),
    // espera por uma fase específica (a partir de agora, não do histórico)
    waitPhase: (phase, timeoutMs = 8000) =>
      waitFor(socket, 'round:phase', (p) => p.phase === phase, timeoutMs),
    // se a fase já é a esperada, resolve já; senão espera
    async ensurePhase(phase, timeoutMs = 8000) {
      if (api.lastPhase?.phase === phase) return api.lastPhase;
      return api.waitPhase(phase, timeoutMs);
    },
    close: () => socket.close(),
  };
  return api;
}

async function setupGame({ players = 3, port = 3999 } = {}) {
  const server = await startServer({ port });
  const display = await connect(server.url, 'display').ready();
  const admin = await connect(server.url, 'admin', { pin: server.pin }).ready();
  const clients = [];
  for (let i = 0; i < players; i++) {
    const c = await connect(server.url, 'player');
    await c.ready();
    await c.join(`Equipa ${i + 1}`);
    clients.push(c);
  }
  await sleep(150); // deixa os teams:update assentarem em todos
  const adminApi = {
    ...admin,
    startRound: (roundType, options) => admin.socket.emit('admin:startRound', { roundType, options }),
    next: () => admin.socket.emit('admin:next'),
    skip: () => admin.socket.emit('admin:skipQuestion'),
    endRound: () => admin.socket.emit('admin:endRound'),
  };
  return {
    server,
    display,
    admin: adminApi,
    players: clients,
    scores: () => Object.fromEntries((display.state.teams || []).map((t) => [t.teamId, t.score])),
    teamName: (id) => (display.state.teams || []).find((t) => t.teamId === id)?.name || id,
    async teardown() {
      for (const c of clients) c.close();
      display.close();
      admin.socket.close();
      await sleep(100);
      server.stop();
    },
  };
}

module.exports = { setupGame, connect, startServer, waitFor, sleep };
