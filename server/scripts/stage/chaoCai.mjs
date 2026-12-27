// Fotografa O Chão Cai fase a fase. Uso: node scripts/stage/chaoCai.mjs [animated|classic] [pasta]
import { startStage } from './harness.mjs';

const mode = process.argv[2] || 'animated';
const s = await startStage({ teams: 6, mode, out: process.argv[3] || `/tmp/stage-shots/chaoCai-${mode}` });
const correctOf = async (id) => (await import('../../src/questions/index.js')).default.banks.boolean.find((q) => q.id === id).correct;

await s.startRound('chaoCai');
await s.shot('intro');
s.admin.next();
let q = await s.phase('question');
let correct = await correctOf(q.phaseData.question.id);
// 3 acertam, 2 erram, 1 não responde
s.players.slice(0, 3).forEach((p) => p.answer(correct));
s.players.slice(3, 5).forEach((p) => p.answer(!correct));
// as promessas de fase criam-se ANTES das fotografias: uma fotografia em GL por
// software demora, e a fase seguinte pode chegar entretanto
let reveal = s.phase('reveal', 20000);
await s.shot('pergunta', 3000);
await reveal;
let next = s.phase('question', 20000);
await s.shot('reveal-corrida', 600);
await s.shot('reveal-queda', 1500);
q = await next;
correct = await correctOf(q.phaseData.question.id);
// só um acerta → ganha a onda
reveal = s.phase('reveal', 20000);
s.players[0].answer(correct);
s.players.slice(1, 3).forEach((p) => p.answer(!correct));
await reveal;
next = s.phase('question', 20000);
await s.shot('onda-ganha', 4500);
await next;
await s.shot('onda-2-regresso', 2500);
console.log('erros de consola:', s.consoleErrors.length ? s.consoleErrors : 'nenhum');
await s.close();
process.exit(0);
