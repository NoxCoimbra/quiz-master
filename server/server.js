const gameConfig = require('./src/config/gameConfig');
const { validateAll } = require('./src/questions');
const { createApp } = require('./src/app');
const { getServerInfo } = require('./src/services/lanInfo');
const { LANG } = require('./src/config/lang');

const flag = (value) => ['1', 'true'].includes(String(value || '').toLowerCase());

const PORT = Number(process.env.PORT) || 3000;
const ONLINE = flag(process.env.QUIZ_ONLINE);
const TRUST_PROXY = flag(process.env.TRUST_PROXY);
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

const { server, hasClient, close } = createApp({
  gameConfig,
  port: PORT,
  online: ONLINE,
  adminPin: ADMIN_PIN,
  trustProxy: TRUST_PROXY,
});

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
  if (ONLINE) {
    console.log(`   Modo online: salas a pedido em http://localhost:${PORT}`);
    console.log(`   Idioma: ${LANG}`);
    return;
  }
  console.log(`   ${info.remote ? 'Jogadores (remoto)' : 'Servidor'}: ${info.joinUrl}`);
  if (info.remote) {
    console.log(`   TV (partilha este ecrã na chamada): http://localhost:${PORT}/display`);
    console.log('   O 1.º telemóvel a entrar é o anfitrião: escolhe as rondas e avança — e joga também.');
  }
  console.log(`   PIN de admin: ${ADMIN_PIN}`);
  console.log(`   Idioma: ${LANG === 'en' ? 'English (QUIZ_LANG=en)' : 'Português'}`);
  if (!hasClient) {
    console.log('   ℹ️  Sem build do cliente (client/dist) — em dev abre o Vite em :5173');
  }
});

// deploy/ctrl-C: despede-se dos clientes (que passam logo a "a religar…")
for (const signal of ['SIGTERM', 'SIGINT']) {
  process.once(signal, () => {
    setTimeout(() => process.exit(0), 2000).unref();
    close().finally(() => process.exit(0));
  });
}
