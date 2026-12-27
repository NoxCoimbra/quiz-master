const { test } = require('node:test');
const assert = require('node:assert');
const OQueEIstoRound = require('../../src/rounds/OQueEIstoRound');
const { Phase } = require('../../src/core/Round');
const { createRoundHarness } = require('../helpers');
const { banks, imageLedCategories } = require('../../src/questions');

function start(h) {
  h.round.onStart();
  h.round.onAdminNext();
  assert.equal(h.round.phase, Phase.QUESTION);
}

const phase = (h) => h.lastEvent('round:phase');
const data = (h) => phase(h).phaseData;
const bankItem = (h) => banks.choice.find((item) => item.id === h.round.currentQuestion.id);
const correctOf = (h) => bankItem(h).correct;
const wrongOf = (h) => (correctOf(h) + 1) % 4;
const byTeam = (reveal) => Object.fromEntries(reveal.perTeam.map((p) => [p.teamId, p]));

test('oQueEIsto: a pergunta arranca a recuar, sem opções, com foco longe das margens', () => {
  const h = createRoundHarness(OQueEIstoRound, 'oQueEIsto', { teams: 3 });
  start(h);
  const p = phase(h);
  const d = p.phaseData;
  assert.equal(d.kind, 'zoomBuzz');
  assert.deepEqual(d.zoom, { progressStart: 0, totalMs: 22000, startZoom: 9, focus: d.zoom.focus, running: true });
  assert.ok(d.zoom.focus.x >= 0.25 && d.zoom.focus.x <= 0.75);
  assert.ok(d.zoom.focus.y >= 0.25 && d.zoom.focus.y <= 0.75);
  assert.equal(d.value, 50);
  assert.equal(d.maxPoints, 50);
  assert.equal(d.minPoints, 15);
  assert.equal(d.activeTeamId, null);
  assert.deepEqual(d.lockedOut, []);
  assert.equal(d.options, undefined, 'as opções não vão para o ar enquanto a imagem recua');
  assert.equal(d.question.options, undefined);
  assert.equal(d.question.correct, undefined);
  assert.equal(d.question.media.type, 'image');
  assert.equal(p.durationMs, 22000);
  assert.equal(p.questionNumber, 1);
  assert.equal(p.totalQuestions, 6);
});

test('oQueEIsto: só sorteia perguntas de imagem dos temas em que a imagem é a pergunta', () => {
  const h = createRoundHarness(OQueEIstoRound, 'oQueEIsto', { teams: 1 });
  h.round.onStart();
  const categories = imageLedCategories(h.roundCfg.imageLedRatio);
  assert.equal(h.round.questions.length, 6);
  for (const q of h.round.questions) {
    assert.equal(q.media.type, 'image');
    assert.ok(categories.includes(q.category));
  }
});

test('oQueEIsto: buzz congela a imagem; certa vale mais quanto mais cedo', () => {
  const h = createRoundHarness(OQueEIstoRound, 'oQueEIsto', { teams: 3 });
  const [t1, t2] = h.teamIds;
  start(h);
  h.clock.advance(11000); // metade do recuo
  assert.deepEqual(h.round.onBuzz(t1), { accepted: true });
  const frozen = phase(h);
  assert.equal(frozen.phase, Phase.QUESTION);
  assert.equal(frozen.phaseData.zoom.running, false);
  assert.equal(frozen.phaseData.zoom.progressStart, 0.5);
  assert.equal(frozen.phaseData.activeTeamId, t1);
  assert.equal(frozen.phaseData.activeTeamName, 'Equipa 1');
  assert.equal(frozen.phaseData.options.length, 4);
  assert.equal(frozen.phaseData.value, 33); // round(50 − 35 × 0.5) = round(32.5)
  assert.equal(frozen.durationMs, 8000);
  assert.equal(h.round.getPrivateFor(t1).isActive, true);
  assert.equal(h.round.getPrivateFor(t2).isActive, false);

  // sem fila: outro buzz é recusado; só o ativo responde
  assert.equal(h.round.onBuzz(t2).accepted, false);
  assert.equal(h.round.onAnswer(t2, correctOf(h)).reason, 'nao_e_a_tua_vez');
  assert.equal(h.round.onAnswer(t1, 9).reason, 'valor_invalido');

  h.clock.advance(5000); // parado: o valor não desce enquanto pensa
  assert.equal(h.round.onAnswer(t1, correctOf(h)).accepted, true);
  assert.equal(h.round.phase, Phase.REVEAL);
  const reveal = data(h);
  assert.equal(reveal.winnerTeamId, t1);
  assert.equal(reveal.winnerName, 'Equipa 1');
  assert.equal(reveal.value, 33);
  assert.equal(reveal.progress, 0.5);
  assert.equal(reveal.correct, correctOf(h));
  assert.equal(reveal.correctText, bankItem(h).options[correctOf(h)]);
  assert.equal(reveal.question.options.length, 4);
  const per = byTeam(reveal);
  assert.deepEqual(per[t1], { teamId: t1, answered: true, correct: true, delta: 33 });
  assert.deepEqual(per[t2], { teamId: t2, answered: false, correct: false, delta: 0 });
  assert.equal(h.state.getTeam(t1).score, 33);
});

test('oQueEIsto: buzz logo no início vale o máximo; no fim vale o mínimo', () => {
  const h = createRoundHarness(OQueEIstoRound, 'oQueEIsto', { teams: 2 });
  const [t1, t2] = h.teamIds;
  start(h);
  h.round.onBuzz(t1);
  h.round.onAnswer(t1, correctOf(h));
  assert.equal(h.state.getTeam(t1).score, 50);

  h.round.onAdminNext();
  assert.equal(h.round.phase, Phase.QUESTION);
  assert.equal(phase(h).questionNumber, 2);
  h.clock.advance(21999);
  h.round.onBuzz(t2);
  h.round.onAnswer(t2, correctOf(h));
  assert.equal(h.state.getTeam(t2).score, 15);
});

test('oQueEIsto: errar custa pontos, bloqueia e o recuo continua de onde parou', () => {
  const h = createRoundHarness(OQueEIstoRound, 'oQueEIsto', { teams: 3 });
  const [t1, t2] = h.teamIds;
  h.state.getTeam(t1).score = 100;
  start(h);
  h.clock.advance(5500); // progress 0.25
  h.round.onBuzz(t1);
  h.clock.advance(3000);
  h.round.onAnswer(t1, wrongOf(h));
  assert.equal(h.state.getTeam(t1).score, 90);
  const resumed = phase(h);
  assert.equal(resumed.phase, Phase.QUESTION);
  assert.equal(resumed.phaseData.zoom.running, true);
  assert.equal(resumed.phaseData.zoom.progressStart, 0.25);
  assert.equal(resumed.phaseData.activeTeamId, null);
  assert.equal(resumed.phaseData.options, undefined, 'as opções voltam a sair do ar');
  assert.deepEqual(resumed.phaseData.lockedOut, [t1]);
  assert.equal(resumed.durationMs, 16500, 'o prazo é o recuo que falta');
  assert.equal(h.round.getPrivateFor(t1).lockedOut, true);
  assert.equal(h.round.onBuzz(t1).reason, 'bloqueado');

  // outra equipa ainda pode ganhar, mais tarde e por menos
  h.clock.advance(5500); // progress 0.5
  h.round.onBuzz(t2);
  h.round.onAnswer(t2, correctOf(h));
  const reveal = data(h);
  const per = byTeam(reveal);
  assert.equal(reveal.winnerTeamId, t2);
  assert.deepEqual(per[t1], { teamId: t1, answered: true, correct: false, delta: -10 });
  assert.equal(per[t2].delta, 33);
});

test('oQueEIsto: não responder a tempo depois de carregar conta como errada; nunca abaixo de 0', () => {
  const h = createRoundHarness(OQueEIstoRound, 'oQueEIsto', { teams: 2 });
  const [t1] = h.teamIds;
  h.state.getTeam(t1).score = 4;
  start(h);
  h.round.onBuzz(t1);
  h.clock.advance(8000);
  assert.equal(h.round.phase, Phase.QUESTION);
  assert.equal(data(h).zoom.running, true);
  assert.deepEqual(data(h).lockedOut, [t1]);
  assert.equal(h.state.getTeam(t1).score, 0);
  h.clock.advance(22000); // ninguém mais carrega
  assert.equal(h.round.phase, Phase.REVEAL);
  assert.equal(byTeam(data(h))[t1].delta, -4, 'o delta é o que foi mesmo aplicado');
  assert.equal(data(h).winnerTeamId, null);
});

test('oQueEIsto: ninguém carrega → reveal sem vencedor e sem pontos', () => {
  const h = createRoundHarness(OQueEIstoRound, 'oQueEIsto', { teams: 3 });
  start(h);
  h.clock.advance(21999);
  assert.equal(h.round.phase, Phase.QUESTION);
  h.clock.advance(1);
  assert.equal(h.round.phase, Phase.REVEAL);
  const reveal = data(h);
  assert.equal(reveal.winnerTeamId, null);
  assert.equal(reveal.winnerName, null);
  assert.equal(reveal.progress, 1);
  assert.ok(reveal.perTeam.every((p) => !p.answered && !p.correct && p.delta === 0));
  assert.ok(h.state.leaderboard().every((t) => t.score === 0));
});

test('oQueEIsto: todas as equipas presentes bloqueadas → reveal imediato (as desligadas não contam)', () => {
  const h = createRoundHarness(OQueEIstoRound, 'oQueEIsto', { teams: 3 });
  const [t1, t2, t3] = h.teamIds;
  h.state.getTeam(t3).connected = false;
  start(h);
  h.round.onBuzz(t1);
  h.round.onAnswer(t1, wrongOf(h));
  assert.equal(h.round.phase, Phase.QUESTION);
  h.round.onBuzz(t2);
  h.round.onAnswer(t2, wrongOf(h));
  assert.equal(h.round.phase, Phase.REVEAL);
  assert.equal(data(h).winnerTeamId, null);
});

test('oQueEIsto: uma equipa só — errar acaba a imagem; acertar pontua', () => {
  const h = createRoundHarness(OQueEIstoRound, 'oQueEIsto', { teams: 1 });
  const [t1] = h.teamIds;
  start(h);
  h.round.onBuzz(t1);
  h.round.onAnswer(t1, wrongOf(h));
  assert.equal(h.round.phase, Phase.REVEAL);
  assert.equal(h.state.getTeam(t1).score, 0);
  h.round.onAdminNext();
  h.round.onBuzz(t1);
  h.round.onAnswer(t1, correctOf(h));
  assert.equal(h.state.getTeam(t1).score, 50);
});

test('oQueEIsto: admin skip / forceReveal a meio → reveal sem vencedor, mesmo com alguém a responder', () => {
  const h = createRoundHarness(OQueEIstoRound, 'oQueEIsto', { teams: 2 });
  const [t1] = h.teamIds;
  start(h);
  h.clock.advance(11000);
  h.round.onAdminSkip();
  assert.equal(h.round.phase, Phase.REVEAL);
  assert.equal(data(h).winnerTeamId, null);
  assert.equal(data(h).progress, 0.5);

  h.round.onAdminNext();
  h.round.onBuzz(t1);
  h.round.onAdminReveal();
  assert.equal(h.round.phase, Phase.REVEAL);
  assert.equal(byTeam(data(h))[t1].delta, 0);
  h.clock.advance(60000); // o prazo de resposta morreu com a fase
  assert.equal(h.round.phase, Phase.REVEAL);
  assert.equal(h.state.getTeam(t1).score, 0);
});

test('oQueEIsto: quem estava a responder é removido → o recuo retoma; removida a única por bloquear → reveal', () => {
  const h = createRoundHarness(OQueEIstoRound, 'oQueEIsto', { teams: 3 });
  const [t1, t2, t3] = h.teamIds;
  start(h);
  h.clock.advance(4400); // progress 0.2
  h.round.onBuzz(t1);
  h.round.onTeamRemoved(t1); // ordem real: o Game avisa a ronda e só depois tira a equipa
  h.state.removeTeam(t1);
  assert.equal(h.round.phase, Phase.QUESTION);
  assert.equal(data(h).zoom.running, true);
  assert.equal(data(h).zoom.progressStart, 0.2);
  assert.equal(data(h).activeTeamId, null);
  h.clock.advance(8000); // o prazo de resposta antigo não dispara nada
  assert.equal(h.round.phase, Phase.QUESTION);

  h.round.onBuzz(t2);
  h.round.onAnswer(t2, wrongOf(h));
  assert.equal(h.round.phase, Phase.QUESTION);
  h.round.onTeamRemoved(t3); // ordem real: o Game avisa a ronda e só depois tira a equipa
  h.state.removeTeam(t3);
  assert.equal(h.round.phase, Phase.REVEAL, 'só sobra quem já errou');
  assert.deepEqual(data(h).perTeam.map((p) => p.teamId), [t2]);
});

test('oQueEIsto: inputs fora de fase são recusados', () => {
  const h = createRoundHarness(OQueEIstoRound, 'oQueEIsto', { teams: 2 });
  const [t1] = h.teamIds;
  h.round.onStart();
  assert.equal(h.round.onBuzz(t1).accepted, false);
  assert.equal(h.round.onAnswer(t1, 0).accepted, false);
  h.round.onAdminNext();
  assert.equal(h.round.onAnswer(t1, 0).reason, 'nao_e_a_tua_vez', 'ninguém responde sem carregar');
  assert.equal(h.round.onBuzz('nao-existe').accepted, false);
  h.round.onBuzz(t1);
  h.round.onAnswer(t1, correctOf(h));
  assert.equal(h.round.onBuzz(t1).reason, 'fora_de_tempo');
});

test('oQueEIsto: 6 imagens sem repetir e acaba na classificação', () => {
  const h = createRoundHarness(OQueEIstoRound, 'oQueEIsto', { teams: 2 });
  start(h);
  const seen = new Set();
  let guard = 0;
  while (h.round.phase !== Phase.SCOREBOARD && guard++ < 20) {
    const id = data(h).question.id;
    assert.ok(!seen.has(id), 'imagem repetida');
    seen.add(id);
    h.clock.advance(22000);
    assert.equal(h.round.phase, Phase.REVEAL);
    h.round.onAdminNext();
  }
  assert.equal(seen.size, 6);
  assert.equal(h.round.phase, Phase.SCOREBOARD);
  assert.ok(h.round.isFinished());
});
