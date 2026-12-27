// Fotografa O Território fase a fase. Uso: node scripts/stage/theFloor.mjs [animated|classic] [pasta] [pt|en] [equipas]
// WORST=1: 8 equipas de nome comprido
import { LONG_NAMES, startStage } from './harness.mjs';

const mode = process.argv[2] || 'animated';
const lang = process.argv[4] || 'pt';
const s = await startStage({
  teams: Number(process.argv[5]) || (process.env.WORST ? 8 : 6),
  ...(process.env.WORST ? { names: LONG_NAMES } : {}),
  mode,
  lang,
  out: process.argv[3] || `/tmp/stage-shots/theFloor-${mode}`,
  port: 3911,
});
const { banks } = (await import('../../src/questions/index.js')).default;
const is = (phase, test = () => true) => (payload) => payload.phase === phase && test(payload.phaseData);
const correctIndex = (item) => item.options.indexOf(banks.pairs.find((p) => p.id === item.id).right);

await s.startRound('theFloor');
await s.shot('intro');

// ── duelo 1, com tudo: escolha, apostas, respostas certas e erradas ──
let choose = s.phase(is('duelPick', (d) => d.state === 'choose'));
s.admin.next();
choose = (await choose).phaseData;
let matchup = s.phase(is('duelPick', (d) => d.state === 'matchup'));
await s.shot('escolha', 2500);
s.player(choose.challengerTeamId).pick('challenge', choose.neighbours[0].teamId);
matchup = (await matchup).phaseData;
const outsiders = s.players.filter((p) => ![matchup.challengerTeamId, matchup.defenderTeamId].includes(p.teamId));
outsiders[0].pick('bet', matchup.defenderTeamId);
outsiders[1].pick('bet', matchup.challengerTeamId);
outsiders[2]?.pick('bet', matchup.defenderTeamId);
let duel = s.phase('duel', 20000);
await s.shot('apostas', 2500);
duel = (await duel).phaseData.duel;

// o desafiador acerta → vez do desafiado, que erra
let turn = s.phase(is('duel', (d) => d.duel.itemNumber === 2));
await s.shot('duelo-inicio', 1500);
s.player(duel.activeTeamId).answer(correctIndex(duel.item));
duel = (await turn).phaseData.duel;
turn = s.phase(is('duel', (d) => d.duel.itemNumber === 3));
await s.shot('duelo-certo', 800);
s.player(duel.activeTeamId).answer((correctIndex(duel.item) + 1) % 4);
duel = (await turn).phaseData.duel;
let reveal = s.phase('reveal', 40000);
await s.shot('duelo-errou', 800);
s.admin.skip(); // corta o duelo: perde quem tem menos tempo
await reveal;
await s.shot('resultado-queda', 400);
await s.shot('resultado-viradas', 4000);

// ── os outros duelos a despachar, até às contas finais ──
let guard = 0;
while (!s.round.phaseData.final && guard++ < 30) {
  const current = s.round.phaseId;
  const next = s.phase((payload) => payload.phaseId !== current, 20000);
  if (s.round.phase === 'reveal') s.admin.next();
  else s.admin.skip();
  await next;
  await s.sleep(150);
  if (guard === 2) await s.shot('duelo-2-apostas', 1800);
}
await s.shot('final', 4500);
console.log('erros de consola:', s.consoleErrors.length ? s.consoleErrors : 'nenhum');
await s.close();
process.exit(0);
