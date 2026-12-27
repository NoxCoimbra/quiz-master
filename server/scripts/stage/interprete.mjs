// Fotografa Palavras Proibidas fase a fase. Uso: node scripts/stage/interprete.mjs [animated|classic] [pasta] [equipas] [pt|en]
import { startStage } from './harness.mjs';
import { checkAlive, checkHidden, finish, reloadTv } from './checks.mjs';

const mode = process.argv[2] || 'animated';
const s = await startStage({
  teams: Number(process.argv[4]) || 6,
  mode,
  lang: process.argv[5] || 'pt',
  port: 3852,
  out: process.argv[3] || `/tmp/stage-shots/interprete-${mode}`,
});

async function ask() {
  const question = s.phase('question');
  s.admin.next();
  const { phaseData } = await question;
  await s.sleep(300);
  const describer = s.player(phaseData.describerTeamId);
  // o segredo do telemóvel traz o índice certo e as proibidas deste servidor
  const secret = Object.values(describer.secrets).at(-1);
  return { describer, secret, guessers: s.players.filter((p) => p !== describer) };
}

await s.startRound('interprete');
await s.shot('intro', 1500);

// ── carta 1: uns acertam, outros não ──
let card = await ask();
await s.shot('a-descrever', 2000);
await checkAlive(s, 'pergunta');
const authored = card.secret.forbidden.filter((word) => !card.secret.correctText.includes(word));
await checkHidden(s, 'palavras proibidas durante a pergunta', authored);
card.guessers.slice(0, 2).forEach((p) => p.answer(card.secret.correct));
card.guessers.slice(2, 3).forEach((p) => p.answer((card.secret.correct + 1) % 6));
await s.shot('respostas-a-chegar', 1500);
let reveal = s.phase('reveal');
s.admin.reveal();
await reveal;
await s.shot('carta-a-virar', 250);
await s.shot('acertaram', 3500);
await reloadTv(s);
await s.shot('acertaram-depois-de-reload', 500);

// ── carta 2: ninguém acerta → alçapão ──
card = await ask();
reveal = s.phase('reveal', 40000);
card.guessers.slice(1).forEach((p) => p.answer((card.secret.correct + 2) % 6));
await reloadTv(s);
await s.shot('pergunta-depois-de-reload', 0);
card.guessers[0].answer((card.secret.correct + 2) % 6);
await reveal;
await s.shot('ninguem-acertou', 4500);

// ── carta 3: todos acertam ──
card = await ask();
reveal = s.phase('reveal');
card.guessers.forEach((p) => p.answer(card.secret.correct));
await reveal;
await s.shot('todos-acertaram', 4500);
await finish(s);
