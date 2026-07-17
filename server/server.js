const express = require('express');
const http = require('http');
const path = require('path');
const fs = require('fs');
const cors = require('cors');
const { Server } = require('socket.io');

const gameConfig = require('./src/config/gameConfig');
const { validateAll } = require('./src/questions');
const Game = require('./src/core/Game');
const setupSockets = require('./src/sockets');
const { getServerInfo } = require('./src/services/lanInfo');

const PORT = Number(process.env.PORT) || 3000;
const ADMIN_PIN = process.env.ADMIN_PIN || String(Math.floor(1000 + Math.random() * 9000));

// Validação fail-fast: o servidor não arranca com perguntas inválidas.
const errors = validateAll(gameConfig);
if (errors.length > 0) {
  console.error('❌ Perguntas/config inválidas:');
  errors.forEach((e) => console.error('   -', e));
  process.exit(1);
}

const app = express();
app.use(cors());

const server = http.createServer(app);
const io = new Server(server, {
  cors: { origin: true, methods: ['GET', 'POST'] },
});

const game = new Game(io, gameConfig);
setupSockets(io, game, { adminPin: ADMIN_PIN });

// API antes do static/catch-all
app.get('/api/server-info', (_req, res) => {
  res.json(getServerInfo(PORT));
});

app.get('/api/avatars/:teamId', (req, res) => {
  const avatar = game.state.getAvatar(req.params.teamId);
  if (!avatar) return res.status(404).end();
  res.set('Content-Type', avatar.mime);
  res.set('Cache-Control', 'public, max-age=86400, immutable');
  res.send(avatar.buffer);
});

// Produção: serve o build do cliente numa origem única (QR = http://<ip>:3000)
const dist = path.join(__dirname, '../client/dist');
const hasDist = fs.existsSync(path.join(dist, 'index.html'));
if (hasDist) {
  app.use(express.static(dist));
  app.get('*', (_req, res) => res.sendFile(path.join(dist, 'index.html')));
}

server.listen(PORT, '0.0.0.0', () => {
  const info = getServerInfo(PORT);
  console.log('🎮 Quiz Master');
  console.log(`   Servidor: ${info.joinUrl}`);
  console.log(`   PIN de admin: ${ADMIN_PIN}`);
  if (!hasDist) {
    console.log('   ℹ️  Sem build do cliente (client/dist) — em dev abre o Vite em :5173');
  }
});
