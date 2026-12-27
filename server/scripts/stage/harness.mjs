// Banco de ensaio para as cenas da TV: arranca o servidor real, liga admin +
// N telemóveis simulados e abre a TV no Chromium (Playwright) para tirar
// fotografias de cada fase. Precisa do cliente compilado (npm run build).
//
// Com vários ensaios ao mesmo tempo, cada um compila para a sua pasta
// (cd client && npx vite build --outDir dist-xyz) e passa-a em `dist`.
//
//   import { startStage } from './harness.mjs';
//   const s = await startStage({ teams: 5, mode: 'animated', out: '/tmp/shots' });
//   await s.startRound('chaoCai');        // INTRO
//   s.admin.next(); await s.phase('question');
//   s.players[0].answer(true); await s.shot('pergunta');
//   await s.close();
import { spawn } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { io } from 'socket.io-client';
import { createRequire } from 'node:module';

// Playwright pode estar instalado globalmente (NODE_PATH): o require encontra-o, o import não.
const { chromium } = createRequire(import.meta.url)('playwright');

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const NAMES = ['Os Bugs', 'As Moléculas', 'Os Pixels', 'Os Cambistas', 'Xutos', 'Equipa Maravilha', 'Os Sábios', 'Nazaré FC'];
// 14 caracteres é o máximo que o servidor aceita (shared/players/limits.json)
export const LONG_NAMES = ['Os Bugs da Noi', 'As Moléculas X', 'Pixels do Alto', 'Os Cambistas 4', 'Xutos & Pontap', 'Maravilhosos 8', 'Sábios de Trás', 'Otorrinolaring'];
export const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

export async function startStage({
  teams = 4,
  mode = 'animated', // 'animated' (3D, a omissão da TV: sem ?mode=) | 'classic' (2D)
  out = '/tmp/stage-shots',
  port = 3900 + Math.floor(Math.random() * 90),
  lang = process.env.QUIZ_LANG || 'pt',
  viewport = { width: 1600, height: 900 },
  names = NAMES, // nomes das equipas (para ensaiar nomes compridos)
  film = false, // true = `film()` disponível: o relógio da página passa a ser comandado
  dist = process.env.CLIENT_DIST || null, // pasta de um build alternativo do cliente
} = {}) {
  const PIN = '1234';
  const url = `http://localhost:${port}`;
  mkdirSync(out, { recursive: true });

  const server = spawn('node', [path.join(__dirname, '../../server.js')], {
    env: { ...process.env, PORT: String(port), ADMIN_PIN: PIN, QUIZ_LANG: lang, ...(dist ? { CLIENT_DIST: dist } : {}) },
    stdio: ['ignore', 'pipe', 'inherit'],
  });
  const stop = () => server.kill();
  process.on('exit', stop);
  await new Promise((resolve, reject) => {
    server.stdout.on('data', (chunk) => chunk.toString().includes('PIN de admin') && resolve());
    server.on('exit', (code) => reject(new Error(`servidor morreu (${code})`)));
    setTimeout(() => reject(new Error('servidor não arrancou em 15s')), 15000);
  });

  const connect = () => io(url, { transports: ['websocket'] });

  // ── admin ──
  const adminSocket = connect();
  let round = null; // última round:phase
  const waiters = [];
  adminSocket.on('round:phase', (payload) => {
    round = payload;
    for (const waiter of [...waiters]) {
      if (waiter.test(payload)) {
        waiters.splice(waiters.indexOf(waiter), 1);
        waiter.resolve(payload);
      }
    }
  });
  await new Promise((resolve, reject) => {
    adminSocket.on('connect', () => adminSocket.emit('client:hello', { role: 'admin', pin: PIN }));
    adminSocket.on('hello:ack', (ack) => (ack.ok ? resolve() : reject(new Error('PIN rejeitado'))));
  });
  const admin = {
    socket: adminSocket,
    next: () => adminSocket.emit('admin:next'),
    reveal: () => adminSocket.emit('admin:reveal'),
    skip: () => adminSocket.emit('admin:skipQuestion'),
    endRound: () => adminSocket.emit('admin:endRound'),
    adjust: (teamId, delta) => adminSocket.emit('admin:adjustScore', { teamId, delta }),
  };

  // ── telemóveis ──
  const players = [];
  const join = async () => {
    const i = players.length;
    const socket = connect();
    const player = {
      socket,
      name: names[i % names.length],
      teamId: null,
      secrets: {},
      answer: (value) => socket.emit('player:answer', { value }),
      buzz: () => socket.emit('player:buzz'),
      pick: (kind, value) => socket.emit('player:pick', { kind, value }),
    };
    socket.onAny((event, payload) => {
      if (event.endsWith(':secret')) player.secrets[event] = payload;
    });
    players.push(player);
    await new Promise((resolve, reject) => {
      socket.on('connect', () => {
        socket.emit('client:hello', { role: 'player' });
        socket.emit('player:join', { name: player.name });
      });
      socket.on('player:joined', (payload) => {
        if (!payload.ok) return reject(new Error(`join falhou: ${payload.code}`));
        player.teamId = payload.teamId;
        resolve();
      });
    });
    return player;
  };
  for (let i = 0; i < teams; i++) await join();

  // ── TV ──
  const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', `--window-size=${viewport.width},${viewport.height}`] });
  const page = await browser.newPage({ viewport, deviceScaleFactor: 1 });
  const consoleErrors = [];
  const fallbacks = []; // fases que caíram na cena 2D de recurso: tem de ficar vazio
  page.on('console', (message) => {
    if (message.type() === 'error') consoleErrors.push(message.text());
    if (message.text().includes('[tv3d] cena 2D')) fallbacks.push(message.text());
  });
  page.on('pageerror', (error) => consoleErrors.push(`pageerror: ${error.message}`));
  // a consola só diz "404": aqui fica o URL que falhou
  page.on('response', (response) => response.status() >= 400 && consoleErrors.push(`HTTP ${response.status()} ${response.url()}`));
  if (film) await page.clock.install();
  await page.goto(`${url}/display${mode === 'animated' ? '' : `?mode=${mode}`}`);
  await sleep(800);
  await page.mouse.click(viewport.width / 2, viewport.height / 2); // "toca no ecrã para começar"
  await sleep(mode === 'animated' ? 6000 : 1500); // modelos a carregar em GL por software

  // Espera pela próxima round:phase que cumpra `test` (nome da fase ou função).
  const phase = (test, timeoutMs = 30000) => {
    const matches = typeof test === 'function' ? test : (payload) => payload.phase === test;
    return new Promise((resolve, reject) => {
      const waiter = { test: matches, resolve };
      waiters.push(waiter);
      setTimeout(() => {
        if (waiters.includes(waiter)) reject(new Error(`timeout à espera da fase ${test} (estava em ${round?.phase})`));
      }, timeoutMs);
    });
  };

  let shotNo = 0;
  let held = false;
  return {
    url,
    page,
    admin,
    players,
    consoleErrors,
    fallbacks,
    join, // mais uma equipa a entrar com a TV já aberta
    sleep,
    phase,
    get round() {
      return round;
    },
    player: (teamId) => players.find((p) => p.teamId === teamId),
    async startRound(roundType) {
      const intro = phase('intro');
      adminSocket.emit('admin:startRound', { roundType });
      return intro;
    },
    // settleMs: tempo para a cena assentar (o GL por software anda a ~5 fps)
    async shot(name, settleMs = 2500) {
      await sleep(settleMs);
      const file = path.join(out, `${String(++shotNo).padStart(2, '0')}-${name}.png`);
      await page.screenshot({ path: file });
      console.log('📸', file);
      return file;
    },
    // Sequência de fotogramas com o relógio da página parado e avançado à mão: `stepMs`
    // de tempo de jogo entre cada um, por mais lento que seja o GL por software. O
    // servidor continua em tempo real — as fases têm de ser compridas (rig.cjs, STAGE_SLOW).
    async film(name, { frames = 12, stepMs = 150, skipMs = 0 } = {}) {
      const dir = path.join(out, name);
      mkdirSync(dir, { recursive: true });
      await this.hold();
      if (skipMs) await page.clock.runFor(skipMs);
      for (let i = 0; i < frames; i++) {
        await page.screenshot({ path: path.join(dir, `${String(i).padStart(2, '0')}.png`) });
        await page.clock.runFor(stepMs);
      }
      console.log('🎬', dir);
      return dir;
    },
    // Pára o relógio da página (chamar ANTES do que se quer filmar desde o 1.º instante).
    async hold() {
      if (held) return;
      held = true;
      // o relógio continua a andar até ao comando chegar: com a máquina ocupada, mais folga
      for (const slack of [400, 1200, 4000]) {
        const done = await page.evaluate(() => Date.now()).then((now) => page.clock.pauseAt(new Date(now + slack))).then(() => true, () => false);
        if (done) return;
      }
      throw new Error('não consegui parar o relógio da página');
    },
    async resume() {
      held = false;
      await page.clock.resume();
    },
    async close() {
      await browser.close();
      adminSocket.close();
      players.forEach((p) => p.socket.close());
      stop();
    },
  };
}
