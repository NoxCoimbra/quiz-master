// Fotografa A Cadeia fase a fase. Uso: node scripts/stage/cadeia.mjs [animated|classic] [pasta] [equipas] [pt|en]
import { startStage } from './harness.mjs';
import { checkAlive, finish, reloadTv } from './checks.mjs';

const mode = process.argv[2] || 'animated';
const s = await startStage({
  teams: Number(process.argv[4]) || 6,
  mode,
  lang: process.argv[5] || 'pt',
  port: 3853,
  out: process.argv[3] || `/tmp/stage-shots/cadeia-${mode}`,
});
const { banks } = (await import('../../src/questions/index.js')).default;

// itens certos pelo TEXTO: a ordem pode ser outra no processo do servidor
const freeItems = (data, wantCorrect) => {
  const list = banks.lista.find((l) => l.text === data.list.text);
  const right = new Set(list.correct.map((i) => list.items[i]));
  const taken = new Set(data.picked.map((p) => p.index));
  return data.list.items.map((item, i) => ({ item, i })).filter(({ item, i }) => right.has(item) === wantCorrect && !taken.has(i)).map(({ i }) => i);
};
const changed = () => {
  const id = s.round.phaseId;
  return s.phase((p) => p.phaseId !== id && (p.phase === 'question' || p.phase === 'reveal'), 20000);
};
async function play(kind, value) {
  const next = changed();
  s.player(s.round.phaseData.currentTeamId).pick(kind, value);
  await next;
}
const right = () => play('chain', freeItems(s.round.phaseData, true)[0]);
const wrong = () => play('chain', freeItems(s.round.phaseData, false)[0]);
async function nextList() {
  const next = s.phase('question');
  s.admin.next();
  await next;
}

await s.startRound('cadeia');
await s.shot('intro', 1500);

// ── lista 1: elos, um intruso, um tempo esgotado, fecho na hora certa ──
await nextList();
await s.shot('lista-nova', 1500);
await right();
await s.shot('elo-a-voar', 200);
await right();
await right();
await s.shot('tres-elos', 1500);
await wrong();
await s.shot('intruso-encaixa', 700);
await s.shot('intruso-caiu', 1500);
await checkAlive(s, 'turno');
const timeout = changed();
await timeout; // ninguém joga: tempo esgotado
await s.shot('tempo-esgotado', 1500);
await reloadTv(s);
await s.shot('turno-depois-de-reload', 0);
while (s.round.phase === 'question' && freeItems(s.round.phaseData, true).length) await right();
await s.shot('certas-esgotadas', 1500);
await play('chainStop');
await s.shot('fechou-certo', 3500);
await reloadTv(s);
await s.shot('fechou-certo-depois-de-reload', 0);

// ── lista 2: fecha cedo demais ──
await nextList();
for (let i = 0; i < 4; i++) await right();
await s.sleep(1200);
await play('chainStop');
await s.shot('fechou-cedo', 4500);

// ── lista 3: caem todos menos um ──
await nextList();
await right();
await right();
while (s.round.phase === 'question' && freeItems(s.round.phaseData, false).length) {
  await wrong();
  await s.sleep(300);
}
if (s.round.phase === 'question') await s.shot('muitos-caidos', 2500);
// com poucas equipas espera-se que o tempo elimine as que sobram
while (s.players.length <= 6 && s.round.phase === 'question') await changed();
if (s.round.phase === 'question') {
  const next = changed();
  s.admin.reveal();
  await next;
  await s.shot('fechado-pelo-anfitriao', 3000);
} else {
  await s.shot('ultimo-de-pe', 4000);
}
await finish(s);
