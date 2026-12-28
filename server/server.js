const express = require('express');
const http = require('http');
const path = require('path');
const fs = require('fs');
const cors = require('cors');
const { Server } = require('socket.io');

const gameConfig = require('./src/config/gameConfig');
const { validateAll } = require('./src/questions');
const Game = require('./src/core/Game');
const QuestionHistory = require('./src/questions/history');
const ProfileStore = require('./src/profiles/ProfileStore');
const profilesApi = require('./src/profiles/api');
const setupSockets = require('./src/sockets');
const { getServerInfo } = require('./src/services/lanInfo');
const { LANG } = require('./src/config/lang');

const PORT = Number(process.env.PORT) || 3000;
const ADMIN_PIN = process.env.ADMIN_PIN || String(Math.floor(1000 + Math.random() * 9000));

// Um jogo à festa não pode morrer por causa de UMA exceção perdida (um bug numa
// ronda deixava o servidor a meio → todos os ecrãs congelavam sem pista nenhuma).
// Registamos o erro em destaque e MANTEMOS o processo vivo: dá para reiniciar a
// ronda / o jogo e, sobretudo, vê-se no terminal o que rebentou.
process.on('uncaughtException', (err) => {
  console.error('\n🛑 EXCEÇÃO NÃO APANHADA (servidor continua vivo):');
  console.error(err && err.stack ? err.stack : err);
});
process.on('unhandledRejection', (reason) => {
  console.error('\n🛑 PROMESSA REJEITADA SEM CATCH (servidor continua vivo):');
  console.error(reason && reason.stack ? reason.stack : reason);
});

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

const profiles = new ProfileStore();
const game = new Game(io, gameConfig, {
  profiles,
  questionHistory: new QuestionHistory(profiles.dir),
  remoteAvailable: getServerInfo(PORT).remote, // há um URL público (scripts/remote.sh)
  playMode: process.env.PLAY_MODE,
});
setupSockets(io, game, { adminPin: ADMIN_PIN });

// API antes do static/catch-all
app.get('/api/server-info', (_req, res) => {
  res.json({ ...getServerInfo(PORT), lang: LANG });
});

app.use('/api', profilesApi(profiles, gameConfig));

app.get('/api/avatars/:teamId', (req, res) => {
  const avatar = game.state.getAvatar(req.params.teamId);
  if (!avatar) return res.status(404).end();
  res.set('Content-Type', avatar.mime);
  res.set('Cache-Control', 'public, max-age=86400, immutable');
  res.send(avatar.buffer);
});

// Produção: serve o build do cliente numa origem única (QR = http://<ip>:3000)
// CLIENT_DIST: outro build do cliente (ensaios em paralelo — ver scripts/stage/harness.mjs)
const dist = process.env.CLIENT_DIST ? path.resolve(process.env.CLIENT_DIST) : path.join(__dirname, '../client/dist');
const hasDist = fs.existsSync(path.join(dist, 'index.html'));
if (hasDist) {
  app.use(express.static(dist));
  app.get('*', (_req, res) => res.sendFile(path.join(dist, 'index.html')));
}

// Porta ocupada = quase sempre um servidor ANTERIOR ainda vivo (zombie). Isso
// dava o stack feio do EADDRINUSE — e, pior, se o velho continuasse a servir,
// os telemóveis falavam com o servidor errado (ronda "encravada" no 3…2…1).
server.on('error', (err) => {
  if (err.code === 'EADDRINUSE') {
    console.error(`\n🛑 A porta ${PORT} já está ocupada — já há um Quiz Master a correr?`);
    console.error(`   Fecha o outro servidor (ou corre:  lsof -ti:${PORT} | xargs kill -9 ) e tenta de novo.\n`);
    process.exit(1);
  }
  throw err;
});

server.listen(PORT, '0.0.0.0', () => {
  const info = getServerInfo(PORT);
  console.log('🎮 Quiz Master');
  console.log(`   ${info.remote ? 'Jogadores (remoto)' : 'Servidor'}: ${info.joinUrl}`);
  if (info.remote) {
    console.log(`   TV (partilha este ecrã na chamada): http://localhost:${PORT}/display`);
    console.log('   O 1.º telemóvel a entrar é o anfitrião: escolhe as rondas e avança — e joga também.');
  }
  console.log(`   PIN de admin: ${ADMIN_PIN}`);
  console.log(`   Idioma: ${LANG === 'en' ? 'English (QUIZ_LANG=en)' : 'Português'}`);
  if (!hasDist) {
    console.log('   ℹ️  Sem build do cliente (client/dist) — em dev abre o Vite em :5173');
  }
});
