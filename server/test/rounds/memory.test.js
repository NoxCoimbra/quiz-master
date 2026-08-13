const { test } = require('node:test');
const assert = require('node:assert');
const MemoryRound = require('../../src/rounds/MemoryRound');
const { Phase } = require('../../src/core/Round');
const { createRoundHarness } = require('../helpers');
const { banks } = require('../../src/questions');

test('memória: media → mediaEnded abre a pergunta → pontos fixos', () => {
  const h = createRoundHarness(MemoryRound, 'memory', { teams: 2 });
  h.round.onStart();
  h.round.onAdminNext();
  assert.equal(h.round.phase, Phase.MEDIA);
  const mediaPhase = h.lastEvent('round:phase').phaseData;
  assert.ok(mediaPhase.media?.url, 'fase media transporta o media');

  h.round.onDisplayEvent('mediaEnded');
  assert.equal(h.round.phase, Phase.QUESTION);
  const q = h.lastEvent('round:phase').phaseData.question;
  assert.equal(q.media, null, 'pergunta não repete o media');

  const original = banks.memory.find((item) => item.id === q.id);
  h.round.onAnswer(h.teamIds[0], original.correct);
  h.round.onAnswer(h.teamIds[1], (original.correct + 1) % 4);
  h.clock.advance(700);

  assert.equal(h.round.phase, Phase.REVEAL);
  const reveal = h.lastEvent('round:phase').phaseData;
  const byTeam = Object.fromEntries(reveal.perTeam.map((p) => [p.teamId, p]));
  assert.equal(byTeam[h.teamIds[0]].delta, 35);
  assert.equal(byTeam[h.teamIds[1]].delta, 0);
});

test('memória: failsafe abre a pergunta se a TV nunca reportar', () => {
  const h = createRoundHarness(MemoryRound, 'memory', { teams: 2 });
  h.round.onStart();
  h.round.onAdminNext();
  assert.equal(h.round.phase, Phase.MEDIA);
  h.clock.advance(90000);
  assert.equal(h.round.phase, Phase.QUESTION, 'maxMediaWaitSec forçou a pergunta');
});

test('memória: respostas durante a fase MEDIA são rejeitadas', () => {
  const h = createRoundHarness(MemoryRound, 'memory', { teams: 2 });
  h.round.onStart();
  h.round.onAdminNext();
  const early = h.round.onAnswer(h.teamIds[0], 0);
  assert.equal(early.accepted, false);
});

test('memória: joga todas as perguntas da config e termina', () => {
  const h = createRoundHarness(MemoryRound, 'memory', { teams: 2 });
  h.round.onStart();
  h.round.onAdminNext();
  for (let q = 0; q < h.roundCfg.questionCount; q++) {
    assert.equal(h.round.phase, Phase.MEDIA);
    h.round.onDisplayEvent('mediaEnded');
    h.clock.advance(20000); // timeout da pergunta
    assert.equal(h.round.phase, Phase.REVEAL);
    h.round.onAdminNext();
  }
  assert.equal(h.round.phase, Phase.SCOREBOARD);
});
