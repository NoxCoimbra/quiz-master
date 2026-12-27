// Fotografa O Que É Isto? fase a fase.
// Uso: node scripts/stage/oQueEIsto.mjs [animated|classic] [pasta] [equipas] [pt|en]
import { startStage } from './harness.mjs';

const mode = process.argv[2] || 'animated';
const s = await startStage({
  teams: Number(process.argv[4]) || 8,
  mode,
  out: process.argv[3] || `/tmp/stage-shots/oQueEIsto-${mode}`,
  port: 3933,
  dist: '/workspace/quiz-master/client/dist-oQueEIsto',
  ...(process.argv[5] ? { lang: process.argv[5] } : {}),
});
// As opções são baralhadas ao carregar o banco, POR PROCESSO: o índice certo
// deste processo não é o do servidor. Compara-se pelo TEXTO da resposta certa.
const { banks } = (await import('../../src/questions/index.js')).default;
const correctText = (id) => {
  const q = banks.choice.find((item) => item.id === id);
  return q.options[q.correct];
};
const frozen = (teamId) => (p) => p.phase === 'question' && p.phaseData.activeTeamId === teamId;
const running = (p) => p.phase === 'question' && p.phaseData.zoom?.running;

await s.startRound('oQueEIsto');
await s.shot('intro');
// as promessas de fase criam-se ANTES das fotografias (o GL por software é lento)
let q = s.phase('question');
s.admin.next();
q = await q;
await s.shot('recuo-inicio', 1500);

// a 1.ª equipa carrega e erra; a 2.ª carrega e não responde (timeout)
let wait = s.phase(frozen(s.players[0].teamId));
s.players[0].buzz();
let f = await wait;
await s.shot('a-responder', 1500);
const right = f.phaseData.options.indexOf(correctText(f.phaseData.question.id));
wait = s.phase(running);
s.players[0].answer((right + 1) % 4);
await wait;
await s.shot('errou-recuo-continua', 2500);

if (s.players.length > 2) {
  wait = s.phase(frozen(s.players[2].teamId));
  s.players[2].buzz();
  await wait;
  wait = s.phase(running, 20000);
  await s.shot('segunda-a-responder', 1000);
  await wait; // 8 s sem resposta
}

// outra equipa carrega e acerta
const winner = s.players[Math.min(1, s.players.length - 1)];
wait = s.phase((p) => frozen(winner.teamId)(p) || p.phase === 'reveal');
winner.buzz();
f = await wait;
let reveal = s.phase('reveal');
if (f.phase === 'question') winner.answer(f.phaseData.options.indexOf(correctText(f.phaseData.question.id)));
reveal = await reveal;
console.log('reveal 1:', reveal.phaseData.correctText, '→', reveal.phaseData.winnerName, reveal.phaseData.value);
await s.shot('reveal-certa', 3500);

// 2.ª imagem: ninguém carrega; a meio o admin revela
q = s.phase('question');
s.admin.next();
await q;
await s.shot('imagem-2-meio', 9000);
reveal = s.phase('reveal');
s.admin.reveal();
await reveal;
await s.shot('reveal-ninguem', 3000);

console.log('erros de consola:', s.consoleErrors.length ? s.consoleErrors : 'nenhum');
await s.close();
process.exit(0);
