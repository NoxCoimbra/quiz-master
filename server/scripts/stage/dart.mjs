// Fotografa Lança o Dardo. Uso: node scripts/stage/dart.mjs [animated|classic] [pasta] [equipas] [none|image|audio|video]
import { startRigged } from './rigged.mjs';

const mode = process.argv[2] || 'animated';
const out = process.argv[3] || `/tmp/stage-shots/dart-${mode}`;
const teams = Number(process.argv[4] || 6);
const s = await startRigged({ teams, mode, out, media: process.argv[5] || 'none' });
s.players.forEach((p) => s.admin.adjust(p.teamId, 100));
let target = null;
let onTarget = null;
s.admin.socket.on('dart:target', ({ targetTeamId }) => {
  target = targetTeamId;
  onTarget?.();
});
const nextQuestion = async () => {
  const question = s.phase('question');
  s.admin.next();
  return s.correctOf((await question).phaseData.question);
};
// acerta a pergunta com `thrower` e lança quando o alvo estiver em `victim`
const aim = async (thrower, correct) => {
  const dart = s.phase('dart');
  thrower.answer(correct);
  await dart;
};
const release = async (thrower, victim) => {
  const reveal = s.phase('reveal');
  onTarget = () => target === victim.teamId && (thrower.buzz(), (onTarget = null));
  await reveal;
};
const [a, b, c] = s.players;

await s.startRound('dart');
let correct = await nextQuestion();
await s.shot('pergunta', 2500);
await s.checkMoving('pergunta');
c.answer((correct + 1) % 4);
await s.sleep(300);
await aim(a, correct);
await s.shot('mira', 2000);
await s.reload('mira-tv-religada', 1200);
await release(a, b);
await s.shot('reveal-voo', 250);
await s.shot('reveal-rebenta', 100);
await s.shot('reveal-fim', 2500);
await s.reload('reveal-tv-religada');

correct = await nextQuestion();
await s.shot('pergunta-2', 2000);
await aim(c, correct);
await release(c, b); // 2.º golpe: eliminada
await s.shot('eliminada', 1000);
await s.shot('eliminada-sai', 3500);

correct = await nextQuestion();
await s.shot('pergunta-com-eliminada', 2500);
let reveal = s.phase('reveal');
s.players.filter((p) => p !== b).forEach((p) => p.answer((correct + 1) % 4));
await reveal;
await s.shot('ninguem-acertou', 2000);

correct = await nextQuestion();
await aim(a, correct);
await release(a, a);
await s.shot('autogolo', 2200);

correct = await nextQuestion();
await aim(c, correct);
reveal = s.phase('reveal');
s.admin.skip(); // tal como deixar passar os 10 s
await reveal;
await s.shot('dardo-perdido', 1200);
await s.finish();
