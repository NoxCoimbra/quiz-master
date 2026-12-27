const { test } = require('node:test');
const assert = require('node:assert');
const FastFingerRound = require('../../src/rounds/FastFingerRound');
const { Phase } = require('../../src/core/Round');
const { createRoundHarness } = require('../helpers');

function startAndPickCategory(h) {
  h.round.onStart();
  assert.equal(h.round.phase, Phase.INTRO);
  h.round.onAdminNext();
  assert.equal(h.round.phase, Phase.CATEGORY_PICK);
  const pick = h.lastEvent('round:phase');
  const chooser = pick.phaseData.chooserTeamId;
  const category = pick.phaseData.options[0];
  const result = h.round.onPick(chooser, { kind: 'category', value: category });
  assert.ok(result.accepted);
  h.clock.advance(2500); // micro-fase de reveal da categoria
  assert.equal(h.round.phase, Phase.QUESTION);
  return { chooser, category };
}

test('fluxo completo: intro → categoria → pergunta → reveal com pontos por velocidade', () => {
  const h = createRoundHarness(FastFingerRound, 'fastFinger', { teams: 3 });
  const { category } = startAndPickCategory(h);

  const q = h.lastEvent('round:phase').phaseData.question;
  assert.ok(q.options.length === 4);
  assert.equal(q.category, category);
  assert.equal(q.correct, undefined, 'resposta certa nunca vai para o ar');

  // resposta certa do banco (ir buscar ao draw usado): descobrimos pelo id
  const { banks } = require('../../src/questions');
  const original = banks.choice.find((item) => item.id === q.id);

  const [t1, t2, t3] = h.teamIds;
  // t1 responde certo imediatamente (bónus máximo)
  h.round.onAnswer(t1, original.correct);
  // t2 responde certo a meio do tempo
  h.clock.advance(7500);
  h.round.onAnswer(t2, original.correct);
  // t3 responde errado
  h.round.onAnswer(t3, (original.correct + 1) % 4);

  // todos responderam → reveal automático após pausa curta
  h.clock.advance(700);
  assert.equal(h.round.phase, Phase.REVEAL);

  const reveal = h.lastEvent('round:phase').phaseData;
  const byTeam = Object.fromEntries(reveal.perTeam.map((p) => [p.teamId, p]));
  assert.equal(byTeam[t1].delta, 10 + 25, 'resposta imediata leva bónus completo');
  assert.equal(byTeam[t2].delta, 10 + 13, 'meio do tempo leva metade do bónus (arred.)');
  assert.equal(byTeam[t3].delta, 0);
  assert.equal(byTeam[t3].correct, false);
  assert.deepEqual(reveal.ranking.map((r) => r.teamId), [t1, t2], 'ranking por velocidade');

  const scores = Object.fromEntries(h.state.publicTeams().map((t) => [t.teamId, t.score]));
  assert.equal(scores[t1], 35);
  assert.equal(scores[t2], 23);
  assert.equal(scores[t3], 0);
});

test('timeout da pergunta revela sem respostas; resposta tardia é rejeitada', () => {
  const h = createRoundHarness(FastFingerRound, 'fastFinger', { teams: 2 });
  startAndPickCategory(h);
  h.clock.advance(15000); // timeLimit
  assert.equal(h.round.phase, Phase.REVEAL);
  const late = h.round.onAnswer(h.teamIds[0], 0);
  assert.equal(late.accepted, false);
  assert.equal(late.reason, 'fora_de_tempo');
});

test('resposta duplicada e índice 0 (regressão falsy)', () => {
  const h = createRoundHarness(FastFingerRound, 'fastFinger', { teams: 2 });
  startAndPickCategory(h);
  const first = h.round.onAnswer(h.teamIds[0], 0);
  assert.ok(first.accepted, 'índice 0 tem de ser aceite');
  const dup = h.round.onAnswer(h.teamIds[0], 2);
  assert.equal(dup.accepted, false);
  assert.equal(dup.reason, 'ja_respondeu');
});

test('só o escolhido pode escolher a categoria; timeout auto-escolhe', () => {
  const h = createRoundHarness(FastFingerRound, 'fastFinger', { teams: 3 });
  h.round.onStart();
  h.round.onAdminNext();
  const pick = h.lastEvent('round:phase').phaseData;
  const notChooser = h.teamIds.find((id) => id !== pick.chooserTeamId);
  const rejected = h.round.onPick(notChooser, { kind: 'category', value: pick.options[0] });
  assert.equal(rejected.accepted, false);

  // ninguém escolhe → auto-pick ao fim de pickTimeoutSec + reveal da categoria
  h.clock.advance(12000 + 2500);
  assert.equal(h.round.phase, Phase.QUESTION, 'auto-pick desencadeou a primeira pergunta');
});

test('2 blocos com nova escolha de categoria no 2.º bloco; fim → SCOREBOARD', () => {
  const h = createRoundHarness(FastFingerRound, 'fastFinger', { teams: 2 });
  startAndPickCategory(h);

  for (let block = 0; block < 2; block++) {
    for (let q = 0; q < h.roundCfg.questionsPerBlock; q++) {
      assert.equal(h.round.phase, Phase.QUESTION, `bloco ${block + 1} pergunta ${q + 1}`);
      h.clock.advance(15000); // deixa expirar
      assert.equal(h.round.phase, Phase.REVEAL);
      const isLastOfBlock = q === h.roundCfg.questionsPerBlock - 1;
      h.round.onAdminNext();
      if (isLastOfBlock && block === 0) {
        // novo bloco → nova escolha de categoria
        assert.equal(h.round.phase, Phase.CATEGORY_PICK);
        const pick = h.lastEvent('round:phase').phaseData;
        h.round.onPick(pick.chooserTeamId, { kind: 'category', value: pick.options[0] });
        h.clock.advance(2500);
      }
    }
  }
  assert.equal(h.round.phase, Phase.SCOREBOARD);
  assert.ok(h.round.isFinished());
  assert.equal(h.round.questionNumber, h.roundCfg.blocks * h.roundCfg.questionsPerBlock);
});

test('categorias dos 2 blocos são diferentes (usedCategories)', () => {
  const h = createRoundHarness(FastFingerRound, 'fastFinger', { teams: 2 });
  const first = startAndPickCategory(h);
  for (let q = 0; q < h.roundCfg.questionsPerBlock; q++) {
    h.clock.advance(15000);
    h.round.onAdminNext();
  }
  assert.equal(h.round.phase, Phase.CATEGORY_PICK);
  const secondPick = h.lastEvent('round:phase').phaseData;
  assert.ok(!secondPick.options.includes(first.category), '2.º bloco não oferece a categoria já usada');
});

test('tema escolhido: a TV continua a receber as opções, para virar os cartões que perderam', () => {
  const h = createRoundHarness(FastFingerRound, 'fastFinger', { teams: 2 });
  h.round.onStart();
  h.round.onAdminNext();
  h.clock.advance(3000);
  const pick = h.lastEvent('round:phase').phaseData;
  h.round.onPick(pick.chooserTeamId, { kind: 'category', value: pick.options[1] });
  const { chosen, options, chooserTeamId } = h.lastEvent('round:phase').phaseData;
  assert.equal(chosen, pick.options[1]);
  assert.deepEqual(options, pick.options);
  assert.equal(chooserTeamId, pick.chooserTeamId);
});
