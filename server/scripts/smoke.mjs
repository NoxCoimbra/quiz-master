// Smoke test end-to-end: arranca o servidor real, liga admin + display +
// 3 telemóveis simulados por socket.io e joga uma ronda fastFinger completa.
// Uso: node scripts/smoke.mjs [roundType]
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { io } from 'socket.io-client';
import { tapAway, wheelMove } from './wheelBot.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = 3999;
const PIN = '1234';
const URL = `http://localhost:${PORT}`;
const ROUND = process.argv[2] || 'fastFinger';
const PLAYERS = 3;

const log = (...args) => console.log('  [smoke]', ...args);
const fail = (msg) => {
  console.error('❌ FALHOU:', msg);
  process.exit(1);
};

// A bomba corre em tempo real (rastilho 25-45s × 3): precisa de mais folga.
// A Contagem Final foi desenhada para ~10-12 min com humanos; com bots ao calhas
// (25% certas) fecha em ~4-6 min — daí a folga maior.
const TIMEOUT_MS = ROUND === 'bomb' || ROUND === 'wheel' ? 240000 : ROUND === 'finalCountdown' ? 420000 : 120000;
const timeout = setTimeout(() => fail(`timeout global de ${TIMEOUT_MS / 1000}s`), TIMEOUT_MS);

// 1. arranca o servidor
const server = spawn('node', [path.join(__dirname, '../server.js')], {
  env: { ...process.env, PORT: String(PORT), ADMIN_PIN: PIN },
  stdio: ['ignore', 'pipe', 'inherit'],
});
process.on('exit', () => server.kill());

await new Promise((resolve, reject) => {
  server.stdout.on('data', (chunk) => {
    process.stdout.write(chunk);
    if (chunk.toString().includes('PIN de admin')) resolve();
  });
  server.on('exit', (code) => reject(new Error(`servidor morreu (${code})`)));
  setTimeout(() => reject(new Error('servidor não arrancou em 10s')), 10000);
}).catch((e) => fail(e.message));

const connect = () => io(URL, { transports: ['websocket'] });

// 2. admin autentica
const adminSocket = connect();
await new Promise((resolve) => {
  adminSocket.on('connect', () => adminSocket.emit('client:hello', { role: 'admin', pin: PIN }));
  adminSocket.on('hello:ack', (ack) => {
    if (!ack.ok) fail('PIN de admin rejeitado');
    resolve();
  });
});
log('admin autenticado');

// PIN errado tem de ser rejeitado
const badAdmin = connect();
await new Promise((resolve) => {
  badAdmin.on('connect', () => badAdmin.emit('client:hello', { role: 'admin', pin: '0000' }));
  badAdmin.on('hello:ack', (ack) => {
    if (ack.ok) fail('PIN errado foi aceite!');
    badAdmin.close();
    resolve();
  });
});
log('PIN errado rejeitado ✓');

// 3. display liga
const displaySocket = connect();
displaySocket.on('connect', () => displaySocket.emit('client:hello', { role: 'display' }));

// 4. jogadores entram
const players = [];
for (let i = 0; i < PLAYERS; i++) {
  const socket = connect();
  const player = { socket, name: `Sim ${i + 1}`, teamId: null, answers: 0 };
  players.push(player);
  socket.on('connect', () => {
    socket.emit('client:hello', { role: 'player' });
    socket.emit('player:join', { name: player.name });
  });
  socket.on('player:joined', (payload) => {
    if (!payload.ok) fail(`join falhou: ${payload.code}`);
    player.teamId = payload.teamId;
  });
}
await new Promise((resolve) => {
  const check = setInterval(() => {
    if (players.every((p) => p.teamId)) {
      clearInterval(check);
      resolve();
    }
  }, 50);
});
log(`${PLAYERS} equipas dentro`);

// 5. o driver de fases: reage a round:phase como um anfitrião + jogadores reais
let phases = [];
let scoreEvents = 0;
let roundEnded = null;
let gameEnded = null;

adminSocket.on('score:applied', () => scoreEvents++);
adminSocket.on('round:ended', ({ summary }) => {
  roundEnded = summary;
});
adminSocket.on('game:ended', (result) => {
  gameEnded = result;
});

adminSocket.on('round:phase', (payload) => {
  phases.push(payload.phase);
  log(`fase: ${payload.phase} (pergunta ${payload.questionNumber}/${payload.totalQuestions})`);

  if (payload.phase === 'intro') {
    setTimeout(() => adminSocket.emit('admin:next'), 200);
  }

  if (payload.phase === 'categoryPick' && !payload.phaseData.chosen) {
    const chooser = players.find((p) => p.teamId === payload.phaseData.chooserTeamId);
    if (!chooser) fail('chooser não é um jogador simulado');
    setTimeout(() => {
      chooser.socket.emit('player:pick', {
        kind: 'category',
        value: payload.phaseData.options[0],
      });
    }, 300);
  }

  if (payload.phase === 'media') {
    // a TV simulada reporta o fim do vídeo
    setTimeout(() => displaySocket.emit('display:event', { name: 'mediaEnded' }), 400);
  }

  if (payload.phase === 'dart') {
    // o atirador lança após um atraso aleatório (o alvo anda a saltar)
    const thrower = players.find((p) => p.teamId === payload.phaseData.throwerTeamId);
    if (thrower) setTimeout(() => thrower.socket.emit('player:buzz'), 400 + Math.random() * 1500);
  }

  if (payload.phase === 'wheel') {
    // a TV simulada acaba a animação; o girador confirma
    setTimeout(() => displaySocket.emit('display:event', { name: 'wheelDone' }), 400);
    const spinner = players.find((p) => p.teamId === payload.phaseData.spinnerTeamId);
    if (spinner) setTimeout(() => spinner.socket.emit('player:pick', { kind: 'spin', value: true }), 200);
  }

  if (payload.phase === 'challenge') {
    for (const player of players) {
      if (payload.phaseData.step === 'taps') tapAway(player.socket, payload);
      const move = wheelMove(payload.phaseData, player.teamId);
      if (move) setTimeout(() => player.socket.emit('player:pick', move), 200 + Math.random() * 500);
    }
  }

  if (payload.phase === 'question') {
    // reflexo usa a fase question como janela de flash → buzz aleatório
    if (ROUND === 'reflex') {
      for (const player of players) {
        if (Math.random() < 0.5) {
          setTimeout(() => player.socket.emit('player:buzz'), 200 + Math.random() * 2000);
        }
      }
      return;
    }
    // na bomba só o portador responde
    if (ROUND === 'bomb') {
      const holder = players.find((p) => p.teamId === payload.phaseData.holderTeamId);
      if (holder && payload.phaseData.question) {
        setTimeout(() => {
          holder.socket.emit('player:answer', { value: Math.floor(Math.random() * 4) });
        }, 200 + Math.random() * 500);
      }
      return;
    }
    const kind = payload.phaseData.kind;
    if (kind === 'buzz') {
      // cada jogador buzza com atraso aleatório; quem ficar ativo responde via buzz:queue
      for (const player of players) {
        setTimeout(() => player.socket.emit('player:buzz'), 200 + Math.random() * 1200);
      }
    } else {
      // a Contagem Final tem dreno durante a pergunta — humanos demoram uns segundos
      // a responder (senão nunca drenariam); simulamos isso com um atraso realista
      const delayBase = ROUND === 'finalCountdown' ? 1500 : 100;
      const delaySpread = ROUND === 'finalCountdown' ? 2000 : 600;
      for (const player of players) {
        setTimeout(() => {
          let value;
          if (kind === 'ordering') {
            value = [0, 1, 2, 3].sort(() => Math.random() - 0.5);
          } else if (kind === 'boolean') {
            value = Math.random() < 0.5;
          } else {
            value = Math.floor(Math.random() * 4);
          }
          player.socket.emit('player:answer', { value });
          player.answers++;
        }, delayBase + Math.random() * delaySpread);
      }
    }
  }

  // O Cofre: quem ainda está dentro decide sair ou ficar (um deles deixa passar o prazo)
  if (payload.phase === 'decision' && !payload.phaseData.done) {
    players.filter((player) => payload.phaseData.inside.includes(player.teamId)).forEach((player, i) => {
      if (i === 2) return;
      setTimeout(() => player.socket.emit('player:pick', { kind: 'leave', value: Math.random() < 0.5 }), 150 + Math.random() * 500);
    });
  }

  if (payload.phase === 'stakePick') {
    for (const player of players) {
      setTimeout(() => {
        player.socket.emit('player:pick', { kind: 'stake', value: Math.floor(Math.random() * 4) });
      }, 100 + Math.random() * 500);
    }
  }

  if (payload.phase === 'passPick') {
    const holder = players.find((p) => p.teamId === payload.phaseData.holderTeamId);
    const candidates = payload.phaseData.candidates || [];
    if (holder && candidates.length) {
      setTimeout(() => {
        holder.socket.emit('player:pick', {
          kind: 'pass',
          value: candidates[Math.floor(Math.random() * candidates.length)].teamId,
        });
      }, 300);
    }
  }

  if (payload.phase === 'stealPick') {
    if (payload.phaseData.done) {
      setTimeout(() => adminSocket.emit('admin:next'), 300);
    } else {
      const thief = players.find((p) => p.teamId === payload.phaseData.thiefTeamId);
      const victims = payload.phaseData.candidates || [];
      if (thief && victims.length) {
        setTimeout(() => {
          thief.socket.emit('player:pick', {
            kind: 'victim',
            value: victims[Math.floor(Math.random() * victims.length)].teamId,
          });
        }, 400);
      }
    }
  }

  if (payload.phase === 'reveal') {
    // rondas auto-conduzidas (chaoCai, cofre, finale) avançam sozinhas; nas outras o admin avança
    if (!['chaoCai', 'cofre', 'finalCountdown'].includes(ROUND)) {
      setTimeout(() => adminSocket.emit('admin:next'), 300);
    }
  }

  if (payload.phase === 'scoreboard') {
    setTimeout(() => adminSocket.emit('admin:next'), 300);
  }
});

// fila de buzz: o jogador ativo responde ao calhas
adminSocket.on('buzz:queue', (queueState) => {
  const active = players.find((p) => p.teamId === queueState.activeTeamId);
  if (active) {
    setTimeout(() => {
      active.socket.emit('player:answer', { value: Math.floor(Math.random() * 4) });
    }, 300 + Math.random() * 500);
  }
});

// 6. começa a ronda. Algumas rondas precisam de pontos de partida:
//    bomba (explosão clampava a 0) e finale (senão elimina-se logo)
if (ROUND === 'bomb' || ROUND === 'finalCountdown') {
  const seed = ROUND === 'finalCountdown' ? [80, 200, 400] : [100, 100, 100];
  players.forEach((player, i) => {
    adminSocket.emit('admin:adjustScore', { teamId: player.teamId, delta: seed[i] ?? 100 });
  });
}
adminSocket.emit('admin:startRound', { roundType: ROUND });

// o finale termina o JOGO (não a ronda) — espera por game:ended
const FINALE = ROUND === 'finalCountdown';

// 7. espera pelo fim e valida
await new Promise((resolve) => {
  const check = setInterval(() => {
    if ((FINALE && gameEnded) || (!FINALE && roundEnded)) {
      clearInterval(check);
      resolve();
    }
  }, 100);
});

const EXPECTED = {
  fastFinger: { questions: 6, categoryPick: true }, // 2 blocos x 3
  ordering: { questions: 3, categoryPick: true },
  chaoCai: { loose: true, minReveals: 3 }, // 3 ondas, n.º de perguntas por onda varia
  cofre: { loose: true, minReveals: 2 }, // 2 assaltos, pelo menos uma pergunta cada
  pointThief: { questions: 6, categoryPick: true }, // 2 blocos x 3
  highStakes: { questions: 4, categoryPick: false, minQuestions: 4 },
  bomb: { minReveals: 3, categoryPick: true, loose: true },
  reflex: { loose: true, minReveals: 0, noReveal: true },
  wheel: { loose: true, minReveals: 4 }, // nem todos os desafios têm pergunta
  dart: { loose: true, minReveals: 2 }, // pode acabar antes das 10 (eliminações)
  finalCountdown: { loose: true, minReveals: 1, finale: true },
};
const expected = EXPECTED[ROUND] || { questions: 1 };

const questionPhases = phases.filter((p) => p === 'question').length;
const revealPhases = phases.filter((p) => p === 'reveal').length;

if (expected.loose) {
  // rondas com contagem imprevisível (bomba: rastilho aleatório; reflexo: sem reveal)
  const minReveals = expected.minReveals ?? 1;
  if (revealPhases < minReveals) {
    fail(`esperava >=${minReveals} reveals, houve ${revealPhases}`);
  }
} else {
  if (questionPhases !== expected.questions) {
    fail(`esperava ${expected.questions} perguntas, houve ${questionPhases}`);
  }
  if (revealPhases !== expected.questions) {
    fail(`esperava ${expected.questions} reveals, houve ${revealPhases}`);
  }
}
if (expected.categoryPick && !phases.includes('categoryPick')) fail('nunca houve escolha de categoria');
if (expected.media && !phases.includes('media')) fail('nunca houve fase de media');
if (!phases.includes('scoreboard')) fail('nunca chegou ao scoreboard');
// reflexo com buzz aleatório pode legitimamente não pontuar; nas outras é impossível
if (!expected.noReveal && scoreEvents === 0) {
  fail('nenhum ponto foi atribuído na ronda inteira (estatisticamente impossível)');
}

if (expected.finale) {
  if (!gameEnded) fail('finale não emitiu game:ended');
  if (!gameEnded.finalLeaderboard) fail('game:ended sem finalLeaderboard');
  if (!gameEnded.winner) fail('finale sem vencedor');
  log(`vencedor do jogo: ${gameEnded.winner.name} (${gameEnded.winner.score} pts)`);
} else {
  if (!roundEnded.leaderboard) fail('round:ended sem leaderboard');
  log(`leaderboard final: ${roundEnded.leaderboard.map((t) => `${t.name}=${t.score}`).join(', ')}`);
}

log(`perguntas: ${questionPhases}, reveals: ${revealPhases}, eventos de pontos: ${scoreEvents}`);
console.log('✅ SMOKE PASS — ronda completa de ponta a ponta');
clearTimeout(timeout);
process.exit(0);
