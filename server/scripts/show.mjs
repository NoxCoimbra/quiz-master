// Um jogo inteiro em modo espetáculo, em tempo real: N telemóveis simulados que só
// RESPONDEM (ao acaso, com tempos de gente, às vezes nada). Ninguém manda "avançar":
// depois do startShow, o servidor tem de chegar sozinho ao vencedor.
// Imprime a linha do tempo com a duração de cada fase.
// Uso: node scripts/show.mjs [quick|normal|marathon] [nTeams]
//      ROUNDS=salto,cadeia node scripts/show.mjs custom 8   (lista à medida)
import { spawn } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { io } from 'socket.io-client';
import { tapAway, wheelMove } from './wheelBot.mjs';

const PRESET = process.argv[2] || 'quick';
const N = Number(process.argv[3]) || 6;
const ROUNDS = (process.env.ROUNDS || '').split(',').filter(Boolean);
const LIMIT_MIN = { quick: 30, normal: 60 }[PRESET] || 120;
const PORT = Number(process.env.PORT) || 3700 + Math.floor(Math.random() * 90);
const PIN = '9999';

const dataDir = process.env.QUIZ_DATA_DIR || mkdtempSync(path.join(tmpdir(), 'quiz-show-'));
const server = spawn('node', [fileURLToPath(new URL('../server.js', import.meta.url))], {
  env: { ...process.env, PORT: String(PORT), ADMIN_PIN: PIN, QUIZ_DATA_DIR: dataDir },
  stdio: ['ignore', 'pipe', 'inherit'],
});
process.on('exit', () => {
  server.kill();
  if (!process.env.QUIZ_DATA_DIR) rmSync(dataDir, { recursive: true, force: true });
});
const fail = (message) => {
  console.error('❌ FALHOU:', message);
  process.exit(1);
};
await new Promise((resolve) => {
  const giveUp = setTimeout(() => fail('o servidor não arrancou'), 10000);
  server.stdout.on('data', (chunk) => {
    if (!chunk.toString().includes('PIN de admin')) return;
    clearTimeout(giveUp);
    resolve();
  });
});

const connect = () => io(`http://localhost:${PORT}`, { transports: ['websocket'], forceNew: true });
const chance = (p) => Math.random() < p;
const oneOf = (list) => list[Math.floor(Math.random() * list.length)];

// ── telemóveis ───────────────────────────────────────────────────────
// Cada um só reage ao que o seu próprio socket recebe, como um jogador.
function phone(name) {
  const socket = connect();
  const me = { teamId: null };
  let phaseId = null;
  // age daqui a from–to segundos, se a fase ainda for a mesma
  const act = (from, to, event, payload) => {
    const seen = phaseId;
    setTimeout(() => {
      if (seen === phaseId) socket.emit(event, { ...payload, phaseId });
    }, (from + Math.random() * (to - from)) * 1000);
  };
  const answer = (value, from = 3, to = 11) => act(from, to, 'player:answer', { value });
  const pick = (kind, value, from = 2, to = 8) => act(from, to, 'player:pick', { kind, value });
  const buzz = (from, to) => act(from, to, 'player:buzz', {});

  socket.on('connect', () => {
    socket.emit('client:hello', { role: 'player' });
    socket.emit('player:join', { name });
  });
  const joined = new Promise((resolve) =>
    socket.on('player:joined', (reply) => {
      if (!reply.ok) fail(`join falhou: ${reply.code}`);
      me.teamId = reply.teamId;
      resolve();
    })
  );
  socket.on('buzz:queue', (queue) => {
    if (queue.activeTeamId === me.teamId) answer(oneOf([0, 1, 2, 3]), 1.5, 5);
  });

  socket.on('round:phase', (round) => {
    phaseId = round.phaseId;
    const { phase, roundType, phaseData: data } = round;
    const mine = (id) => id === me.teamId;
    if (chance(0.12)) return; // distraído: esta fase passa-lhe ao lado

    if (phase === 'categoryPick' && mine(data.chooserTeamId) && data.options) pick('category', oneOf(data.options));
    if (phase === 'stakePick') pick('stake', oneOf([0, 1, 2, 3]), 2, 9);
    if (phase === 'wheel' && mine(data.spinnerTeamId) && !data.spun) pick('spin', true, 1, 5);
    if (phase === 'challenge') {
      if (data.step === 'taps') return tapAway(socket, round);
      const move = wheelMove(data, me.teamId);
      if (move) pick(move.kind, move.value, 2, data.step === 'dare' ? 20 : 9);
    }
    if (phase === 'dart' && mine(data.throwerTeamId)) buzz(1, 5);
    if (phase === 'stealPick' && mine(data.thiefTeamId) && !data.done) pick('victim', oneOf(data.candidates).teamId);
    if (phase === 'vote' && data.candidates && !data.done) {
      pick('vote', oneOf(data.candidates.filter((c) => !mine(c.teamId))).teamId, 3, 14);
    }
    if (phase === 'vote' && roundType === 'mentiraColetiva') pick('vote', oneOf(data.options).id, 3, 14); // na própria é recusado
    if (phase === 'duelPick' && data.state === 'choose' && mine(data.challengerTeamId)) {
      pick('challenge', oneOf(data.neighbours).teamId);
    }
    if (phase === 'duelPick' && data.state === 'matchup' && !mine(data.challengerTeamId) && !mine(data.defenderTeamId)) {
      pick('bet', oneOf([data.challengerTeamId, data.defenderTeamId]), 1, 6);
    }
    // O Cofre: quem está dentro decide em segredo; os medrosos saem mais vezes
    if (phase === 'decision' && !data.done && data.inside.some(mine)) pick('leave', chance(0.45), 1, 7);
    if (phase === 'duel' && mine(data.duel.activeTeamId)) answer(oneOf([0, 1, 2, 3]), 2, 5);
    if (phase !== 'question') return;

    if (roundType === 'mentiraColetiva') return void pick('lie', `Mentira ${Math.floor(Math.random() * 50)}`, 5, 25);
    if (roundType === 'reflex') return void (chance(0.3) && buzz(0.8, 2.6));
    if (roundType === 'cadeia') {
      if (!mine(data.currentTeamId)) return;
      const taken = data.picked.map((p) => p.index);
      const free = data.list.items.map((_, i) => i).filter((i) => !taken.includes(i));
      if (free.length === 0 || chance(0.08)) pick('chainStop', true, 2, 8);
      else pick('chain', oneOf(free), 2, 9);
      return;
    }
    if (roundType === 'pointThief') return void (chance(0.6) && buzz(2, 12));
    if (roundType === 'oQueEIsto') {
      if (mine(data.activeTeamId)) answer(oneOf([0, 1, 2, 3]), 1.5, 5);
      else if (data.zoom.running && chance(0.5)) buzz(4, 20);
      return;
    }
    if (roundType === 'bomb') return void (mine(data.holderTeamId) && answer(oneOf([0, 1, 2, 3]), 2, 7));
    if (roundType === 'interprete') return void (!mine(data.describerTeamId) && answer(oneOf([0, 1, 2, 3]), 8, 26));
    if (roundType === 'cofre') return void (data.inside.some(mine) && answer(oneOf([0, 1, 2, 3]), 2, 11));
    if (roundType === 'wheel') return void ((!data.playerIds || data.playerIds.some(mine)) && answer(oneOf([0, 1, 2, 3]), 2, 12));
    if (data.kind === 'numeric') return answer(data.question.min + Math.random() * (data.question.max - data.question.min), 7, 24);
    if (data.kind === 'ordering') return answer([0, 1, 2, 3].sort(() => Math.random() - 0.5), 12, 32);
    if (data.kind === 'boolean') return answer(chance(0.5), 2, 7);
    answer(oneOf([0, 1, 2, 3]), 3, roundType === 'finalCountdown' ? 8 : 12);
  });
  return joined;
}

const NAMES = ['Os Bugs', 'As Moléculas', 'Os Pixels', 'Os Cambistas', 'Xutos', 'Equipa Maravilha', 'Os Sábios', 'Nazaré FC'];
for (const name of NAMES.slice(0, N)) await phone(name);

// ── admin: só carrega em "Começar o jogo" e fica a ver ───────────────
const t0 = Date.now();
const clockOf = (ms) => `${String(Math.floor(ms / 60000)).padStart(2)}:${String(Math.floor(ms / 1000) % 60).padStart(2, '0')}`;
const rounds = []; // { type, startedAt, phases: Map(fase -> [ms]) }
let current = null; // { label, at }
const enter = (label) => {
  const now = Date.now();
  const last = rounds.at(-1);
  if (current && last) last.phases.set(current.label, [...(last.phases.get(current.label) || []), now - current.at]);
  current = { label, at: now };
};
const closeRound = () => {
  const round = rounds.at(-1);
  const phases = [...round.phases].map(([label, times]) => {
    const seconds = times.map((ms) => ms / 1000);
    const total = seconds.reduce((a, b) => a + b, 0);
    return times.length === 1
      ? `${label} ${total.toFixed(1)}s`
      : `${label} ${times.length}×~${(total / times.length).toFixed(1)}s (${total.toFixed(0)}s)`;
  });
  console.log(`${clockOf(round.startedAt - t0)}  ${round.type.padEnd(15)} ${clockOf(Date.now() - round.startedAt)}  ${phases.join(' · ')}`);
};

const admin = connect();
admin.on('connect', () => admin.emit('client:hello', { role: 'admin', pin: PIN }));
await new Promise((resolve) => admin.once('hello:ack', resolve));
admin.on('error', (err) => fail(`o servidor recusou: ${err.code}`));

let show = null;
let nextRings = 0;
admin.on('state:sync', (snapshot) => (show = snapshot.show));
admin.on('show:update', (update) => {
  show = update.show;
  if (show?.autoAdvance) nextRings += 1;
});
admin.on('round:started', ({ type }) => {
  enter(null);
  if (rounds.length > 0) closeRound();
  rounds.push({ type, startedAt: Date.now(), phases: new Map() });
  current = null;
});
// na roleta vê-se que desafio saiu e quanto durou cada passo
admin.on('round:phase', ({ phase, roundType, phaseData }) => {
  const detail = roundType === 'wheel' && (phase === 'challenge' ? phaseData.step : phase === 'reveal' && phaseData.effect.id);
  enter(detail ? `${phase}(${detail})` : phase);
});
admin.on('round:ended', () => enter('intermission'));
const ended = new Promise((resolve) => admin.once('game:ended', resolve));

console.log(`▶ espetáculo "${PRESET}", ${N} equipas, limite ${LIMIT_MIN} min`);
setTimeout(() => fail(`não acabou em ${LIMIT_MIN} min (${JSON.stringify(show)})`), LIMIT_MIN * 60000).unref();
admin.emit('admin:show', { action: 'startShow', preset: PRESET, rounds: ROUNDS });

const result = await ended;
enter(null);
closeRound();
await new Promise((resolve) => setTimeout(resolve, 300));

if (!result.winner) fail('sem vencedor');
if (show?.status !== 'ended') fail(`o espetáculo devia estar "ended": ${JSON.stringify(show)}`);
const expected = show.playlist.map((r) => r.type).join();
if (rounds.map((r) => r.type).join() !== expected) fail(`rondas jogadas ≠ lista: ${rounds.map((r) => r.type)}`);
if (nextRings === 0) fail('nunca houve prazo de avanço automático');
console.log(`🏆 ${result.winner.name} · ${result.finalLeaderboard.map((t) => `${t.name}=${t.score}`).join(', ')}`);
console.log(`✅ SHOW PASS — ${PRESET}, ${N} equipas, ${rounds.length} rondas, ${clockOf(Date.now() - t0).trim()} min, 0 comandos depois de começar`);
process.exit(0);
