const { test } = require('node:test');
const assert = require('node:assert');
const MentiraColetivaRound = require('../../src/rounds/MentiraColetivaRound');
const { cleanText, keyOf, isTruth } = require('../../src/rounds/mentira/lies');
const { Phase } = require('../../src/core/Round');
const { createRoundHarness } = require('../helpers');

const QUESTION = { id: 'q', type: 'open', category: 'C', text: '?', correct: 'Unicórnio', accepted: ['cavalo com chifre'], decoys: ['Um Veado', 'texugo', 'dragão'] };

function start({ teams = 4, ...configOverrides } = {}) {
  const h = createRoundHarness(MentiraColetivaRound, 'mentiraColetiva', { teams, configOverrides });
  h.round.onStart();
  h.round.questions = h.round.questions.map((q) => ({ ...QUESTION, id: q.id }));
  h.round.onAdminNext();
  assert.equal(h.round.phase, Phase.QUESTION);
  const lie = (i, value) => h.round.onPick(h.teamIds[i], { kind: 'lie', value });
  const optionOf = (text) => h.round.phaseData.options.find((o) => o.text === text)?.id;
  const vote = (i, text) => h.round.onPick(h.teamIds[i], { kind: 'vote', value: optionOf(text) });
  const score = (i) => h.state.getTeam(h.teamIds[i]).score;
  const writeAll = (...lies) => {
    lies.forEach((text, i) => assert.ok(lie(i, text).accepted, text));
    h.clock.advance(700);
    assert.equal(h.round.phase, Phase.VOTE);
  };
  const toPayout = () => {
    const { leadMs, steps, stepMs } = h.round.phaseData;
    h.clock.advance(leadMs + steps.length * stepMs + h.roundCfg.revealTailMs);
    assert.equal(h.round.phaseData.paid, true);
  };
  return { ...h, h, lie, vote, score, optionOf, writeAll, toPayout };
}

test('mentiras: minúsculas, espaços, artigos e lixo', () => {
  assert.equal(cleanText('  O   GATO\n PRETO '), 'gato preto');
  assert.equal(cleanText('ÁGUIA'), 'águia');
  assert.equal(cleanText('a'), 'a');
  assert.equal([...cleanText('x'.repeat(90), 40)].length, 40);
  assert.equal(keyOf('A Águia!'), keyOf('aguia'));
  assert.equal(keyOf(' !? '), '');
});

test('mentiras: reconhece a verdade com outra grafia ou gralha, mas não um ano vizinho', () => {
  for (const text of ['UNICORNIO', 'um unicórnio', 'unicornios', 'Cavalo com Chifre']) assert.ok(isTruth(text, QUESTION), text);
  for (const text of ['cavalo', 'unicelular', 'rinoceronte']) assert.ok(!isTruth(text, QUESTION), text);
  assert.ok(!isTruth('1932', { correct: '1933' }));
  assert.ok(!isTruth('gata', { correct: 'gato' }), 'palavras curtas não têm tolerância');
});

test('as opções são as mentiras + a verdade, em minúsculas e sem autores à vista', () => {
  const g = start();
  assert.equal(g.lie(0, 'UNICÓRNIO').reason, 'e_a_verdade');
  assert.equal(g.lie(0, '   ').reason, 'resposta_vazia');
  assert.equal(g.lie(0, { x: 1 }).reason, 'resposta_vazia');
  g.writeAll('Uma VACA', 'Ovelha', 'Salmão', 'Lobo');
  assert.deepEqual(g.round.phaseData.options.map((o) => o.text).sort(), ['lobo', 'ovelha', 'salmão', 'unicórnio', 'vaca']);
  for (const option of g.round.phaseData.options) assert.deepEqual(Object.keys(option), ['id', 'text']);
  // cada um sabe, em privado, qual é a sua
  const own = g.toTeam.filter((e) => e.event === 'mentira:own');
  assert.equal(own.length, 4);
  assert.equal(own.find((e) => e.teamId === g.teamIds[1]).payload.optionId, g.optionOf('ovelha'));
  assert.equal(g.round.getPrivateFor(g.teamIds[1]).ownOptionId, g.optionOf('ovelha'));
});

test('pontos: 20 por acertar, 10 por cada enganado, e só no fim da encenação', () => {
  const g = start();
  g.writeAll('vaca', 'ovelha', 'salmão', 'lobo');
  assert.equal(g.vote(0, 'vaca').reason, 'voto_proprio');
  assert.equal(g.round.onPick(g.teamIds[0], { kind: 'vote', value: 99 }).reason, 'voto_invalido');
  assert.ok(g.vote(0, 'unicórnio').accepted);
  assert.equal(g.vote(0, 'lobo').reason, 'ja_votou');
  g.vote(1, 'vaca');
  g.vote(2, 'vaca');
  g.vote(3, 'ovelha');
  g.clock.advance(600);
  assert.equal(g.round.phase, Phase.REVEAL);
  const { steps, options } = g.round.phaseData;
  assert.deepEqual(steps.map((id) => options.find((o) => o.id === id).text), ['ovelha', 'vaca', 'unicórnio']);
  assert.deepEqual([0, 1, 2, 3].map(g.score), [0, 0, 0, 0]);
  g.toPayout();
  assert.deepEqual([0, 1, 2, 3].map(g.score), [40, 10, 0, 0]);
  g.round.onAdminNext();
  assert.equal(g.round.phase, Phase.QUESTION);
  assert.equal(g.round.questionNumber, 2);
});

test('mentiras iguais: uma só opção, nenhum autor vota nela e ambos recebem', () => {
  const g = start();
  g.writeAll('Águia', 'a aguia', 'lobo', 'vaca');
  assert.equal(g.round.phaseData.options.length, 4);
  assert.equal(g.vote(1, 'águia').reason, 'voto_proprio');
  g.vote(2, 'águia');
  g.vote(3, 'águia');
  g.round.onAdminSkip();
  g.toPayout();
  assert.deepEqual([0, 1, 2, 3].map(g.score), [20, 20, 0, 0]);
});

test('poucas mentiras (ou nenhuma): entram iscos, que não pagam a ninguém', () => {
  const g = start({ teams: 2 });
  g.lie(0, 'TEXUGO');
  g.clock.advance(g.roundCfg.writeSec * 1000);
  assert.equal(g.round.phase, Phase.VOTE);
  assert.deepEqual(g.round.phaseData.options.map((o) => o.text).sort(), ['dragão', 'texugo', 'unicórnio', 'veado']);
  g.vote(0, 'veado');
  g.clock.advance(g.roundCfg.voteSec * 1000);
  g.toPayout();
  assert.deepEqual([g.score(0), g.score(1)], [0, 0]);

  const empty = start({ teams: 2 });
  empty.clock.advance(empty.roundCfg.writeSec * 1000);
  assert.equal(empty.round.phaseData.options.length, 4);
});

test('avançar a meio da encenação ou fechar a ronda paga uma só vez', () => {
  const play = () => {
    const g = start({ teams: 2 });
    g.writeAll('vaca', 'lobo');
    g.vote(0, 'unicórnio');
    g.vote(1, 'vaca');
    g.clock.advance(600);
    return g;
  };
  const next = play();
  next.round.onAdminNext();
  assert.equal(next.round.phase, Phase.REVEAL);
  assert.equal(next.score(0), 30);
  next.clock.advance(60000);
  assert.equal(next.score(0), 30);

  const closed = play();
  closed.round.onEnd();
  assert.equal(closed.score(0), 30);
});

test('autor que sai a meio: a opção fica, sem rebentar no pagamento', () => {
  const g = start();
  g.writeAll('vaca', 'ovelha', 'salmão', 'lobo');
  g.vote(1, 'vaca');
  g.state.removeTeam(g.teamIds[0]);
  g.round.onTeamRemoved(g.teamIds[0]);
  g.round.onAdminSkip();
  g.toPayout();
  assert.equal(g.score(1), 0);
});

test('a ronda acaba ao fim das perguntas todas', () => {
  const g = start({ questionCount: 2 });
  for (let i = 0; i < 2; i++) {
    g.round.onAdminSkip();
    g.round.onAdminSkip();
    g.round.onAdminNext();
    g.round.onAdminNext();
  }
  assert.equal(g.round.phase, Phase.SCOREBOARD);
});
