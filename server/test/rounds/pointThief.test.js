const { test } = require('node:test');
const assert = require('node:assert');
const PointThiefRound = require('../../src/rounds/PointThiefRound');
const { Phase } = require('../../src/core/Round');
const { createRoundHarness } = require('../helpers');
const { banks } = require('../../src/questions');

function startToQuestion(h) {
  h.round.onStart();
  h.round.onAdminNext();
  const pick = h.lastEvent('round:phase').phaseData;
  h.round.onPick(pick.chooserTeamId, { kind: 'category', value: pick.options[0] });
  h.clock.advance(2500);
  assert.equal(h.round.phase, Phase.QUESTION);
}

function correctOf(h) {
  const q = h.lastEvent('round:phase').phaseData.question;
  return banks.choice.find((item) => item.id === q.id).correct;
}

test('ladrão: só quem carregou primeiro responde; certa pontua e rouba à vítima escolhida', () => {
  const h = createRoundHarness(PointThiefRound, 'pointThief', { teams: 3 });
  const [t1, t2, t3] = h.teamIds;
  h.state.getTeam(t3).score = 100; // para haver o que roubar
  startToQuestion(h);
  const correct = correctOf(h);

  // sem buzz não se responde
  assert.equal(h.round.onAnswer(t1, correct).reason, 'nao_e_a_tua_vez');

  assert.ok(h.round.onBuzz(t1).accepted);
  assert.ok(h.round.onBuzz(t2).accepted);
  assert.equal(h.round.onBuzz(t1).reason, 'ja_na_fila');
  assert.equal(h.round.getPrivateFor(t1).isActive, true);
  assert.equal(h.round.getPrivateFor(t2).queuePosition, 1);
  // quem está na fila ainda não responde
  assert.equal(h.round.onAnswer(t2, correct).reason, 'nao_e_a_tua_vez');

  assert.ok(h.round.onAnswer(t1, correct).accepted);
  assert.equal(h.round.phase, Phase.REVEAL);
  assert.equal(h.lastEvent('round:phase').phaseData.thiefTeamId, t1);
  assert.equal(h.state.getTeam(t1).score, 15);
  assert.equal(h.state.getTeam(t2).score, 0, 'quem ficou na fila não pontua');

  // pausa dramática → escolha da vítima
  h.clock.advance(3500);
  assert.equal(h.round.phase, Phase.STEAL_PICK);
  assert.ok(h.round.getPrivateFor(t1).canSteal);
  assert.equal(h.round.getPrivateFor(t2).canSteal, false);
  assert.equal(h.round.onPick(t2, { kind: 'victim', value: t3 }).accepted, false);

  assert.ok(h.round.onPick(t1, { kind: 'victim', value: t3 }).accepted);
  assert.equal(h.state.getTeam(t1).score, 40, '15 da certa + 25 roubados');
  assert.equal(h.state.getTeam(t3).score, 75);
  assert.ok(h.lastEvent('steal:done'));

  h.round.onAdminNext();
  assert.equal(h.round.phase, Phase.QUESTION);
});

test('ladrão: errar custa pontos (nunca abaixo de 0), bloqueia e passa a vez ao seguinte', () => {
  const h = createRoundHarness(PointThiefRound, 'pointThief', { teams: 3 });
  const [t1, t2, t3] = h.teamIds;
  h.state.getTeam(t1).score = 30;
  h.state.getTeam(t2).score = 4;
  h.state.getTeam(t3).score = 50;
  startToQuestion(h);
  const correct = correctOf(h);
  const wrong = (correct + 1) % 4;

  h.round.onBuzz(t1);
  h.round.onBuzz(t2);
  h.round.onBuzz(t3);
  h.round.onAnswer(t1, wrong);
  assert.equal(h.state.getTeam(t1).score, 20, '−10');
  assert.equal(h.round.phase, Phase.QUESTION, 'a pergunta continua para a fila');
  assert.equal(h.round.getPrivateFor(t1).lockedOut, true);
  assert.equal(h.round.onBuzz(t1).reason, 'bloqueado');
  assert.equal(h.round.getPrivateFor(t2).isActive, true);

  // t2 deixa passar os 8 segundos → penalização clampada a 0 e passa a t3
  h.clock.advance(8000);
  assert.equal(h.state.getTeam(t2).score, 0, 'tinha 4: só perde 4');
  assert.equal(h.round.getPrivateFor(t3).isActive, true);

  h.round.onAnswer(t3, correct);
  const reveal = h.lastEvent('round:phase').phaseData;
  assert.equal(reveal.thiefTeamId, t3);
  const byTeam = Object.fromEntries(reveal.perTeam.map((p) => [p.teamId, p]));
  assert.equal(byTeam[t1].delta, -10);
  assert.equal(byTeam[t2].delta, -4, 'o delta mostrado é o aplicado');
  assert.equal(byTeam[t3].delta, 15);
});

test('ladrão: roubo clampado — vítima com 10 pontos só perde 10', () => {
  const h = createRoundHarness(PointThiefRound, 'pointThief', { teams: 2 });
  const [t1, t2] = h.teamIds;
  h.state.getTeam(t2).score = 10;
  startToQuestion(h);
  h.round.onBuzz(t1);
  h.round.onAnswer(t1, correctOf(h));
  h.clock.advance(3500);
  h.round.onPick(t1, { kind: 'victim', value: t2 });
  assert.equal(h.state.getTeam(t2).score, 0, 'nunca fica negativa');
  assert.equal(h.state.getTeam(t1).score, 15 + 10, 'só recebe o que a vítima tinha');
});

test('ladrão: timeout da escolha rouba automaticamente ao líder', () => {
  const h = createRoundHarness(PointThiefRound, 'pointThief', { teams: 3 });
  const [t1, t2, t3] = h.teamIds;
  h.state.getTeam(t2).score = 50;
  h.state.getTeam(t3).score = 200; // líder
  startToQuestion(h);
  h.round.onBuzz(t1);
  h.round.onAnswer(t1, correctOf(h));
  h.clock.advance(3500);
  assert.equal(h.round.phase, Phase.STEAL_PICK);
  h.clock.advance(15000); // stealTimeoutSec
  assert.equal(h.state.getTeam(t3).score, 175, 'líder perdeu 25');
  assert.equal(h.state.getTeam(t1).score, 40);
});

test('ladrão: ninguém carrega → reveal sem ladrão quando a janela fecha', () => {
  const h = createRoundHarness(PointThiefRound, 'pointThief', { teams: 2 });
  startToQuestion(h);
  h.clock.advance(20000);
  assert.equal(h.round.phase, Phase.REVEAL);
  assert.equal(h.lastEvent('round:phase').phaseData.thiefTeamId, null);
  h.clock.advance(5000); // não há transição para STEAL_PICK
  assert.equal(h.round.phase, Phase.REVEAL);
  h.round.onAdminNext();
  assert.equal(h.round.phase, Phase.QUESTION);
});

test('ladrão: todos erram → reveal sem ladrão assim que a fila esvazia e a janela fecha', () => {
  const h = createRoundHarness(PointThiefRound, 'pointThief', { teams: 2 });
  startToQuestion(h);
  const wrong = (correctOf(h) + 1) % 4;
  h.teamIds.forEach((t) => h.round.onBuzz(t));
  h.round.onAnswer(h.teamIds[0], wrong);
  h.round.onAnswer(h.teamIds[1], wrong);
  assert.equal(h.round.phase, Phase.QUESTION, 'a janela de buzz ainda está aberta');
  h.clock.advance(20000);
  assert.equal(h.round.phase, Phase.REVEAL);
  assert.equal(h.lastEvent('round:phase').phaseData.thiefTeamId, null);
});

// O tema dá vantagem a quem o escolhe — por isso parte-se em 3+3 e o segundo
// tema nunca vai para quem escolheu o primeiro.
test('ladrão: 2 blocos de 3, temas diferentes e escolhedores diferentes', () => {
  const h = createRoundHarness(PointThiefRound, 'pointThief', { teams: 4 });
  assert.equal(h.roundCfg.blocks, 2);
  assert.equal(h.roundCfg.questionsPerBlock, 3);
  assert.equal(h.round.totalQuestions, 6);

  const picks = [];
  // joga 6 perguntas sem ninguém carregar (sem roubo → o admin avança direto do reveal)
  for (let q = 0; q < 6; q++) {
    if (q === 0) h.round.onAdminNext(); // INTRO → countdown → categoryPick
    if (h.round.phase === Phase.CATEGORY_PICK) {
      const pick = h.lastEvent('round:phase').phaseData;
      picks.push({ chooser: pick.chooserTeamId, category: pick.options[0] });
      h.round.onPick(pick.chooserTeamId, { kind: 'category', value: pick.options[0] });
      h.clock.advance(2500);
    }
    assert.equal(h.round.phase, Phase.QUESTION, `pergunta ${q + 1} devia estar aberta`);
    h.clock.advance(20000);
    assert.equal(h.round.phase, Phase.REVEAL);
    h.round.onAdminNext();
  }

  assert.equal(picks.length, 2, 'houve exatamente 2 escolhas de tema');
  assert.notEqual(picks[0].chooser, picks[1].chooser, 'escolhedores diferentes');
  assert.notEqual(picks[0].category, picks[1].category, 'temas diferentes');
  assert.equal(h.round.phase, Phase.SCOREBOARD, 'a ronda terminou depois das 6');
  assert.ok(h.round.isFinished());
});

// Caso-limite: com 1 equipa não há outro escolhedor possível — não pode encravar.
test('ladrão: com uma equipa só, o 2.º bloco arranca mesmo assim', () => {
  const h = createRoundHarness(PointThiefRound, 'pointThief', { teams: 1 });
  for (let q = 0; q < 6; q++) {
    if (q === 0) h.round.onAdminNext();
    if (h.round.phase === Phase.CATEGORY_PICK) {
      const pick = h.lastEvent('round:phase').phaseData;
      h.round.onPick(pick.chooserTeamId, { kind: 'category', value: pick.options[0] });
      h.clock.advance(2500);
    }
    assert.equal(h.round.phase, Phase.QUESTION, `pergunta ${q + 1} devia estar aberta`);
    h.clock.advance(20000);
    h.round.onAdminNext();
  }
  assert.equal(h.round.phase, Phase.SCOREBOARD);
  assert.ok(h.round.isFinished());
});

test('ladrão: só se rouba a quem tem pontos', () => {
  const h = createRoundHarness(PointThiefRound, 'pointThief', { teams: 3 });
  const [t1, t2, t3] = h.teamIds;
  h.state.getTeam(t3).score = 20;
  startToQuestion(h);
  h.round.onBuzz(t1);
  h.round.onAnswer(t1, correctOf(h));
  h.clock.advance(3500);
  assert.deepEqual(h.lastEvent('round:phase').phaseData.candidates.map((c) => c.teamId), [t3]);
  assert.equal(h.round.onPick(t1, { kind: 'victim', value: t2 }).reason, 'vitima_sem_pontos');
  assert.equal(h.round.stealDone, null);
  assert.ok(h.round.onPick(t1, { kind: 'victim', value: t3 }).accepted);
  assert.equal(h.lastEvent('steal:done').amount, 20);
});

test('ladrão: ninguém tem pontos → o roubo é saltado com aviso e a ronda segue', () => {
  const h = createRoundHarness(PointThiefRound, 'pointThief', { teams: 3 });
  startToQuestion(h);
  h.round.onBuzz(h.teamIds[0]);
  h.round.onAnswer(h.teamIds[0], correctOf(h));
  h.clock.advance(3500);
  const { phaseData } = h.lastEvent('round:phase');
  assert.equal(h.round.phase, Phase.STEAL_PICK);
  assert.deepEqual(phaseData.done, { skipped: true, reason: 'sem_pontos' });
  assert.equal(h.lastEvent('steal:done'), undefined);
  assert.equal(h.round.getPrivateFor(h.teamIds[0]).canSteal, false);
  assert.equal(h.state.getTeam(h.teamIds[0]).score, 15);
  h.round.onAdminNext();
  assert.equal(h.round.phase, Phase.QUESTION);
});
