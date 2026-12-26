const express = require('express');
const http = require('http');
const path = require('path');
const fs = require('fs');
const cors = require('cors');
const { Server } = require('socket.io');

const { RoomManager } = require('./rooms/RoomManager');
const setupSockets = require('./sockets');
const { getServerInfo } = require('./services/lanInfo');
const { createKeyedLimiter } = require('./utils/rateLimit');
const { LANG } = require('./config/lang');

const DIST = path.join(__dirname, '../../client/dist');
const SWEEP_MS = 60_000;

// Monta HTTP + socket.io + salas SEM abrir porta nem ler process.env — o arranque
// (server.js) e os testes decidem isso.
function createApp({ gameConfig, port, online = false, adminPin = null, trustProxy = false, rooms: roomOptions = {} }) {
  const app = express();
  app.set('trust proxy', trustProxy ? 1 : false);
  app.use(cors());

  const server = http.createServer(app);
  const io = new Server(server, { cors: { origin: true, methods: ['GET', 'POST'] } });
  const rooms = new RoomManager(io, gameConfig, { online, adminPin, ...roomOptions });
  const failures = createKeyedLimiter({ max: 20, windowMs: 60_000 });
  const creations = createKeyedLimiter({ max: 20, windowMs: 60 * 60_000 });
  setupSockets(io, rooms, { trustProxy, failures });

  app.get('/api/server-info', (_req, res) => {
    res.json({ ...getServerInfo(port), lang: LANG, online });
  });

  app.post('/api/rooms', (req, res) => {
    if (!online) return res.status(404).json({ code: 'modo_festa' });
    if (creations.blocked(req.ip)) return res.status(429).json({ code: 'demasiados_pedidos' });
    const room = rooms.create();
    if (!room) return res.status(503).json({ code: 'servidor_cheio' });
    creations.hit(req.ip);
    return res.status(201).json({ code: room.code, adminPin: room.adminPin });
  });

  app.get('/api/rooms/:code/avatars/:teamId', (req, res) => {
    const avatar = rooms.get(req.params.code)?.game.state.getAvatar(req.params.teamId);
    if (!avatar) return res.status(404).end();
    res.set('Content-Type', avatar.mime);
    res.set('X-Content-Type-Options', 'nosniff');
    res.set('Cache-Control', 'public, max-age=86400, immutable');
    return res.send(avatar.buffer);
  });

  app.use('/api', (_req, res) => res.status(404).json({ code: 'nao_existe' }));

  // Produção: serve o build do cliente numa origem única (QR = http://<ip>:3000)
  const hasClient = fs.existsSync(path.join(DIST, 'index.html'));
  if (hasClient) {
    app.use(express.static(DIST));
    app.get('*', (_req, res) => res.sendFile(path.join(DIST, 'index.html')));
  }

  const sweeper = setInterval(() => {
    rooms.sweep();
    failures.prune();
    creations.prune();
  }, SWEEP_MS);
  sweeper.unref();

  async function close() {
    clearInterval(sweeper);
    rooms.closeAll();
    await new Promise((resolve) => io.close(resolve));
  }

  return { app, server, io, rooms, hasClient, close };
}

module.exports = { createApp };
