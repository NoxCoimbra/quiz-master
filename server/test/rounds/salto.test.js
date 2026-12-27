const { test } = require('node:test');
const assert = require('node:assert');
const SaltoRound = require('../../src/rounds/SaltoRound');
const { Phase } = require('../../src/core/Round');
const { createRoundHarness } = require('../helpers');
const { banks } = require('../../src/questions');
const { sanitizeValue } = require('../../src/sockets/playerSocket');

function start(h) {
  h.round.onStart();
  h.round.onAdminNext();
  assert.equal(h.round.phase, Phase.QUESTION);
}

// pergunta atual tal como está no banco (com a resposta)
const current = (h) => banks.numeric.find((item) => item.id === h.lastEvent('round:phase').phaseData.question.id);
const byTeam = (reveal) => Object.fromEntries(reveal.perTeam.map((p) => [p.teamId, p]));
// palpite `steps` passos abaixo (ou, negativo, acima) da resposta, dentro do intervalo
const below = (q, steps) => q.answer - steps * q.step;

// Avança até uma pergunta com espaço para `down` passos abaixo e `up` acima da resposta.
function questionWithRoom(h, down, up = 0) {
  for (let guard = 0; guard < 20; guard++) {
    const q = current(h);
    if (q.answer - down * q.step >= q.min && q.answer + up * q.step <= q.max) return q;
    h.round.onAdminNext(); // reveal
    h.round.onAdminNext(); // pergunta seguinte
    assert.equal(h.round.phase, Phase.QUESTION, 'acabaram as perguntas à procura de uma com folga');
  }
  throw new Error('sem pergunta com folga');
}

test('salto: a pergunta pública traz o intervalo mas nunca a resposta', () => {
  const h = createRoundHarness(SaltoRound, 'salto', { teams: 2 });
  start(h);
  const payload = h.lastEvent('round:phase');
  const q = current(h);
  assert.deepEqual(payload.phaseData, {
    question: { id: q.id, text: q.text, category: q.category, unit: q.unit, min: q.min, max: q.max, step: q.step },
    kind: 'numeric',
  });
  assert.equal(payload.durationMs, 30000);
  assert.equal(payload.questionNumber, 1);
  assert.equal(payload.totalQuestions, 5);
});

test('salto: mais perto sem passar ganha; quem passa cai; quem não salta fica a zeros', () => {
  const h = createRoundHarness(SaltoRound, 'salto', { teams: 5, configOverrides: { questionCount: 20 } });
  const [t1, t2, t3, t4, t5] = h.teamIds;
  start(h);
  const q = questionWithRoom(h, 6, 1);
  h.round.onAnswer(t1, below(q, 6)); // 3.º
  h.round.onAnswer(t2, below(q, 1)); // 1.º
  h.round.onAnswer(t3, below(q, 3)); // 2.º
  h.round.onAnswer(t4, below(q, -1)); // passou
  assert.equal(h.round.phase, Phase.QUESTION, 't5 ainda não respondeu');
  h.clock.advance(30000); // t5 não salta
  assert.equal(h.round.phase, Phase.REVEAL);

  const payload = h.lastEvent('round:phase');
  assert.equal(payload.deadline, null, 'o reveal não tem prazo: avança o anfitrião');
  const reveal = payload.phaseData;
  assert.equal(reveal.answer, q.answer);
  assert.equal(reveal.revealMs, 16000);
  assert.equal(reveal.revealAt, h.clock.now());
  const per = byTeam(reveal);
  assert.deepEqual(
    [per[t1], per[t2], per[t3]].map((p) => [p.rank, p.delta, p.correct, p.over]),
    [[3, 10, true, false], [1, 40, true, false], [2, 25, true, false]]
  );
  assert.deepEqual(per[t4], { teamId: t4, answered: true, guess: below(q, -1), over: true, exact: false, rank: null, correct: false, delta: 0 });
  assert.deepEqual(per[t5], { teamId: t5, answered: false, guess: null, over: false, exact: false, rank: null, correct: false, delta: 0 });
  assert.deepEqual(h.teamIds.map((id) => h.state.getTeam(id).score), [10, 40, 25, 0, 0]);

  h.clock.advance(120000);
  assert.equal(h.round.phase, Phase.REVEAL, 'fica no reveal até o anfitrião avançar');
});

test('salto: em cheio dá bónus; palpites iguais partilham o lugar e o seguinte é saltado; 4.º não pontua', () => {
  const h = createRoundHarness(SaltoRound, 'salto', { teams: 5, configOverrides: { questionCount: 20 } });
  const [t1, t2, t3, t4, t5] = h.teamIds;
  start(h);
  const q = questionWithRoom(h, 4);
  h.round.onAnswer(t1, q.answer);
  h.round.onAnswer(t2, q.answer);
  h.round.onAnswer(t3, below(q, 2));
  h.round.onAnswer(t4, below(q, 2));
  h.round.onAnswer(t5, below(q, 4));
  h.clock.advance(599);
  assert.equal(h.round.phase, Phase.QUESTION);
  h.clock.advance(1); // todos responderam → reveal quase imediato
  const per = byTeam(h.lastEvent('round:phase').phaseData);
  assert.deepEqual([t1, t2, t3, t4, t5].map((id) => per[id].rank), [1, 1, 3, 3, 5]);
  assert.deepEqual([t1, t2, t3, t4, t5].map((id) => per[id].delta), [60, 60, 10, 10, 0]);
  assert.equal(per[t1].exact, true);
  assert.equal(per[t3].exact, false);
  assert.equal(per[t5].correct, false, 'aterrou mas fora dos lugares pontuados');
  assert.equal(per[t5].over, false);
  assert.equal(h.state.getTeam(t1).score, 60);
});

test('salto: se todos passarem ou ninguém saltar, ninguém pontua', () => {
  const h = createRoundHarness(SaltoRound, 'salto', { teams: 3, configOverrides: { questionCount: 20 } });
  const [t1, t2] = h.teamIds;
  start(h);
  const q = questionWithRoom(h, 0, 2);
  h.round.onAnswer(t1, below(q, -1));
  h.round.onAnswer(t2, below(q, -2));
  h.clock.advance(30000);
  let reveal = h.lastEvent('round:phase').phaseData;
  assert.ok(reveal.perTeam.every((p) => p.delta === 0 && p.rank === null && !p.correct));
  assert.equal(reveal.perTeam.filter((p) => p.over).length, 2);

  h.round.onAdminNext();
  assert.equal(h.round.phase, Phase.QUESTION);
  h.clock.advance(30000); // silêncio total
  reveal = h.lastEvent('round:phase').phaseData;
  assert.ok(reveal.perTeam.every((p) => !p.answered && p.delta === 0));
  assert.ok(h.state.leaderboard().every((t) => t.score === 0));
});

test('salto: o palpite é limitado ao intervalo e encostado à grelha do passo', () => {
  const h = createRoundHarness(SaltoRound, 'salto', { teams: 4 });
  const [t1, t2, t3, t4] = h.teamIds;
  start(h);
  const q = current(h);
  h.round.onAnswer(t1, q.min - 12345);
  h.round.onAnswer(t2, q.max + 12345);
  h.round.onAnswer(t3, q.min + q.step * 3 + q.step * 0.4);
  h.round.onAnswer(t4, q.min + q.step * 3 + q.step * 0.6);
  assert.equal(h.round.getPrivateFor(t1).answer, q.min);
  assert.equal(h.round.getPrivateFor(t2).answer, q.max);
  assert.equal(h.round.getPrivateFor(t3).answer, q.min + q.step * 3);
  assert.equal(h.round.getPrivateFor(t4).answer, q.min + q.step * 4);
  assert.equal(h.round.getPrivateFor(t1).answered, true);
});

test('salto: valores não numéricos e segundas respostas são recusados; o socket deixa passar números', () => {
  const h = createRoundHarness(SaltoRound, 'salto', { teams: 2 });
  const [t1] = h.teamIds;
  start(h);
  for (const bad of ['330', null, true, NaN, Infinity, [1], { n: 1 }]) {
    assert.equal(h.round.onAnswer(t1, bad).reason, 'valor_invalido');
  }
  const q = current(h);
  assert.equal(h.round.onAnswer(t1, q.min).accepted, true);
  assert.equal(h.round.onAnswer(t1, q.max).reason, 'ja_respondeu');
  h.round.onAdminNext(); // reveal
  assert.equal(h.round.onAnswer(h.teamIds[1], q.min).reason, 'fora_de_tempo');

  assert.equal(sanitizeValue(1989), 1989);
  assert.equal(sanitizeValue(21200), 21200);
  assert.equal(sanitizeValue(-5), -5);
  assert.equal(sanitizeValue(NaN), null);
  assert.equal(sanitizeValue(Infinity), null);
});

test('salto: uma equipa sozinha joga a ronda inteira até à classificação', () => {
  const h = createRoundHarness(SaltoRound, 'salto', { teams: 1 });
  const [t1] = h.teamIds;
  start(h);
  const seen = new Set();
  let expected = 0;
  for (let n = 1; n <= 5; n++) {
    assert.equal(h.round.phase, Phase.QUESTION);
    assert.equal(h.lastEvent('round:phase').questionNumber, n);
    const q = current(h);
    assert.ok(!seen.has(q.id), 'pergunta repetida');
    seen.add(q.id);
    h.round.onAnswer(t1, q.answer);
    h.clock.advance(600);
    assert.equal(h.round.phase, Phase.REVEAL);
    const reveal = h.lastEvent('round:phase').phaseData;
    assert.equal(reveal.last, n === 5);
    assert.equal(reveal.perTeam[0].delta, 60);
    expected += 60;
    h.round.onAdminNext();
  }
  assert.equal(h.round.phase, Phase.SCOREBOARD);
  assert.ok(h.round.isFinished());
  assert.equal(h.state.getTeam(t1).score, expected);
  assert.equal(h.timers.deadline('round:question'), null);
});

test('salto: equipa desligada não trava o reveal; equipa removida sai do reveal', () => {
  const h = createRoundHarness(SaltoRound, 'salto', { teams: 3, configOverrides: { questionCount: 20 } });
  const [t1, t2, t3] = h.teamIds;
  start(h);
  const q = questionWithRoom(h, 2);
  h.round.onAnswer(t2, below(q, 1));
  // t3 é expulsa depois de responder: a resposta dela desaparece
  h.round.onAnswer(t3, q.answer);
  h.state.removeTeam(t3);
  h.round.onTeamRemoved(t3);
  // t1 cai da rede: já não se espera por ela
  h.state.getTeam(t1).connected = false;
  assert.equal(h.round.allAnswered(), true);
  h.round.forceReveal();
  assert.equal(h.round.phase, Phase.REVEAL);
  const reveal = h.lastEvent('round:phase').phaseData;
  assert.deepEqual(reveal.perTeam.map((p) => p.teamId).sort(), [t1, t2].sort());
  const per = byTeam(reveal);
  assert.equal(per[t2].rank, 1);
  assert.equal(per[t2].delta, 40);
  assert.equal(per[t1].answered, false);
});

test('salto: admin skip e admin next na pergunta revelam com o que houver', () => {
  const h = createRoundHarness(SaltoRound, 'salto', { teams: 2 });
  const [t1] = h.teamIds;
  start(h);
  let q = current(h);
  h.round.onAnswer(t1, q.min);
  h.round.onAdminSkip();
  assert.equal(h.round.phase, Phase.REVEAL);
  assert.equal(byTeam(h.lastEvent('round:phase').phaseData)[t1].delta, 40);
  h.round.onAdminSkip(); // no reveal não faz nada
  assert.equal(h.round.phase, Phase.REVEAL);
  h.round.onAdminNext();
  q = current(h);
  h.round.onAdminReveal();
  assert.equal(h.round.phase, Phase.REVEAL);
  // o prazo da pergunta anterior não dispara um reveal fantasma na seguinte
  h.round.onAdminNext();
  assert.equal(h.round.phase, Phase.QUESTION);
  h.clock.advance(29000);
  assert.equal(h.round.phase, Phase.QUESTION);
  h.clock.advance(1000);
  assert.equal(h.round.phase, Phase.REVEAL);
});

test('salto: os bancos pt e en têm perguntas suficientes e respostas espalhadas pelo intervalo', () => {
  const path = require('node:path');
  for (const folder of ['perguntas', 'perguntas-en']) {
    const file = require(path.join(__dirname, '../../..', folder, 'numero/geral.js'));
    assert.ok(file.perguntas.length >= 20, `${folder}: banco pequeno`);
    const positions = file.perguntas.map((p) => (p.resposta - p.min) / (p.max - p.min));
    const middle = positions.filter((x) => x > 0.4 && x < 0.6).length;
    assert.ok(middle <= file.perguntas.length / 3, `${folder}: demasiadas respostas a meio (${middle})`);
    assert.ok(positions.some((x) => x < 0.3) && positions.some((x) => x > 0.7), `${folder}: faltam respostas nos extremos`);
  }
});
