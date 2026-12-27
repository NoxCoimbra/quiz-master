// Fotografa O Batoteiro fase a fase. Uso: node scripts/stage/batoteiro.mjs [animated|classic] [pasta] [equipas] [pt|en]
import { startStage } from './harness.mjs';
import { checkAlive, finish, reloadTv } from './checks.mjs';

const mode = process.argv[2] || 'animated';
const s = await startStage({
  teams: Number(process.argv[4]) || 6,
  mode,
  lang: process.argv[5] || 'pt',
  port: 3851,
  out: process.argv[3] || `/tmp/stage-shots/batoteiro-${mode}`,
});
const { banks } = (await import('../../src/questions/index.js')).default;
// as opções são baralhadas por processo: o índice certo acha-se pelo texto
const correctOf = (question) => {
  const mine = banks.choice.find((q) => q.id === question.id);
  return question.options.indexOf(mine.options[mine.correct]);
};
const visual = (question) => question.media && question.media.type !== 'audio';
const resolved = (p) => p.phase === 'vote' && !!p.phaseData.done;
const voting = (p) => p.phase === 'vote' && !p.phaseData.done;
// o batoteiro é quem recebeu o segredo desta pergunta
const cheaterOf = (question) => s.players.find((p) => Object.values(p.secrets).some((x) => x?.questionId === question.id));

async function ask() {
  const question = s.phase('question');
  s.admin.next();
  const q = (await question).phaseData.question;
  await s.sleep(300);
  return { q, correct: correctOf(q), cheater: cheaterOf(q) };
}

await s.startRound('batoteiro');
await s.shot('intro', 1500);
const intro = s.phase('question');
s.admin.next();
const first = (await intro).phaseData.question;
await s.sleep(300);
let turn = { q: first, correct: correctOf(first), cheater: cheaterOf(first) };

// ── 1.ª pergunta: apanhado por alguns, com setas cruzadas ──
// promessas de fase ANTES das fotografias: o GL por software é lento
let reveal = s.phase('reveal', 60000);
let vote = s.phase(voting, 60000);
s.players.slice(0, 3).forEach((p) => p.answer(turn.correct));
await s.shot('pergunta', 2500);
s.players.slice(3, -1).forEach((p, i) => p.answer((turn.correct + 1 + (i % 2)) % 4));
s.admin.reveal();
await reveal;
await s.shot('reveal-respostas', 1000);
await vote;
let end = s.phase(resolved, 40000);
await s.shot('votacao-vazia', 1500);
const voters = s.players.filter((p) => p !== turn.cheater);
const scapegoat = voters[0];
voters.slice(0, -1).forEach((p, i) => p.pick('vote', i % 2 || p === scapegoat ? turn.cheater.teamId : scapegoat.teamId));
await s.shot('votacao-a-meio', 1500);
voters.at(-1).pick('vote', scapegoat.teamId);
await end;
await s.shot('setas', 2300);
await s.shot('holofote', s.players.length > 6 ? 1000 : 700);
await s.shot('apanhado', 4500);
await reloadTv(s);
await s.shot('apanhado-depois-de-reload', 500);

// ── 2.ª pergunta: escapa a todos ──
turn = await ask();
s.players.forEach((p) => p.answer(p === turn.cheater ? (turn.correct + 1) % 4 : turn.correct));
await s.phase(voting, 40000);
const innocents = s.players.filter((p) => p !== turn.cheater);
end = s.phase(resolved, 25000);
const wrongVote = (p, i) => p.pick('vote', innocents[(i + 1) % innocents.length].teamId);
innocents.slice(0, -1).forEach(wrongVote);
await reloadTv(s);
await s.shot('votacao-depois-de-reload', 0);
wrongVote(innocents.at(-1), innocents.length - 1);
await end;
await s.shot('todos-ao-lado', 3400);
await s.shot('escapou', 6500);

// ── até apanhar uma pergunta com imagem (outra ronda, se for preciso) ──
for (let tries = 0; tries < 12; tries++) {
  if (s.round.questionNumber >= s.round.totalQuestions) {
    s.admin.endRound();
    await s.sleep(600);
    await s.startRound('batoteiro');
  }
  turn = await ask();
  if (visual(turn.q)) {
    s.players[0].answer(0);
    await s.shot('pergunta-com-imagem', 3000);
    vote = s.phase(voting, 40000);
    s.admin.reveal();
    await s.shot('reveal-com-imagem', 1200);
    await vote;
    break;
  }
  vote = s.phase(voting, 40000);
  s.admin.reveal();
  await vote;
  end = s.phase(resolved, 40000);
  s.admin.skip();
  await end;
  if (tries === 0) await s.shot('ninguem-votou', 4500);
}
await checkAlive(s, 'pergunta');
await finish(s);
