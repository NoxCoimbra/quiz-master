const { test } = require('node:test');
const assert = require('node:assert');
const WheelRound = require('../../src/rounds/WheelRound');
const { Phase } = require('../../src/core/Round');
const { createRoundHarness } = require('../helpers');
const { banks } = require('../../src/questions');

function correctOf(h) {
  const q = h.lastEvent('round:phase').phaseData.question;
  return banks.choice.find((item) => item.id === q.id).correct;
}

// força um efeito específico injetando um único efeito na config
function forceEffect(effectId, extra = {}) {
  const map = {
    x2: { id: 'x2', label: 'x2', color: 'amarelo', weight: 1 },
    stealFromLeader: { id: 'stealFromLeader', label: 'roubo', color: 'roxo', amount: 20, weight: 1 },
    swapRandom: { id: 'swapRandom', label: 'troca', color: 'roxo', weight: 1 },
    allLoseUnlessCorrect: { id: 'allLoseUnlessCorrect', label: 'perde', color: 'amarelo', amount: 10, weight: 1 },
    giftToLast: { id: 'giftToLast', label: 'presente', color: 'amarelo', amount: 25, weight: 1 },
    chooseCategory: { id: 'chooseCategory', label: 'tema', color: 'roxo', bonus: 10, weight: 1 },
    secondChance: { id: 'secondChance', label: '2 chances', color: 'roxo', bonus: 10, weight: 1 },
    tax: { id: 'tax', label: 'imposto', color: 'roxo', amount: 10, weight: 1 },
    lightning: { id: 'lightning', label: 'relâmpago', color: 'amarelo', timeLimit: 5, weight: 1 },
    rain: { id: 'rain', label: 'chuva', color: 'amarelo', amount: 15, weight: 1 },
  };
  return { effects: [map[effectId]], spins: 1, baseline: 10, ...extra };
}

// Fluxo novo: a equipa sorteada gira (beginSpin) → a TV reporta o fim (wheelDone)
// → mostra as regras uns segundos → só depois abre a pergunta/escolha de tema.
function landWheel(h) {
  assert.equal(h.round.phase, Phase.WHEEL);
  h.round.beginSpin();
  h.round.onDisplayEvent('wheelDone');
  h.clock.advance(h.roundCfg.effectRevealSec * 1000 + 10);
}

function spinToQuestion(h) {
  h.round.onStart();
  h.round.onAdminNext();
  landWheel(h);
  assert.equal(h.round.phase, Phase.QUESTION);
}

test('roleta: x2 (amarelo) dobra a certa para TODAS as equipas', () => {
  const h = createRoundHarness(WheelRound, 'wheel', { teams: 2, configOverrides: forceEffect('x2') });
  spinToQuestion(h);
  const spinner = h.round.spinnerTeamId;
  h.round.onAnswer(spinner, correctOf(h));
  const other = h.teamIds.find((id) => id !== spinner);
  h.round.onAnswer(other, correctOf(h));
  h.clock.advance(700);
  assert.equal(h.round.phase, Phase.REVEAL);
  assert.equal(h.state.getTeam(spinner).score, 20, 'certa vale base×2');
  assert.equal(h.state.getTeam(other).score, 20, 'amarelo aplica a todos, não só ao girador');
});

test('roleta: stealFromLeader tira ao líder e dá ao girador (se acerta), além da base', () => {
  const h = createRoundHarness(WheelRound, 'wheel', { teams: 3, configOverrides: forceEffect('stealFromLeader') });
  h.round.onStart();
  const spinner = pickAndGetSpinner(h);
  // garante que o líder não é o girador
  const leader = h.teamIds.find((id) => id !== spinner);
  h.state.getTeam(leader).score = 200;
  landWheel(h);
  h.round.onAnswer(spinner, correctOf(h));
  h.clock.advance(20000);
  assert.equal(h.state.getTeam(leader).score, 180);
  assert.equal(h.state.getTeam(spinner).score, 30, 'base 10 + roubo 20');
});

test('roleta: troca para cima — girador certo troca com uma equipa acima dele', () => {
  const h = createRoundHarness(WheelRound, 'wheel', { teams: 3, configOverrides: forceEffect('swapRandom') });
  h.round.onStart();
  const spinner = pickAndGetSpinner(h);
  const [a, b] = h.teamIds.filter((id) => id !== spinner);
  h.state.getTeam(spinner).score = 10;
  h.state.getTeam(a).score = 100;
  h.state.getTeam(b).score = 5; // abaixo do girador — nunca pode ser o alvo
  landWheel(h);
  h.round.onAnswer(spinner, correctOf(h));
  h.clock.advance(20000);
  // base primeiro (10+10=20), depois troca de totais com quem está acima
  assert.equal(h.state.getTeam(spinner).score, 100, 'girador herda os pontos de quem estava acima');
  assert.equal(h.state.getTeam(a).score, 20, 'quem estava acima fica com os do girador (base incluída)');
  assert.equal(h.state.getTeam(b).score, 5, 'quem estava abaixo não é tocado');
});

test('roleta: troca para cima com o líder a girar → base + bónus (não há para onde trocar)', () => {
  const h = createRoundHarness(WheelRound, 'wheel', { teams: 2, configOverrides: forceEffect('swapRandom') });
  h.round.onStart();
  const spinner = pickAndGetSpinner(h);
  const other = h.teamIds.find((id) => id !== spinner);
  h.state.getTeam(spinner).score = 200; // líder
  h.state.getTeam(other).score = 50;
  landWheel(h);
  h.round.onAnswer(spinner, correctOf(h));
  h.clock.advance(20000);
  assert.equal(h.state.getTeam(spinner).score, 220, 'líder sem alvo acima: base 10 + bónus 10');
  assert.equal(h.state.getTeam(other).score, 50);
});

test('roleta: imposto (roxo) — girador certo cobra 10 a cada equipa', () => {
  const h = createRoundHarness(WheelRound, 'wheel', { teams: 3, configOverrides: forceEffect('tax') });
  h.round.onStart();
  const spinner = pickAndGetSpinner(h);
  const [a, b] = h.teamIds.filter((id) => id !== spinner);
  h.state.getTeam(a).score = 50;
  h.state.getTeam(b).score = 4; // só tem 4 para dar
  landWheel(h);
  h.round.onAnswer(spinner, correctOf(h));
  h.clock.advance(20000);
  assert.equal(h.state.getTeam(a).score, 40);
  assert.equal(h.state.getTeam(b).score, 0, 'paga só o que tem');
  assert.equal(h.state.getTeam(spinner).score, 24, 'base 10 + imposto cobrado 14');
  const reveal = h.round.getSnapshot().phaseData;
  const tax = reveal.effectLog.find((entry) => entry.effect === 'tax');
  assert.deepEqual(tax.payers.map((p) => p.amount).sort(), [10, 4], 'o reveal diz quem pagou quanto');
  assert.ok(reveal.effects.length && reveal.revealAt, 'snapshot chega para redesenhar a roda a meio');
});

test('roleta: chuva de pontos (amarelo) — certos +15, errar não castiga', () => {
  const h = createRoundHarness(WheelRound, 'wheel', { teams: 2, configOverrides: forceEffect('rain') });
  for (const id of h.teamIds) h.state.getTeam(id).score = 30;
  spinToQuestion(h);
  const correct = correctOf(h);
  const [t1, t2] = h.teamIds;
  h.round.onAnswer(t1, correct);
  h.round.onAnswer(t2, (correct + 1) % 4);
  h.clock.advance(700);
  assert.equal(h.state.getTeam(t1).score, 45, 'certa vale 15');
  assert.equal(h.state.getTeam(t2).score, 30, 'errar na chuva não perde nada');
});

test('roleta: relâmpago (amarelo) — 5 segundos e certa vale 20', () => {
  const h = createRoundHarness(WheelRound, 'wheel', { teams: 2, configOverrides: forceEffect('lightning') });
  spinToQuestion(h);
  const [t1] = h.teamIds;
  h.round.onAnswer(t1, correctOf(h));
  h.clock.advance(5000); // o tempo do efeito, não os 20s normais
  assert.equal(h.round.phase, Phase.REVEAL, 'a pergunta fecha aos 5s');
  assert.equal(h.state.getTeam(t1).score, 20, 'certa vale base×2');
});

test('roleta: duas chances (roxo) — 1.ª errada do girador é perdoada, 2.ª conta', () => {
  const h = createRoundHarness(WheelRound, 'wheel', { teams: 2, configOverrides: forceEffect('secondChance') });
  spinToQuestion(h);
  const spinner = h.round.spinnerTeamId;
  const other = h.teamIds.find((id) => id !== spinner);
  const correct = correctOf(h);

  const first = h.round.onAnswer(spinner, (correct + 1) % 4);
  assert.equal(first.retry, true, '1.ª errada devolve retry');
  const second = h.round.onAnswer(spinner, correct);
  assert.equal(second.retry, undefined, '2.ª tentativa é final');

  h.round.onAnswer(other, (correct + 1) % 4);
  h.clock.advance(700);
  assert.equal(h.round.phase, Phase.REVEAL);
  assert.equal(h.state.getTeam(spinner).score, 20, 'base 10 + bónus 10 na 2.ª tentativa');
  assert.equal(h.state.getTeam(other).score, 0);
});

test('roleta: duas chances — errar as duas fica errado de vez', () => {
  const h = createRoundHarness(WheelRound, 'wheel', { teams: 2, configOverrides: forceEffect('secondChance') });
  spinToQuestion(h);
  const spinner = h.round.spinnerTeamId;
  const correct = correctOf(h);
  h.round.onAnswer(spinner, (correct + 1) % 4);
  const second = h.round.onAnswer(spinner, (correct + 2) % 4);
  assert.equal(second.accepted, true);
  assert.equal(second.retry, undefined, 'só há UMA repescagem');
  h.clock.advance(20000);
  assert.equal(h.state.getTeam(spinner).score, 0);
});

test('roleta: escolhe o tema (roxo) — quem girou escolhe a categoria da pergunta', () => {
  const h = createRoundHarness(WheelRound, 'wheel', { teams: 3, configOverrides: forceEffect('chooseCategory') });
  h.round.onStart();
  const spinner = pickAndGetSpinner(h);
  landWheel(h);
  assert.equal(h.round.phase, Phase.CATEGORY_PICK, 'depois da roda vem a escolha');
  const pick = h.lastEvent('round:phase').phaseData;
  assert.equal(pick.chooserTeamId, spinner, 'o escolhedor é quem girou, sem sorteio');
  assert.ok(pick.options.length >= 1);

  const chosen = pick.options[0];
  h.round.onPick(spinner, { kind: 'category', value: chosen });
  h.clock.advance(2500); // micro-fase de reveal da categoria
  assert.equal(h.round.phase, Phase.QUESTION);
  const question = h.lastEvent('round:phase').phaseData.question;
  assert.equal(question.category, chosen, 'a pergunta sai do tema escolhido');

  h.round.onAnswer(spinner, correctOf(h));
  h.clock.advance(20000);
  assert.equal(h.state.getTeam(spinner).score, 20, 'base 10 + bónus 10');
});

test('roleta: allLoseUnlessCorrect — certos ganham base, errados perdem', () => {
  const h = createRoundHarness(WheelRound, 'wheel', { teams: 3, configOverrides: forceEffect('allLoseUnlessCorrect') });
  for (const id of h.teamIds) h.state.getTeam(id).score = 50;
  spinToQuestion(h);
  const correct = correctOf(h);
  const [t1, t2, t3] = h.teamIds;
  h.round.onAnswer(t1, correct);
  h.round.onAnswer(t2, (correct + 1) % 4);
  h.clock.advance(20000); // t3 não responde
  assert.equal(h.state.getTeam(t1).score, 60, 'certo ganha base 10');
  assert.equal(h.state.getTeam(t2).score, 40, 'errado perde 10');
  assert.equal(h.state.getTeam(t3).score, 40, 'sem resposta perde 10');
});

test('roleta: giftToLast dá ao último independentemente da resposta', () => {
  const h = createRoundHarness(WheelRound, 'wheel', { teams: 3, configOverrides: forceEffect('giftToLast') });
  const [t1, t2, t3] = h.teamIds;
  h.state.getTeam(t1).score = 100;
  h.state.getTeam(t2).score = 50;
  h.state.getTeam(t3).score = 5; // último
  spinToQuestion(h);
  h.clock.advance(20000); // ninguém responde
  assert.equal(h.state.getTeam(t3).score, 30, 'último recebe 25');
});

test('roleta: 4 giros e termina', () => {
  const h = createRoundHarness(WheelRound, 'wheel', { teams: 2 });
  h.round.onStart();
  h.round.onAdminNext();
  for (let s = 0; s < 4; s++) {
    landWheel(h);
    assert.equal(h.round.phase, Phase.QUESTION);
    h.clock.advance(20000);
    assert.equal(h.round.phase, Phase.REVEAL);
    h.round.onAdminNext();
  }
  assert.equal(h.round.phase, Phase.SCOREBOARD);
});

test('roleta: girador escolhido pela lotaria ponderada (privado)', () => {
  const h = createRoundHarness(WheelRound, 'wheel', { teams: 3 });
  h.round.onStart();
  h.round.onAdminNext();
  const spinner = h.round.spinnerTeamId;
  assert.ok(h.round.getPrivateFor(spinner).isSpinner);
  const other = h.teamIds.find((id) => id !== spinner);
  assert.equal(h.round.getPrivateFor(other).isSpinner, false);
});

function pickAndGetSpinner(h) {
  h.round.onAdminNext();
  return h.round.spinnerTeamId;
}
