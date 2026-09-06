// Smoke do jogo remoto SEM ADMIN: 3 telemóveis ligam-se, a 1.ª equipa é o
// anfitrião e conduz tudo por player:hostAction — arranca a ronda, avança
// perguntas, fecha a ronda e escolhe a seguinte. Nenhum socket de admin liga.
// Uso: node scripts/smoke-host.mjs
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { io } from 'socket.io-client';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = 3996;
const URL = `http://localhost:${PORT}`;

const log = (...a) => console.log('  [host-smoke]', ...a);
const fail = (m) => {
  console.error('❌ FALHOU:', m);
  process.exit(1);
};
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
setTimeout(() => fail('timeout global 120s'), 120000);

const server = spawn('node', [path.join(__dirname, '../server.js')], {
  env: { ...process.env, PORT: String(PORT), ADMIN_PIN: '0000' },
  stdio: ['ignore', 'pipe', 'inherit'],
});
process.on('exit', () => server.kill());
await new Promise((resolve, reject) => {
  server.stdout.on('data', (c) => {
    if (c.toString().includes('PIN')) resolve();
  });
  server.on('exit', (code) => reject(new Error(`servidor morreu (${code})`)));
  setTimeout(() => reject(new Error('servidor não arrancou')), 10000);
}).catch((e) => fail(e.message));
log('servidor up (sem admin ligado)');

const connect = () => io(URL, { transports: ['websocket'] });
const players = [];
for (let i = 0; i < 3; i++) {
  const socket = connect();
  const p = { socket, teamId: null, name: `Equipa ${i + 1}` };
  players.push(p);
  socket.on('connect', () => {
    socket.emit('client:hello', { role: 'player' });
    socket.emit('player:join', { name: p.name });
  });
  socket.on('player:joined', (payload) => {
    if (!payload.ok) fail(`join falhou: ${payload.code}`);
    p.teamId = payload.teamId;
  });
  // entra um de cada vez: a ordem de entrada define o anfitrião
  await new Promise((r) => {
    const t = setInterval(() => {
      if (p.teamId) {
        clearInterval(t);
        r();
      }
    }, 20);
  });
}
const [host, ...others] = players;
log('3 equipas dentro; anfitrião =', host.name);

// o anfitrião tem de constar no sync
let hostTeamId = null;
host.socket.emit('client:requestSync');
host.socket.on('state:sync', (snap) => {
  hostTeamId = snap.game?.hostTeamId;
});
await wait(400);
if (hostTeamId !== host.teamId) fail(`hostTeamId errado no sync: ${hostTeamId}`);
log('sync confirma o anfitrião ✓');

// não-anfitrião tem de ser rejeitado
const rejection = await new Promise((resolve) => {
  others[0].socket.once('host:ack', resolve);
  others[0].socket.emit('player:hostAction', { action: 'next' });
});
if (rejection.accepted !== false || rejection.reason !== 'nao_es_anfitriao') {
  fail(`não-anfitrião não foi rejeitado: ${JSON.stringify(rejection)}`);
}
log('não-anfitrião rejeitado ✓');

// driver de fases: o anfitrião avança; todos respondem às perguntas
let phase = null;
let phaseCount = 0;
let roundEnded = false;
host.socket.on('round:phase', (payload) => {
  phase = payload.phase;
  phaseCount++;
  log(`fase: ${payload.phase} (${payload.questionNumber}/${payload.totalQuestions})`);
  if (payload.phase === 'intro') {
    setTimeout(() => host.socket.emit('player:hostAction', { action: 'next' }), 200);
  }
  if (payload.phase === 'question') {
    for (const p of players) {
      setTimeout(() => {
        p.socket.emit('player:answer', {
          value: { option: Math.floor(Math.random() * 4), confidence: 50 },
        });
      }, 150 + Math.random() * 400);
    }
  }
  if (payload.phase === 'reveal') {
    setTimeout(() => host.socket.emit('player:hostAction', { action: 'next' }), 300);
  }
  if (payload.phase === 'scoreboard') {
    setTimeout(() => host.socket.emit('player:hostAction', { action: 'next' }), 300);
  }
});
host.socket.on('round:ended', () => {
  roundEnded = true;
});

// 1) lobby → o anfitrião arranca a 1.ª ronda
const startAck = await new Promise((resolve) => {
  host.socket.once('host:ack', resolve);
  host.socket.emit('player:hostAction', { action: 'startRound', roundType: 'confianca' });
});
if (!startAck.accepted) fail(`startRound rejeitado: ${startAck.reason}`);
log('ronda 1 (confianca) arrancada pelo anfitrião ✓');

// espera o fim da ronda (5 perguntas conduzidas pelo anfitrião)
await new Promise((r) => {
  const t = setInterval(() => {
    if (roundEnded) {
      clearInterval(t);
      r();
    }
  }, 100);
});
log('ronda 1 completa — intermission ✓');

// 2) intermission → o anfitrião escolhe a ronda seguinte
const start2 = await new Promise((resolve) => {
  host.socket.once('host:ack', resolve);
  host.socket.emit('player:hostAction', { action: 'startRound', roundType: 'streak' });
});
if (!start2.accepted) fail(`2.ª ronda rejeitada: ${start2.reason}`);
await wait(600);
// o driver auto-avança o intro, por isso aqui já pode ir no countdown/question
if (!['intro', 'countdown', 'question'].includes(phase)) {
  fail(`2.ª ronda não arrancou (fase: ${phase})`);
}
log(`ronda 2 (streak) arrancada na intermission ✓ (${phaseCount} fases vistas)`);

console.log('✅ HOST-SMOKE PASS — jogo conduzido de ponta a ponta sem admin');
process.exit(0);
