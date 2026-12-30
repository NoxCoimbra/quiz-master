// Simulação de um JOGO COMPLETO com 8 equipas: liga admin + display + 8
// telemóvel simulados e joga as 11 rondas em sequência, terminando no finale.
// Prova a escala (8 equipas), a sequência de rondas e o game:ended.
// Uso: node scripts/fullgame.mjs [nTeams]
// TV=1 abre também uma TV a sério no Chromium (precisa de npm run build) e falha se
// ela tiver erros de consola ou cair na cena 2D de recurso; TV_SHOTS=pasta guarda
// uma fotografia por cada cena nova.
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { io } from 'socket.io-client';
import { tapAway, wheelMove } from './wheelBot.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = 3997;
const PIN = '9999';
const URL = `http://localhost:${PORT}`;
const N = Number(process.argv[2]) || 8;

const ROUNDS = [
  'fastFinger', 'ordering', 'chaoCai', 'pointThief',
  'highStakes', 'dart', 'bomb', 'reflex', 'cofre', 'finalCountdown', // a Roleta está desligada (gameConfig.js)
];

const log = (...a) => console.log('  [fullgame]', ...a);
const fail = (m) => {
  console.error('❌ FALHOU:', m);
  process.exit(1);
};
let currentRound = null;
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
// jogo completo em tempo real (chaoCai/reflexo/bomba/finale têm timers longos)
const timeout = setTimeout(() => fail('timeout global 16min'), 960000);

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

const admin = connect();
await new Promise((res) => {
  admin.on('connect', () => admin.emit('client:hello', { role: 'admin', pin: PIN }));
  admin.on('hello:ack', () => res());
});
const display = connect();
display.on('connect', () => display.emit('client:hello', { role: 'display' }));

// TV verdadeira: uma página em /display, no modo por omissão
const tv = process.env.TV ? await openTv() : null;
async function openTv() {
  const { chromium } = createRequire(import.meta.url)('playwright');
  const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const page = await browser.newPage({ viewport: { width: 1600, height: 900 } });
  const problems = [];
  const scenes = new Map();
  page.on('console', (m) => (m.type() === 'error' || m.text().includes('[tv3d]') || m.text().includes('[display]')) && problems.push(m.text()));
  page.on('pageerror', (e) => problems.push(`pageerror: ${e.message}`));
  await page.goto(`${URL}/display`);
  await wait(800);
  await page.mouse.click(800, 450);
  await wait(5000);
  const shots = process.env.TV_SHOTS;
  if (shots) mkdirSync(shots, { recursive: true });
  let busy = false;
  const watch = setInterval(async () => {
    if (busy) return;
    busy = true;
    try {
      const { scene, stage, curtain } = await page.evaluate(() => ({ ...document.querySelector('[data-scene]')?.dataset }));
      const name = `${currentRound || 'lobby'}-${scene}`;
      if (!scene) problems.push('a TV saiu do modo animado');
      if (!scenes.has(name) && curtain === 'reveal') {
        scenes.set(name, stage);
        if (shots) await page.screenshot({ path: path.join(shots, `${String(scenes.size).padStart(2, '0')}-${name}.png`) });
      }
    } catch (error) {
      problems.push(`tv: ${error.message}`);
    }
    busy = false;
  }, 250);
  return {
    async finish() {
      await wait(8000); // a vitória
      clearInterval(watch);
      while (busy) await wait(50);
      await browser.close();
      log(`TV: ${[...scenes].map(([name, stage]) => `${name}@${stage}`).join(', ')}`);
      if (problems.length) fail(`TV: ${[...new Set(problems)].join(' | ')}`);
      log('TV: sem erros de consola e sem cenas de recurso');
    },
  };
}

// 8 jogadores
const players = [];
for (let i = 0; i < N; i++) {
  const socket = connect();
  const player = { socket, name: `Equipa ${i + 1}`, teamId: null };
  players.push(player);
  socket.on('connect', () => {
    socket.emit('client:hello', { role: 'player' });
    socket.emit('player:join', { name: player.name });
  });
  socket.on('player:joined', (j) => {
    if (!j.ok) fail(`join falhou: ${j.code}`);
    player.teamId = j.teamId;
  });
  socket.on('buzz:queue', (qs) => {
    const active = players.find((p) => p.teamId === qs.activeTeamId && p.socket === socket);
    if (active) setTimeout(() => socket.emit('player:answer', { value: Math.floor(Math.random() * 4) }), 200 + Math.random() * 400);
  });
}
await new Promise((res) => {
  const c = setInterval(() => {
    if (players.every((p) => p.teamId)) {
      clearInterval(c);
      res();
    }
  }, 50);
});
if (new Set(players.map((p) => p.teamId)).size !== N) fail('teamIds não são únicos');
log(`${N} equipas dentro`);

// driver por ronda (reage a round:phase)
let gameEnded = null;
admin.on('game:ended', (r) => (gameEnded = r));

admin.on('round:phase', (p) => {
  const round = currentRound;
  if (process.env.DEBUG) log(`  · fase ${p.phase} (${round})`);
  if (p.phase === 'intro') return void setTimeout(() => admin.emit('admin:next'), 150);

  if (p.phase === 'categoryPick' && !p.phaseData.chosen) {
    const chooser = players.find((x) => x.teamId === p.phaseData.chooserTeamId);
    if (chooser) setTimeout(() => chooser.socket.emit('player:pick', { kind: 'category', value: p.phaseData.options[0] }), 200);
    return;
  }
  if (p.phase === 'wheel') {
    setTimeout(() => display.emit('display:event', { name: 'wheelDone' }), 400);
    const spinner = players.find((x) => x.teamId === p.phaseData.spinnerTeamId);
    if (spinner) setTimeout(() => spinner.socket.emit('player:pick', { kind: 'spin', value: true }), 200);
    return;
  }
  if (p.phase === 'challenge') {
    players.forEach((pl) => {
      if (p.phaseData.step === 'taps') tapAway(pl.socket, p);
      const move = wheelMove(p.phaseData, pl.teamId);
      if (move) setTimeout(() => pl.socket.emit('player:pick', move), 200 + Math.random() * 500);
    });
    return;
  }
  if (p.phase === 'media') return void setTimeout(() => display.emit('display:event', { name: 'mediaEnded' }), 400);

  if (p.phase === 'dart') {
    const thrower = players.find((x) => x.teamId === p.phaseData.throwerTeamId);
    if (thrower) setTimeout(() => thrower.socket.emit('player:buzz'), 400 + Math.random() * 1200);
    return;
  }

  // O Cofre: quem ainda está dentro decide sair ou ficar
  if (p.phase === 'decision') {
    if (p.phaseData.done) return;
    players.filter((pl) => p.phaseData.inside.includes(pl.teamId)).forEach((pl) => setTimeout(() => pl.socket.emit('player:pick', { kind: 'leave', value: Math.random() < 0.5 }), 100 + Math.random() * 400));
    return;
  }

  if (p.phase === 'stakePick') {
    players.forEach((pl) => setTimeout(() => pl.socket.emit('player:pick', { kind: 'stake', value: Math.floor(Math.random() * 4) }), 100 + Math.random() * 400));
    return;
  }
  if (p.phase === 'passPick') {
    const holder = players.find((x) => x.teamId === p.phaseData.holderTeamId);
    const cands = p.phaseData.candidates || [];
    if (holder && cands.length) setTimeout(() => holder.socket.emit('player:pick', { kind: 'pass', value: cands[Math.floor(Math.random() * cands.length)].teamId }), 300);
    return;
  }
  if (p.phase === 'stealPick') {
    if (p.phaseData.done) return void setTimeout(() => admin.emit('admin:next'), 200);
    const thief = players.find((x) => x.teamId === p.phaseData.thiefTeamId);
    const cands = p.phaseData.candidates || [];
    if (thief && cands.length) setTimeout(() => thief.socket.emit('player:pick', { kind: 'victim', value: cands[Math.floor(Math.random() * cands.length)].teamId }), 300);
    return;
  }

  if (p.phase === 'question') {
    if (round === 'reflex') {
      players.forEach((pl) => { if (Math.random() < 0.4) setTimeout(() => pl.socket.emit('player:buzz'), 200 + Math.random() * 1500); });
      return;
    }
    if (round === 'bomb') {
      const holder = players.find((x) => x.teamId === p.phaseData.holderTeamId);
      if (holder && p.phaseData.question) setTimeout(() => holder.socket.emit('player:answer', { value: Math.floor(Math.random() * 4) }), 200);
      return;
    }
    if (round === 'pointThief') {
      players.forEach((pl) => setTimeout(() => pl.socket.emit('player:buzz'), 150 + Math.random() * 800));
      return;
    }
    const kind = p.phaseData.kind;
    players.forEach((pl) => setTimeout(() => {
      let v;
      if (kind === 'ordering') v = [0, 1, 2, 3].sort(() => Math.random() - 0.5);
      else if (kind === 'boolean') v = Math.random() < 0.5;
      else v = Math.floor(Math.random() * 4);
      pl.socket.emit('player:answer', { value: v });
    }, 100 + Math.random() * 500));
    return;
  }

  if (p.phase === 'reveal') {
    if (!['chaoCai', 'cofre', 'finalCountdown'].includes(round)) setTimeout(() => admin.emit('admin:next'), 250);
  }

  // scoreboard da ronda → admin:next dispara o round:ended (o finale termina o jogo sozinho)
  if (p.phase === 'scoreboard' && round !== 'finalCountdown') {
    setTimeout(() => admin.emit('admin:next'), 250);
  }
});

// joga cada ronda até ao round:ended (ou game:ended no finale)
for (const roundType of ROUNDS) {
  currentRound = roundType;
  let ended = false;
  const onEnded = () => (ended = true);
  admin.on('round:ended', onEnded);

  // dá pontos antes da bomba/finale para não clampar/eliminar já
  if (roundType === 'bomb' || roundType === 'finalCountdown') {
    players.forEach((pl, i) => admin.emit('admin:adjustScore', { teamId: pl.teamId, delta: roundType === 'finalCountdown' ? 100 + i * 20 : 100 }));
    await wait(200);
  }

  const t0 = Date.now();
  admin.emit('admin:startRound', { roundType });
  log(`▶ ${roundType}`);

  await new Promise((res) => {
    const c = setInterval(() => {
      if (ended || (roundType === 'finalCountdown' && gameEnded)) {
        clearInterval(c);
        admin.off('round:ended', onEnded);
        res();
      }
    }, 100);
  });
  await wait(300); // deixa assentar o intermission antes da próxima ronda
  log(`  ✓ ${roundType} (${((Date.now() - t0) / 1000).toFixed(1)}s)`);
}

if (!gameEnded) fail('o jogo não terminou com game:ended');
if (!gameEnded.winner) fail('sem vencedor final');
if (tv) await tv.finish();
log(`🏆 vencedor: ${gameEnded.winner.name} com ${gameEnded.winner.score} pontos`);
log(`classificação final: ${gameEnded.finalLeaderboard.map((t) => `${t.name}=${t.score}`).join(', ')}`);
console.log(`✅ FULLGAME PASS — ${N} equipas, ${ROUNDS.length} rondas, jogo completo`);
clearTimeout(timeout);
process.exit(0);
