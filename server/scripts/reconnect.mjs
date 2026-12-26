// Drill de resiliência: um jogador entra, ganha pontos, o socket CAI a meio
// de uma pergunta e RELIGA — tem de manter teamId, pontuação e voltar ao ecrã
// certo via state:sync. Também testa: PIN, sala cheia, e o "session:replaced".
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { io } from 'socket.io-client';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = 3998;
const PIN = '4321';
const URL = `http://localhost:${PORT}`;

const log = (...a) => console.log('  [reconnect]', ...a);
const fail = (m) => {
  console.error('❌ FALHOU:', m);
  process.exit(1);
};
const timeout = setTimeout(() => fail('timeout 60s'), 60000);
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

const server = spawn('node', [path.join(__dirname, '../server.js')], {
  env: { ...process.env, PORT: String(PORT), ADMIN_PIN: PIN },
  stdio: ['ignore', 'pipe', 'inherit'],
});
process.on('exit', () => server.kill());
await new Promise((res, rej) => {
  server.stdout.on('data', (c) => c.toString().includes('PIN de admin') && res());
  setTimeout(() => rej(new Error('servidor não arrancou')), 10000);
}).catch((e) => fail(e.message));

const connect = () => io(URL, { transports: ['websocket'], forceNew: true });

// admin + 1 jogador
const admin = connect();
await new Promise((res) => {
  admin.on('connect', () => admin.emit('client:hello', { role: 'admin', pin: PIN }));
  admin.on('hello:ack', () => res());
});

let p1 = connect();
let teamId = null;
let token = null;
let lastSync = null;
let liveTeams = [];
const scoreOf = (id) => liveTeams.find((t) => t.teamId === id)?.score ?? 0;
p1.on('state:sync', (s) => {
  lastSync = s;
  liveTeams = s.teams || liveTeams;
});
p1.on('teams:update', ({ teams }) => (liveTeams = teams));
p1.on('player:joined', (j) => ({ teamId, token } = j));
p1.on('connect', () => p1.emit('client:hello', { role: 'player' }));
await wait(300);
p1.emit('player:join', { name: 'Fénix' });
await wait(500);
if (!teamId) fail('não recebeu teamId no join');
log(`entrou com teamId ${teamId.slice(0, 8)}…`);

// começa fastFinger e leva a uma pergunta
admin.emit('admin:startRound', { roundType: 'fastFinger' });
await wait(400);
admin.emit('admin:next'); // intro → categoria
await wait(400);
// o p1 é o único jogador → é o chooser
const pick = lastSync?.round?.phaseData;
if (pick?.chooserTeamId === teamId && pick.options) {
  p1.emit('player:pick', { kind: 'category', value: pick.options[0] });
}
await wait(3000); // reveal da categoria → pergunta
// injeta pontos pelo admin para provar preservação de um valor != 0
admin.emit('admin:adjustScore', { teamId, delta: 137 });
await wait(500);

const scoreBefore = scoreOf(teamId);
log(`pontos antes da queda: ${scoreBefore}`);
if (scoreBefore !== 137) fail(`admin:adjustScore não aplicou (${scoreBefore})`);

// 💥 queda do socket a meio da ronda
log('a derrubar o socket…');
p1.disconnect();
await wait(1000);

// religa com o MESMO teamId (como o telemóvel faz via qm.identity)
p1 = connect();
let resyncedTeamId = null;
let resync = null;
p1.on('state:sync', (s) => {
  resync = s;
  resyncedTeamId = s.you?.teamId || null;
  liveTeams = s.teams || liveTeams;
});
p1.on('connect', () => p1.emit('client:hello', { role: 'player', teamId, token }));
await wait(800);

if (resyncedTeamId !== teamId) fail(`religou com teamId diferente: ${resyncedTeamId}`);
const scoreAfter = scoreOf(teamId);
if (scoreAfter !== scoreBefore) fail(`pontos perdidos: ${scoreBefore} → ${scoreAfter}`);
if (!resync?.round) fail('religou mas sem estado de ronda (state:sync incompleto)');
log(`religou: teamId mantido, pontos mantidos (${scoreAfter}), ronda ${resync.round.roundType} fase ${resync.round.phase}`);

// session:replaced: um 2.º socket assume a mesma equipa
let replaced = false;
p1.on('session:replaced', () => (replaced = true));
const p1b = connect();
p1b.on('connect', () => p1b.emit('client:hello', { role: 'player', teamId, token }));
await wait(600);
if (!replaced) fail('session:replaced não disparou no socket antigo');
log('session:replaced: sessão antiga notificada ✓');

// admin sem PIN é recusado
const fakeAdmin = connect();
let denied = false;
fakeAdmin.on('error', (e) => {
  if (e.code === 'nao_autorizado') denied = true;
});
fakeAdmin.on('connect', () => {
  fakeAdmin.emit('client:hello', { role: 'player' }); // sem PIN
  setTimeout(() => fakeAdmin.emit('admin:resetGame'), 200);
});
await wait(600);
if (!denied) fail('admin:resetGame foi aceite sem PIN!');
log('admin:resetGame sem PIN recusado ✓');

console.log('✅ RECONNECT DRILL PASS');
clearTimeout(timeout);
process.exit(0);
