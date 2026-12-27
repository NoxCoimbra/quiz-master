// Fotografa Ordena Lá Isso fase a fase. Uso: node scripts/stage/ordering.mjs [animated|classic] [pasta] [equipas]
import { startRigged } from './rigged.mjs';

const mode = process.argv[2] || 'animated';
const out = process.argv[3] || `/tmp/stage-shots/ordering-${mode}`;
const teams = Number(process.argv[4] || 6);
const s = await startRigged({ teams, mode, out });
const swap = (order, a, b) => order.map((v, i) => (i === a ? order[b] : i === b ? order[a] : v));

await s.startRound('ordering');
let pick = s.phase('categoryPick');
s.admin.next();
pick = await pick;
let question = s.phase('question');
s.player(pick.phaseData.chooserTeamId).pick('category', pick.phaseData.options[0]);
let q = (await question).phaseData.question;
let order = s.orderOf(q);
await s.shot('pergunta', 2500);
await s.checkMoving('pergunta');
let reveal = s.phase('reveal', 90000); // com 2 equipas, a última resposta já o dispara
// misto: 2 perfeitas, 1 com duas trocadas, 1 toda ao contrário, o resto não responde
s.players[0].answer(order);
s.players[1].answer(order);
s.players[2]?.answer(swap(order, 2, 3));
s.players[3]?.answer([...order].reverse());
await s.shot('metade-respondeu', 1500);
await s.reload('pergunta-tv-religada');
s.admin.reveal();
await reveal;
await s.shot('reveal-separador', 700);
await s.shot('reveal-a-meio', 1200);
await s.shot('reveal-fim', 5000);
await s.reload('reveal-tv-religada');

// 2.ª pergunta: ninguém acerta tudo · 3.ª: todos acertam
for (const [name, valueOf] of [['ninguem', (o, i) => (i % 2 ? [...o].reverse() : [o[1], o[2], o[3], o[0]])], ['todos', (o) => o]]) {
  question = s.phase('question');
  s.admin.next();
  q = (await question).phaseData.question;
  order = s.orderOf(q);
  reveal = s.phase('reveal');
  s.players.forEach((p, i) => p.answer(valueOf(order, i)));
  await reveal;
  await s.shot(`reveal-${name}`, 8500);
}
await s.finish();
