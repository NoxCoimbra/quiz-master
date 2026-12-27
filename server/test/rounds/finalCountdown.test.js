const { test } = require('node:test');
const assert = require('node:assert');
const FinalCountdownRound = require('../../src/rounds/FinalCountdownRound');
const { Phase } = require('../../src/core/Round');
const { createRoundHarness } = require('../helpers');
const { banks } = require('../../src/questions');

function correctOf(h) {
  const q = h.lastEvent('round:phase').phaseData.question;
  return banks.choice.find((item) => item.id === q.id).correct;
}

test('contagem: chão de partida aplicado a todos no início', () => {
  const h = createRoundHarness(FinalCountdownRound, 'finalCountdown', { teams: 3 });
  h.state.getTeam(h.teamIds[0]).score = 5;
  h.state.getTeam(h.teamIds[1]).score = 200;
  h.round.onStart();
  assert.equal(h.state.getTeam(h.teamIds[0]).score, 150, 'sobe ao chão (150)');
  assert.equal(h.state.getTeam(h.teamIds[1]).score, 200, 'quem está acima não desce');
});

test('contagem: a pontuação real escoa continuamente', () => {
  const h = createRoundHarness(FinalCountdownRound, 'finalCountdown', { teams: 2 });
  for (const id of h.teamIds) h.state.getTeam(id).score = 200; // acima do chão (150)
  h.round.onStart();
  h.round.onAdminNext(); // começa o dreno + primeira pergunta
  h.clock.advance(3000); // 3s × 1/s = 3 pontos drenados
  assert.equal(h.state.getTeam(h.teamIds[0]).score, 197);
  assert.ok(h.lastEvent('drain:tick'));
});

test('contagem: quem respondeu congela — não drena até à próxima pergunta', () => {
  const h = createRoundHarness(FinalCountdownRound, 'finalCountdown', { teams: 2 });
  for (const id of h.teamIds) h.state.getTeam(id).score = 200; // acima do chão (150)
  h.round.onStart();
  h.round.onAdminNext();
  const [t1, t2] = h.teamIds;

  h.clock.advance(1000); // 1 tick: ambos drenam → 199
  h.round.onAnswer(t1, correctOf(h)); // t1 responde certo: 199+35=234 e CONGELA
  h.clock.advance(3000); // 3 ticks dentro da mesma pergunta
  assert.equal(h.state.getTeam(t1).score, 234, 'congelado: não drenou depois de responder');
  assert.equal(h.state.getTeam(t2).score, 196, 'quem não respondeu continua a drenar (199−3)');
  const tick = h.lastEvent('drain:tick');
  assert.deepEqual(tick.frozen, [t1], 'o payload diz quem está congelado');

  // pergunta fecha (10s) + intervalo (4s) → próxima pergunta: t1 volta a drenar
  h.clock.advance(10000);
  assert.equal(h.round.phase, Phase.QUESTION, 'nova pergunta em curso');
  const before = h.state.getTeam(t1).score;
  h.clock.advance(2000); // 2ª pergunta drena a round(1 + 0.1 + 0.003) = 1/s (rampa suave)
  assert.equal(h.state.getTeam(t1).score, before - 2, 'na pergunta seguinte volta a drenar (com rampa)');
});

test('contagem: acertar soma, errar tira mais', () => {
  const h = createRoundHarness(FinalCountdownRound, 'finalCountdown', { teams: 2 });
  for (const id of h.teamIds) h.state.getTeam(id).score = 200; // acima do chão (150)
  h.round.onStart();
  h.round.onAdminNext();
  const [t1, t2] = h.teamIds;
  const correct = correctOf(h);
  h.round.onAnswer(t1, correct); // +35
  h.round.onAnswer(t2, (correct + 1) % 4); // -15
  assert.equal(h.state.getTeam(t1).score, 235);
  assert.equal(h.state.getTeam(t2).score, 185);
});

test('contagem: dreno leva à eliminação e o último vivo ganha o jogo', () => {
  const h = createRoundHarness(FinalCountdownRound, 'finalCountdown', { teams: 2 });
  const [t1, t2] = h.teamIds;
  h.state.getTeam(t1).score = 20;
  h.state.getTeam(t2).score = 400;
  h.round.onStart(); // t1 sobe a 60 (chão)
  h.round.onAdminNext();
  // t1 mantém-se calado → dreno (2/s + rampa) leva-o a 0. t2 vai respondendo certo
  for (let i = 0; i < 600 && h.gameEnds.length === 0; i++) {
    if (h.round.phase === Phase.QUESTION && !h.round.eliminated.has(t2)) {
      h.round.onAnswer(t2, correctOf(h));
    }
    h.clock.advance(1000);
  }
  assert.ok(h.gameEnds.length > 0, 'jogo terminou');
  assert.equal(h.gameEnds[0].winner.teamId, t2);
  assert.equal(h.gameEnds[0].endedBy, 'finalCountdown', 'a TV coroa o vencedor no palco da finale');
  assert.ok(h.state.getTeam(t1).score <= 0);
});

test('contagem: errar até 0 elimina imediatamente', () => {
  const h = createRoundHarness(FinalCountdownRound, 'finalCountdown', { teams: 2 });
  const [t1, t2] = h.teamIds;
  h.state.getTeam(t1).score = 400;
  h.state.getTeam(t2).score = 400;
  h.round.onStart();
  h.round.onAdminNext();
  // força t2 a ~10 e depois erra
  h.state.getTeam(t2).score = 10;
  const correct = correctOf(h);
  h.round.onAnswer(t2, (correct + 1) % 4); // -15 → clamp 0 → eliminado
  assert.ok(h.round.eliminated.has(t2));
  assert.equal(h.state.getTeam(t2).score, 0);
});

test('contagem: eliminado não pode responder', () => {
  const h = createRoundHarness(FinalCountdownRound, 'finalCountdown', { teams: 3 });
  for (const id of h.teamIds) h.state.getTeam(id).score = 100;
  h.round.onStart();
  h.round.onAdminNext();
  const [t1] = h.teamIds;
  h.round.eliminate(t1);
  assert.equal(h.round.onAnswer(t1, 0).accepted, false);
});

test('contagem: vencedor fica com o que sobrou (não é zerado)', () => {
  const h = createRoundHarness(FinalCountdownRound, 'finalCountdown', { teams: 2 });
  const [t1, t2] = h.teamIds;
  h.state.getTeam(t1).score = 500;
  h.state.getTeam(t2).score = 60;
  h.round.onStart();
  h.round.onAdminNext();
  for (let i = 0; i < 600 && h.gameEnds.length === 0; i++) {
    if (h.round.phase === Phase.QUESTION && !h.round.eliminated.has(t1)) {
      h.round.onAnswer(t1, correctOf(h));
    }
    h.clock.advance(1000);
  }
  assert.ok(h.gameEnds.length > 0);
  assert.equal(h.gameEnds[0].winner.teamId, t1);
  assert.ok(h.state.getTeam(t1).score > 0, 'o vencedor mantém os pontos');
});
