// Fotografa A Bomba: passes, resposta errada e explosão.
// Uso: node scripts/stage/bomb.mjs [animated|classic] [pasta] [pt|en] [equipas]
import { startStage } from './harness.mjs';

const mode = process.argv[2] || 'animated';
const s = await startStage({
  teams: Number(process.argv[5]) || 6,
  mode,
  lang: process.argv[4] || 'pt',
  out: process.argv[3] || `/tmp/stage-shots/bomb-${mode}`,
});
if (process.env.REDUCED_MOTION) await s.page.emulateMedia({ reducedMotion: 'reduce' });
process.env.QUIZ_LANG = process.argv[4] || 'pt'; // o banco daqui tem de estar na língua do servidor
const { banks } = (await import('../../src/questions/index.js')).default;
s.players.forEach((p, i) => s.admin.adjust(p.teamId, 60 + i * 20));
// as opções são baralhadas por processo: a certa acha-se pelo TEXTO
const correctOf = (question) => {
  const mine = banks.choice.find((q) => q.id === question.id);
  return question.options.indexOf(mine.options[mine.correct]);
};
const answer = (right) => {
  const { holderTeamId, question } = s.round.phaseData;
  s.player(holderTeamId).answer((correctOf(question) + (right ? 0 : 1)) % 4);
};
const reload = async () => {
  await s.page.reload();
  await s.sleep(800);
  await s.page.mouse.click(800, 450);
  await s.sleep(mode === 'animated' ? 3500 : 800);
};

await s.startRound('bomb');
let next = s.phase('categoryPick');
s.admin.next();
const pick = await next;
next = s.phase('question');
s.player(pick.phaseData.chooserTeamId).pick('category', pick.phaseData.options[0]);
await next;
// rastilho de 45–55 s: este guião gasta ~25 s até à recarga
await s.shot('pergunta', 2200);
await s.shot('pergunta-1s-depois', 700);
next = s.phase('passPick');
answer(true);
await next;
await s.shot('salto-no-ar', 450);
await s.shot('salto-recebida', 350);
await s.phase('question');
await s.shot('novo-portador', 900);
answer(false); // errou: fica com ela
await s.shot('errou-fica-com-ela', 900);
next = s.phase('passPick');
answer(true);
await next;
await s.shot('segundo-salto', 450);
await s.phase('question');
await reload();
await s.shot('recarregada-a-meio', 300);
if (s.round.phase !== 'reveal') await s.phase('reveal', 70000);
await s.shot('explosao', 250);
await s.shot('explosao-no-ar', 300);
await s.shot('chamuscado', 1500);
await reload();
await s.shot('explosao-recarregada', 300);
console.log('erros de consola:', s.consoleErrors.length ? s.consoleErrors : 'nenhum');
await s.close();
process.exit(0);
