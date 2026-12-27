// Fotografa A Contagem Final: dreno, certas/erradas, eliminação e vencedor.
// Uso: node scripts/stage/finalCountdown.mjs [animated|classic] [pasta] [pt|en] [equipas]
import { startStage } from './harness.mjs';

const mode = process.argv[2] || 'animated';
const s = await startStage({
  teams: Number(process.argv[5]) || 6,
  mode,
  lang: process.argv[4] || 'pt',
  out: process.argv[3] || `/tmp/stage-shots/finalCountdown-${mode}`,
});
if (process.env.REDUCED_MOTION) await s.page.emulateMedia({ reducedMotion: 'reduce' });
process.env.QUIZ_LANG = process.argv[4] || 'pt'; // o banco daqui tem de estar na língua do servidor
const { banks } = (await import('../../src/questions/index.js')).default;
s.players.forEach((p, i) => s.admin.adjust(p.teamId, 160 + ((i * 230) % 900)));
const scores = {};
s.admin.socket.on('drain:tick', (tick) => Object.assign(scores, tick.scores));
const correctOf = (question) => {
  const mine = banks.choice.find((q) => q.id === question.id);
  return question.options.indexOf(mine.options[mine.correct]);
};
// as fotografias demoram: garante uma pergunta aberta e com tempo antes de agir
const open = async () => {
  if (s.round.phase !== 'question' || s.round.deadline - Date.now() < 6000) await s.phase('question');
};
const answer = (player, right) => player.answer((correctOf(s.round.phaseData.question) + (right ? 0 : 1)) % 4);
// deixa a equipa com `left` pontos: o dreno trata do resto
const starve = (player, left) => s.admin.adjust(player.teamId, left - (scores[player.teamId] ?? 0));
const reload = async () => {
  await s.page.reload();
  await s.sleep(800);
  await s.page.mouse.click(800, 450);
  await s.sleep(mode === 'animated' ? 3500 : 800);
};
const [first, second, third, ...others] = s.players;

await s.startRound('finalCountdown');
let next = s.phase('question');
s.admin.next();
await next;
await s.shot('dreno', 2600);
await s.shot('dreno-1s-depois', 700);
await open();
answer(first, true);
answer(second, false);
await s.shot('certa-e-errada', 500);
answer(third, true);
next = s.phase('reveal', 20000);
await next;
await s.shot('reveal', 800);

await open();
await s.sleep(1100);
starve(third, 14);
await s.shot('em-perigo', 1300);
starve(third, 1);
const gone = new Promise((resolve) => {
  s.admin.socket.on('drain:tick', (tick) => tick.eliminated.includes(third.teamId) && resolve());
});
await gone;
await s.shot('eliminacao-queda', 250);
await s.shot('eliminada', 1500);
await reload();
await s.shot('recarregada', 300);

// só ficam dois: focos em cima
await open();
await s.sleep(1100);
others.forEach((player) => starve(player, 1));
await s.shot('duelo-final', 3500);
await open();
await s.sleep(1100);
const ended = new Promise((resolve) => s.admin.socket.once('game:ended', resolve));
starve(second, 1);
await ended;
await s.shot('ultima-queda', 300);
await s.shot('vencedor', 3500);
await reload();
await s.shot('vencedor-recarregado', 300);
console.log('erros de consola:', s.consoleErrors.length ? s.consoleErrors : 'nenhum');
await s.close();
process.exit(0);
