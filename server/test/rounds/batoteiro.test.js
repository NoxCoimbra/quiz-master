const { test } = require('node:test');
const assert = require('node:assert');
const BatoteiroRound = require('../../src/rounds/BatoteiroRound');
const { Phase } = require('../../src/core/Round');
const { createRoundHarness } = require('../helpers');
const { banks } = require('../../src/questions');

function startBatoteiro(h) {
  h.round.onStart();
  h.round.onAdminNext();
  assert.equal(h.round.phase, Phase.QUESTION);
}

function correctOf(h) {
  const q = h.lastEvent('round:phase').phaseData.question;
  return banks.choice.find((item) => item.id === q.id).correct;
}

// responde todos, avança até à fase VOTE (reveal + pausa dramática de 3,5s)
function answersToVote(h, answerFor) {
  const correct = correctOf(h);
  for (const id of h.teamIds) {
    h.round.onAnswer(id, answerFor(id, correct));
  }
  h.clock.advance(700); // fecho do "todos responderam"
  assert.equal(h.round.phase, Phase.REVEAL);
  h.clock.advance(3500); // pausa dramática → votação
  assert.equal(h.round.phase, Phase.VOTE);
  return correct;
}

test('batoteiro: sorteado recebe o segredo (evento privado + getPrivateFor)', () => {
  const h = createRoundHarness(BatoteiroRound, 'batoteiro', { teams: 3 });
  startBatoteiro(h);

  const batoteiroId = h.round.batoteiroId;
  assert.ok(batoteiroId, 'há um batoteiro sorteado');

  // evento privado foi SÓ para o batoteiro
  const secrets = h.toTeam.filter((e) => e.event === 'batoteiro:secret');
  assert.equal(secrets.length, 1);
  assert.equal(secrets[0].teamId, batoteiroId);
  assert.equal(secrets[0].payload.correct, correctOf(h));

  // getPrivateFor espelha o segredo (cobre reconexões a meio da pergunta)
  const priv = h.round.getPrivateFor(batoteiroId);
  assert.equal(priv.isBatoteiro, true);
  assert.equal(priv.secretCorrect, correctOf(h));
  const outro = h.teamIds.find((id) => id !== batoteiroId);
  assert.equal(h.round.getPrivateFor(outro).isBatoteiro, false);
  assert.equal(h.round.getPrivateFor(outro).secretCorrect, null);

  // o segredo NUNCA aparece no phaseData público da pergunta
  const phasePayload = h.lastEvent('round:phase');
  assert.equal(phasePayload.phaseData.batoteiroId, undefined);
});

test('batoteiro: certa vale 20 aos outros e só 10 ao batoteiro; apanhar e fuga pagam', () => {
  const h = createRoundHarness(BatoteiroRound, 'batoteiro', { teams: 3 });
  startBatoteiro(h);

  const batoteiroId = h.round.batoteiroId;
  const [voterA, voterB] = h.teamIds.filter((id) => id !== batoteiroId);

  // todos acertam → +20 aos normais, +10 ao batoteiro (teve a resposta de borla)
  answersToVote(h, (_id, correct) => correct);
  assert.equal(h.state.getTeam(voterA).score, 20);
  assert.equal(h.state.getTeam(voterB).score, 20);
  assert.equal(h.state.getTeam(batoteiroId).score, 10, 'batoteiro ganha menos pela certa');

  // A apanha o batoteiro; B vota ao lado (em A); batoteiro vota em B (a despistar)
  assert.ok(h.round.onPick(voterA, { kind: 'vote', value: batoteiroId }).accepted);
  assert.ok(h.round.onPick(voterB, { kind: 'vote', value: voterA }).accepted);
  // o batoteiro NÃO vota — sabe quem é
  assert.equal(h.round.onPick(batoteiroId, { kind: 'vote', value: voterB }).accepted, false, 'batoteiro não vota');
  h.clock.advance(600); // fecho do "todos votaram" (só os não-batoteiros contam)

  const done = h.round.voteDone;
  assert.ok(done, 'votação resolvida');
  assert.deepEqual(done.caughtBy, [voterA]);
  assert.equal(done.batoteiroCorrect, true);
  assert.equal(done.fooled, 1, 'voterB votou ao lado — foi enganada');
  assert.equal(done.bonus, 0, 'MAS foi apanhado: fuga e captura excluem-se');

  assert.equal(h.state.getTeam(voterA).score, 20 + 25, 'caçador leva o prémio');
  assert.equal(h.state.getTeam(voterB).score, 20, 'voto errado não paga');
  assert.equal(h.state.getTeam(batoteiroId).score, 10, 'desmascarado: só os 10 da certa');
});

test('batoteiro: errar de propósito é jogada — o bónus de fuga paga na mesma', () => {
  const h = createRoundHarness(BatoteiroRound, 'batoteiro', { teams: 3 });
  startBatoteiro(h);

  const batoteiroId = h.round.batoteiroId;
  const outros = h.teamIds.filter((id) => id !== batoteiroId);

  // batoteiro erra de propósito (sacrifica os 10 pontos); os outros acertam
  answersToVote(h, (id, correct) => (id === batoteiroId ? (correct + 1) % 4 : correct));
  assert.equal(h.state.getTeam(batoteiroId).score, 0, 'errar custa os pontos da pergunta');

  // ninguém o apanha (votam todos ao lado)
  assert.ok(h.round.onPick(outros[0], { kind: 'vote', value: outros[1] }).accepted);
  assert.ok(h.round.onPick(outros[1], { kind: 'vote', value: outros[0] }).accepted);
  assert.equal(h.round.onPick(batoteiroId, { kind: 'vote', value: outros[0] }).accepted, false, 'batoteiro não vota');
  h.clock.advance(600);

  const done = h.round.voteDone;
  assert.equal(done.caughtBy.length, 0, 'escapou aos votos');
  assert.equal(done.batoteiroCorrect, false);
  assert.equal(done.bonus, 50, '2 equipas enganadas × 25 — mesmo tendo errado de propósito');
  assert.equal(h.state.getTeam(batoteiroId).score, 50, '0 da pergunta + 50 de fuga');
  assert.ok(
    h.state.getTeam(batoteiroId).score > h.state.getTeam(outros[0]).score,
    'a batota bem jogada rendeu mais do que acertar à pergunta'
  );
});

test('batoteiro: apanhado = SEM bónus de fuga (mesmo com equipas a não votar)', () => {
  const h = createRoundHarness(BatoteiroRound, 'batoteiro', { teams: 3 });
  startBatoteiro(h);
  const batoteiroId = h.round.batoteiroId;
  const [caçador, ausente] = h.teamIds.filter((id) => id !== batoteiroId);

  answersToVote(h, (_id, correct) => correct);
  // só o caçador vota — e vota CERTO. A outra equipa nunca vota.
  assert.ok(h.round.onPick(caçador, { kind: 'vote', value: batoteiroId }).accepted);
  h.clock.advance(h.roundCfg.voteTimeoutSec * 1000);

  const done = h.round.voteDone;
  assert.deepEqual(done.caughtBy, [caçador], 'foi apanhado');
  assert.equal(done.fooled, 0, 'quem NÃO votou não conta como enganada');
  assert.equal(done.bonus, 0, 'desmascarado não recebe bónus de fuga');
  assert.equal(h.state.getTeam(batoteiroId).score, 10, 'só os 10 da resposta certa');
  assert.equal(h.state.getTeam(ausente).score, 20, 'quem não votou fica com os pontos da pergunta');
});

test('batoteiro: voto em si próprio, repetido ou fora de fase é rejeitado', () => {
  const h = createRoundHarness(BatoteiroRound, 'batoteiro', { teams: 3 });
  startBatoteiro(h);
  const [t1, t2] = h.teamIds;

  // fora de fase (ainda em QUESTION)
  assert.equal(h.round.onPick(t1, { kind: 'vote', value: t2 }).accepted, false);

  answersToVote(h, (_id, correct) => correct);

  assert.equal(h.round.onPick(t1, { kind: 'vote', value: t1 }).accepted, false, 'auto-voto proibido');
  assert.ok(h.round.onPick(t1, { kind: 'vote', value: t2 }).accepted);
  assert.equal(h.round.onPick(t1, { kind: 'vote', value: t2 }).accepted, false, 'só um voto');
});

test('batoteiro: timeout da votação resolve com os votos que existirem', () => {
  const h = createRoundHarness(BatoteiroRound, 'batoteiro', { teams: 3 });
  startBatoteiro(h);
  const batoteiroId = h.round.batoteiroId;
  const voterA = h.teamIds.find((id) => id !== batoteiroId);

  answersToVote(h, (_id, correct) => correct);
  assert.ok(h.round.onPick(voterA, { kind: 'vote', value: batoteiroId }).accepted);
  h.clock.advance(h.roundCfg.voteTimeoutSec * 1000); // os outros adormeceram

  const done = h.round.voteDone;
  assert.deepEqual(done.caughtBy, [voterA]);
  assert.equal(done.fooled, 0, 'a equipa que adormeceu não conta como enganada');
  assert.equal(done.bonus, 0, 'foi apanhado — sem bónus');
});

test('batoteiro: rotação — ninguém repete antes de todos terem sido batoteiro', () => {
  const h = createRoundHarness(BatoteiroRound, 'batoteiro', { teams: 3 });
  startBatoteiro(h);

  const seen = [];
  for (let q = 0; q < 3; q++) {
    seen.push(h.round.batoteiroId);
    answersToVote(h, (_id, correct) => correct);
    for (const id of h.teamIds) {
      const alvo = h.teamIds.find((t) => t !== id);
      h.round.onPick(id, { kind: 'vote', value: alvo });
    }
    h.clock.advance(600);
    if (q < 2) {
      h.round.onAdminNext();
      assert.equal(h.round.phase, Phase.QUESTION);
    }
  }
  assert.equal(new Set(seen).size, 3, '3 batoteiros distintos em 3 perguntas');
});

test('batoteiro: joga as perguntas da config e termina no scoreboard', () => {
  const h = createRoundHarness(BatoteiroRound, 'batoteiro', {
    teams: 3,
    configOverrides: { questionCount: 2 },
  });
  startBatoteiro(h);

  for (let q = 0; q < 2; q++) {
    h.clock.advance(h.roundCfg.timeLimit * 1000); // ninguém responde → reveal
    assert.equal(h.round.phase, Phase.REVEAL);
    h.clock.advance(3500);
    assert.equal(h.round.phase, Phase.VOTE);
    h.clock.advance(h.roundCfg.voteTimeoutSec * 1000); // ninguém vota → resolve
    assert.ok(h.round.voteDone);
    h.round.onAdminNext();
  }
  assert.equal(h.round.phase, Phase.SCOREBOARD);
});

test('batoteiro: o reveal e o veredicto trazem o instante; antes do veredicto nada denuncia o batoteiro', () => {
  const h = createRoundHarness(BatoteiroRound, 'batoteiro', { teams: 3 });
  h.round.onStart();
  h.round.onAdminNext();
  h.round.reveal();
  const reveal = h.lastEvent('round:phase').phaseData;
  assert.equal(reveal.revealAt, h.clock.now());
  assert.equal(reveal.batoteiroId, undefined);
  h.clock.advance(3500);
  assert.equal(h.round.phase, Phase.VOTE);
  assert.deepEqual(Object.keys(h.lastEvent('round:phase').phaseData), ['candidates']);
  h.round.resolveVotes();
  assert.equal(h.lastEvent('round:phase').phaseData.done.resolvedAt, h.clock.now());
});
