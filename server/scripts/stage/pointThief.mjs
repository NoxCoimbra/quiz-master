// Fotografa O Ladrão de Pontos (buzz → resposta → roubo). Uso: node scripts/stage/pointThief.mjs [animated|classic] [pasta]
import { startStage } from './harness.mjs';

const mode = process.argv[2] || 'animated';
const s = await startStage({ teams: 5, mode, out: process.argv[3] || `/tmp/stage-shots/pointThief-${mode}` });
const { banks } = (await import('../../src/questions/index.js')).default;
s.players.forEach((p, i) => s.admin.adjust(p.teamId, 40 + i * 20));

await s.startRound('pointThief');
let pick = s.phase('categoryPick');
s.admin.next();
pick = await pick;
let question = s.phase('question');
s.player(pick.phaseData.chooserTeamId).pick('category', pick.phaseData.options[0]);
question = await question;
// as opções são baralhadas ao carregar o banco (por processo): o índice certo
// acha-se pelo TEXTO, não pelo índice deste processo
const mine = banks.choice.find((q) => q.id === question.phaseData.question.id);
const correct = question.phaseData.question.options.indexOf(mine.options[mine.correct]);

await s.shot('pergunta-a-espera-de-buzz', 2000);
s.players[1].buzz();
await s.sleep(300);
s.players[2].buzz();
s.players[3].buzz();
await s.shot('fila', 1500);
s.players[1].answer((correct + 1) % 4); // erra → passa ao seguinte
await s.shot('errou-passa-a-vez', 1500);
const steal = s.phase('stealPick', 20000);
s.players[2].answer(correct);
await s.shot('certa', 1200);
await steal;
await s.shot('a-escolher-vitima', 1500);
const done = s.phase((p) => p.phase === 'stealPick' && p.phaseData.done);
s.players[2].pick('victim', s.players[4].teamId);
await done;
await s.shot('roubo', 1500);
console.log('erros de consola:', s.consoleErrors.length ? s.consoleErrors : 'nenhum');
await s.close();
process.exit(0);
