const { test } = require('node:test');
const assert = require('node:assert');
const Game = require('../../src/core/Game');
const TimerService = require('../../src/core/TimerService');
const WheelRound = require('../../src/rounds/WheelRound');
const CHALLENGES = require('../../src/rounds/wheel/challenges');
const { Phase } = require('../../src/core/Round');
const gameConfig = require('../../src/config/gameConfig');
const { createRoundHarness, fakeClock, seededRandom } = require('../helpers');
const { banks } = require('../../src/questions');

const EFFECTS = gameConfig.rounds.find((r) => r.type === 'wheel').effects;
const effectOf = (id) => EFFECTS.find((e) => e.id === id);

// Uma ronda de um só giro que calha sempre na fatia pedida.
function land(effectId, { teams = 3, scores = [], spinner = 0, seed = 42 } = {}) {
  const h = createRoundHarness(WheelRound, 'wheel', { teams, seed, configOverrides: { effects: [effectOf(effectId)], spins: 1 } });
  h.teamIds.forEach((id, i) => (h.state.getTeam(id).score = scores[i] ?? 100));
  h.round.onStart();
  h.round.onAdminNext();
  h.round.spinnerTeamId = h.teamIds[spinner];
  h.round.beginSpin();
  h.round.onDisplayEvent('wheelDone');
  h.clock.advance(h.roundCfg.effectRevealSec * 1000);
  const data = () => h.round.phaseData;
  return Object.assign(h, {
    data,
    step: () => (h.round.phase === Phase.CHALLENGE ? data().step : h.round.phase),
    right: () => h.round.currentQuestion.correct,
    wrong: () => (h.round.currentQuestion.correct + 1) % 4,
    pick: (i, kind, value) => h.round.onPick(h.teamIds[i], { kind, value }),
    answer: (i, value) => h.round.onAnswer(h.teamIds[i], value),
    scores: () => h.teamIds.map((id) => h.state.getTeam(id)?.score ?? null),
    drop: (i) => h.state.markDisconnected(`socket-${i + 1}`),
    mine: (i) => data().perTeam.find((p) => p.teamId === h.teamIds[i]),
    // deixa passar o tempo até a fase/passo mudar
    timeout(maxMs = 45000) {
      const { phaseId } = h.round;
      for (let ms = 0; h.round.phaseId === phaseId; ms += 100) {
        assert.ok(ms <= maxMs, `parado em ${h.step()}`);
        h.clock.advance(100);
      }
    },
  });
}

// ── girar ────────────────────────────────────────────────────────────
test('roleta: cada fatia tem desafio, textos e entrada nos dois idiomas', () => {
  const en = require('../../src/config/gameConfig.en');
  for (const effect of EFFECTS) {
    assert.equal(typeof CHALLENGES[effect.id]?.start, 'function', effect.id);
    assert.ok(effect.label && effect.desc && effect.weight > 0 && ['roxo', 'amarelo'].includes(effect.color));
  }
  assert.deepEqual(Object.keys(CHALLENGES).sort(), EFFECTS.map((e) => e.id).sort(), 'nenhum desafio órfão');
  assert.deepEqual(Object.keys(en.wheelEffects).sort(), EFFECTS.map((e) => e.id).sort());
  const { pt, en: english } = require('../../src/config/wheelPrompts');
  assert.equal(pt.dares.length, english.dares.length);
  assert.equal(pt.minds.length, english.minds.length);
  for (const mind of [...pt.minds, ...english.minds]) assert.equal(new Set(mind.options).size, 4, mind.text);
});

test('roleta: sem ninguém tocar em nada, 4 giros resolvem-se sozinhos e nunca repetem a fatia', () => {
  for (const teams of [1, 2, 3, 8]) {
    for (let seed = 1; seed <= 12; seed++) {
      const h = createRoundHarness(WheelRound, 'wheel', { teams, seed });
      h.round.onStart();
      h.round.onAdminNext();
      const seen = [];
      while (h.round.phase !== Phase.SCOREBOARD) {
        for (let s = 0; h.round.phase !== Phase.REVEAL; s++) {
          assert.ok(s < 120, `${h.round.effect.id} encravou em ${h.round.phase} com ${teams} equipas`);
          h.clock.advance(1000);
        }
        seen.push(h.round.effect.id);
        assert.equal(h.timers.hasPrefix('round:'), false, 'o REVEAL espera pelo espetáculo, sem timers esquecidos');
        h.round.onAdminNext();
      }
      assert.equal(seen.length, 4);
      assert.equal(new Set(seen).size, 4, seen.join());
      if (teams === 1) assert.ok(seen.every((id) => !effectOf(id).minTeams), 'sozinho só saem desafios que se jogam sozinho');
    }
  }
});

test('roleta: telemóveis caídos não contam para o mínimo de equipas de um desafio', () => {
  const h = createRoundHarness(WheelRound, 'wheel', { teams: 3 });
  h.state.markDisconnected('socket-1');
  h.state.markDisconnected('socket-2');
  h.round.onStart();
  h.round.onAdminNext();
  assert.equal(h.round.spinnerTeamId, h.teamIds[2]);
  assert.ok(!h.round.effect.minTeams);
});

test('roleta: só quem foi sorteado gira, e uma vez', () => {
  const h = createRoundHarness(WheelRound, 'wheel', { teams: 3 });
  h.round.onStart();
  h.round.onAdminNext();
  const spinner = h.round.spinnerTeamId;
  const other = h.teamIds.find((id) => id !== spinner);
  assert.ok(h.round.getPrivateFor(spinner).isSpinner);
  assert.equal(h.round.getPrivateFor(other).isSpinner, false);
  assert.equal(h.round.onPick(other, { kind: 'spin' }).accepted, false);
  assert.equal(h.round.onPick(spinner, { kind: 'spin' }).accepted, true);
  assert.equal(h.round.onPick(spinner, { kind: 'spin' }).accepted, false);
});

// ── duelo ────────────────────────────────────────────────────────────
test('duelo: rival, apostas, e o primeiro a acertar rouba 20 — sem esperar pelo outro', () => {
  const h = land('duel', { teams: 4 });
  const [me, rival, c, d] = h.teamIds;
  assert.equal(h.step(), 'rival');
  assert.equal(h.pick(1, 'challenge', c).accepted, false, 'só quem girou escolhe');
  assert.equal(h.pick(0, 'challenge', me).accepted, false, 'não se desafia a si próprio');
  assert.equal(h.pick(0, 'challenge', rival).accepted, true);
  h.timeout(600);
  assert.equal(h.step(), 'bet');
  assert.equal(h.pick(1, 'challenge', me).accepted, false, 'os duelistas não apostam');
  h.pick(2, 'challenge', rival);
  h.pick(3, 'challenge', me);
  h.timeout(600);
  assert.equal(h.step(), Phase.QUESTION);
  assert.deepEqual(h.data().playerIds, [me, rival]);
  assert.equal(h.answer(2, h.right()).accepted, false, 'a plateia não responde');
  h.answer(1, h.right());
  h.timeout(700);
  assert.equal(h.step(), Phase.REVEAL);
  assert.deepEqual(h.scores(), [80, 120, 110, 100]);
  assert.deepEqual(h.data().outcome, { winnerId: rival, loserId: me, betWinners: [c] });
  assert.equal(h.mine(1).delta, 20);
  assert.equal(h.mine(3).played, false);
  assert.equal(h.mine(3).delta, 0);
  assert.equal(h.state.getTeam(d).score, 100);
});

test('duelo: o primeiro a responder erra → o outro ainda pode ganhar', () => {
  const h = land('duel', { teams: 2, scores: [100, 5] });
  assert.equal(h.step(), Phase.QUESTION, 'com 2 equipas não há rival a escolher nem quem aposte');
  h.answer(1, h.wrong());
  h.clock.advance(3000);
  assert.equal(h.step(), Phase.QUESTION);
  h.answer(0, h.right());
  h.timeout(700);
  assert.deepEqual(h.scores(), [120, 0], 'o vencedor recebe sempre 20; o outro só perde o que tem');
  assert.equal(h.data().effectLog.find((e) => e.delta > 0).from, h.teamIds[1]);
});

test('duelo: ninguém escolhe, aposta ou responde → resolve-se pelos prazos', () => {
  const h = land('duel', { teams: 3 });
  h.timeout();
  assert.equal(h.step(), 'bet');
  assert.ok(h.teamIds.slice(1).includes(h.data().targetTeamId), 'rival à sorte');
  h.timeout();
  h.timeout();
  assert.equal(h.step(), Phase.REVEAL);
  assert.deepEqual(h.scores(), [100, 100, 100]);
});

test('duelo: o rival cai → não se espera por ele depois de o outro responder', () => {
  const h = land('duel', { teams: 2 });
  h.drop(1);
  h.answer(0, h.wrong());
  h.timeout(700);
  assert.equal(h.step(), Phase.REVEAL);
});

test('duelo: o rival escolhido sai do jogo antes de o passo fechar → escolhe-se outro', () => {
  const h = land('duel', { teams: 3 });
  h.pick(0, 'challenge', h.teamIds[1]);
  h.round.onTeamRemoved(h.teamIds[1]);
  h.state.removeTeam(h.teamIds[1]);
  h.timeout(600);
  assert.equal(h.data().targetTeamId, h.teamIds[2]);
});

// ── cadeira quente ───────────────────────────────────────────────────
test('cadeira quente: a sala vota no tema e só quem girou responde', () => {
  const h = land('hotSeat', { teams: 4 });
  assert.equal(h.step(), 'theme');
  const { options } = h.data();
  assert.equal(h.pick(0, 'vote', 0).accepted, false, 'quem vai responder não vota');
  assert.equal(h.pick(1, 'vote', 9).accepted, false);
  h.pick(1, 'vote', 2);
  h.pick(2, 'vote', 2);
  h.pick(3, 'vote', 1);
  h.timeout(600);
  assert.equal(h.step(), Phase.QUESTION);
  assert.equal(h.data().question.category, options[2]);
  h.answer(0, h.right());
  h.timeout(700);
  assert.deepEqual(h.scores(), [130, 100, 100, 100]);
});

test('cadeira quente: sem votos sai um tema à sorte; falhar ou calar-se paga aos outros', () => {
  const h = land('hotSeat', { teams: 3 });
  const { options } = h.data();
  h.timeout();
  assert.ok(options.includes(h.data().question.category));
  h.drop(0); // quem girou desliga-se
  h.timeout();
  assert.equal(h.step(), Phase.REVEAL);
  assert.deepEqual(h.scores(), [100, 110, 110]);
});

test('cadeira quente: só há temas ativados no admin', () => {
  const h = createRoundHarness(WheelRound, 'wheel', { teams: 2, configOverrides: { effects: [effectOf('hotSeat')], spins: 1 } });
  const allowed = [...new Set(banks.choice.map((q) => q.category))].slice(0, 2);
  h.setEnabledCategories(allowed);
  h.round.onStart();
  h.round.onAdminNext();
  h.round.onAdminSkip();
  assert.ok(h.round.phaseData.options.every((c) => allowed.includes(c)));
});

// ── dedo apontado ────────────────────────────────────────────────────
test('dedo apontado: vê-se a pergunta sem respostas, e só o apontado responde', () => {
  for (const hit of [true, false]) {
    const h = land('finger', { teams: 3 });
    assert.equal(h.step(), 'finger');
    const { prompt } = h.data();
    assert.ok(prompt && !h.data().options && !h.data().question, 'as respostas ainda não saem');
    h.pick(0, 'challenge', h.teamIds[2]);
    h.timeout(600);
    assert.equal(h.data().question.text, prompt);
    assert.equal(h.answer(0, h.right()).accepted, false);
    h.answer(2, hit ? h.right() : h.wrong());
    h.timeout(700);
    assert.deepEqual(h.scores(), hit ? [100, 100, 120] : [120, 100, 100]);
  }
});

test('dedo apontado: calar-se é falhar, mas cair da rede não castiga nem premeia', () => {
  const silent = land('finger', { teams: 2 });
  assert.equal(silent.step(), Phase.QUESTION, 'só há uma vítima possível');
  silent.timeout();
  assert.deepEqual(silent.scores(), [120, 100]);

  const gone = land('finger', { teams: 2 });
  gone.drop(1);
  gone.timeout();
  assert.equal(gone.data().outcome.void, true);
  assert.deepEqual(gone.scores(), [100, 100]);
});

// ── palavra a palavra ────────────────────────────────────────────────
test('palavra a palavra: a primeira certa leva 30, as outras 10, e só há uma tentativa', () => {
  const h = land('words', { teams: 4 });
  const { question, words } = h.data();
  assert.ok(words.everyMs > 0 && !question.media);
  assert.ok(h.round.phasePayload().durationMs > question.text.split(/\s+/).length * words.everyMs + 5000, 'há tempo para pensar depois da última palavra');
  h.answer(0, h.wrong());
  assert.equal(h.answer(0, h.right()).accepted, false);
  h.clock.advance(500);
  h.answer(2, h.right());
  h.clock.advance(500);
  h.answer(1, h.right());
  h.timeout();
  assert.deepEqual(h.scores(), [100, 110, 130, 100]);
  assert.equal(h.data().outcome.firstId, h.teamIds[2]);
});

// ── às cegas · relâmpago ─────────────────────────────────────────────
test('às cegas: a TV recebe o ritmo das respostas; certa vale 20', () => {
  const h = land('peek', { teams: 2 });
  assert.ok(h.data().peek.everyMs > 0 && !h.data().question.media);
  h.answer(0, h.right());
  h.answer(1, h.wrong());
  h.timeout(700);
  assert.deepEqual(h.scores(), [120, 100]);
});

test('relâmpago: fecha aos 5 segundos e nunca traz som ou vídeo', () => {
  for (let seed = 1; seed < 20; seed++) {
    const h = land('lightning', { teams: 2, seed });
    assert.ok(!['audio', 'video'].includes(h.data().question.media?.type));
    h.answer(0, h.right());
    h.clock.advance(5000);
    assert.equal(h.step(), Phase.REVEAL);
    assert.deepEqual(h.scores(), [120, 100]);
  }
});

// ── dedos em brasa ───────────────────────────────────────────────────
test('dedos em brasa: ganha quem der mais toques; o último não leva nada', () => {
  const h = land('taps', { teams: 3 });
  assert.equal(h.step(), 'tapReady');
  assert.equal(h.pick(0, 'taps', 5).accepted, false, 'ainda não começou');
  h.timeout();
  assert.equal(h.step(), 'taps');
  for (let i = 1; i <= 6; i++) {
    h.clock.advance(1000);
    h.pick(0, 'taps', i * 3);
    h.pick(1, 'taps', i * 8);
    h.pick(2, 'taps', i);
  }
  assert.equal(h.pick(1, 'taps', 10).accepted, true);
  assert.equal(h.data().taps[h.teamIds[1]], 48, 'uma mensagem atrasada não faz andar para trás');
  assert.ok(h.eventsOf('wheel:taps').length > 3, 'a TV vai recebendo a contagem');
  assert.equal(h.round.getPrivateFor(h.teamIds[1]).wheel.taps, 48, 'um telemóvel que religa continua de onde ia');
  h.timeout();
  assert.deepEqual(h.scores(), [120, 130, 100]);
  assert.deepEqual(h.data().outcome.taps, { [h.teamIds[0]]: 18, [h.teamIds[1]]: 48, [h.teamIds[2]]: 6 });
});

test('dedos em brasa: totais impossíveis são cortados; lixo é recusado', () => {
  const h = land('taps', { teams: 2 });
  h.timeout();
  h.clock.advance(1000);
  for (const junk of [-1, 2.5, 'x', null, Infinity]) assert.equal(h.pick(0, 'taps', junk).accepted, false);
  h.pick(0, 'taps', 100000);
  assert.ok(h.data().taps[h.teamIds[0]] <= 22);
});

test('dedos em brasa: empate reparte o lugar, zero toques não ganha, sozinho também dá', () => {
  const tie = land('taps', { teams: 4 });
  tie.timeout();
  tie.clock.advance(3000);
  tie.pick(0, 'taps', 20);
  tie.pick(1, 'taps', 20);
  tie.pick(2, 'taps', 5);
  tie.timeout();
  assert.deepEqual(tie.scores(), [130, 130, 110, 100]);

  const solo = land('taps', { teams: 1 });
  solo.timeout();
  solo.clock.advance(3000);
  solo.pick(0, 'taps', 20);
  solo.timeout();
  assert.deepEqual(solo.scores(), [130]);
});

// ── cabeças iguais ───────────────────────────────────────────────────
test('cabeças iguais: ganha a maioria; empates no topo ganham todos', () => {
  const h = land('mind', { teams: 4 });
  assert.equal(h.data().options.length, 4);
  h.pick(0, 'vote', 1);
  h.pick(1, 'vote', 1);
  h.pick(2, 'vote', 3);
  h.pick(3, 'vote', 1);
  h.timeout(600);
  assert.deepEqual(h.scores(), [120, 120, 100, 120]);
  assert.deepEqual(h.data().outcome.tally, [0, 3, 0, 1]);
  assert.equal(h.data().questionId, null, 'não conta como pergunta certa ou errada');

  const tie = land('mind', { teams: 4 });
  [1, 1, 2, 2].forEach((value, i) => tie.pick(i, 'vote', value));
  tie.timeout(600);
  assert.deepEqual(tie.scores(), [120, 120, 120, 120]);
});

test('cabeças iguais: cada um na sua, ou ninguém vota → ninguém ganha', () => {
  const h = land('mind', { teams: 3 });
  h.pick(0, 'vote', 0);
  h.pick(1, 'vote', 1);
  h.timeout(); // a 3.ª nunca responde
  assert.deepEqual(h.scores(), [100, 100, 100]);
  assert.deepEqual(h.data().outcome.best, []);
  const empty = land('mind', { teams: 2 });
  empty.timeout();
  assert.equal(empty.step(), Phase.REVEAL);
});

// ── desafio em palco ─────────────────────────────────────────────────
test('desafio em palco: feito e aprovado pela sala (empate aprova, quem aprova ganha 5)', () => {
  const h = land('dare', { teams: 3 });
  assert.equal(h.step(), 'dare');
  assert.equal(h.pick(1, 'dare', 'done').accepted, false, 'só quem girou');
  h.pick(0, 'dare', 'done');
  assert.equal(h.step(), 'judge');
  assert.equal(h.pick(0, 'vote', 1).accepted, false, 'não vota em si próprio');
  h.pick(1, 'vote', 1);
  h.pick(2, 'vote', 0);
  h.timeout(600);
  assert.deepEqual(h.scores(), [130, 105, 100]);
  assert.equal(h.data().outcome.approved, true);
});

test('desafio em palco: chumbado, trocado uma vez, ou passado à frente sem castigo', () => {
  const no = land('dare', { teams: 3 });
  no.pick(0, 'dare', 'done');
  no.pick(1, 'vote', 0);
  no.pick(2, 'vote', 0);
  no.timeout(600);
  assert.deepEqual(no.scores(), [100, 100, 100]);

  const swap = land('dare', { teams: 2 });
  const { dare } = swap.data();
  assert.equal(swap.pick(0, 'dare', 'pass').accepted, false, 'primeiro troca-se');
  swap.pick(0, 'dare', 'swap');
  assert.equal(swap.step(), 'dare');
  assert.notEqual(swap.data().dare, dare);
  assert.equal(swap.pick(0, 'dare', 'swap').accepted, false, 'só uma troca');
  swap.pick(0, 'dare', 'pass');
  assert.equal(swap.step(), Phase.REVEAL);
  assert.equal(swap.data().outcome.passed, true);
  assert.deepEqual(swap.scores(), [100, 100]);
});

test('desafio em palco: ninguém vota → vale; quem girou caiu e ninguém votou → não vale', () => {
  const quiet = land('dare', { teams: 3 });
  quiet.timeout();
  assert.equal(quiet.step(), 'judge', 'o tempo acaba e a sala vota à mesma');
  quiet.timeout();
  assert.deepEqual(quiet.scores(), [130, 100, 100]);

  const gone = land('dare', { teams: 3 });
  gone.drop(0);
  gone.timeout();
  gone.timeout();
  assert.deepEqual(gone.scores(), [100, 100, 100]);

  const alone = land('dare', { teams: 2 });
  alone.drop(1);
  alone.pick(0, 'dare', 'done');
  assert.equal(alone.step(), Phase.REVEAL, 'sem júri ligado não há votação');
  assert.equal(alone.scores()[0], 130);
});

// ── troca para cima ──────────────────────────────────────────────────
test('troca para cima: base primeiro, depois troca com quem está acima', () => {
  const h = land('swapRandom', { teams: 3, scores: [10, 100, 5] });
  h.answer(0, h.right());
  h.timeout();
  assert.deepEqual(h.scores(), [100, 20, 5]);
  assert.equal(h.mine(0).delta, 90);
  assert.equal(h.mine(1).delta, -80);

  const leader = land('swapRandom', { teams: 2, scores: [200, 50] });
  leader.answer(0, leader.right());
  leader.timeout();
  assert.deepEqual(leader.scores(), [220, 50], 'sem ninguém acima: +10 extra');
});

// ── robustez ─────────────────────────────────────────────────────────
test('roleta: Avançar e Saltar fecham qualquer passo; o jogo segue', () => {
  for (const { id } of EFFECTS) {
    const h = land(id, { teams: 3 });
    for (let i = 0; h.round.phase !== Phase.REVEAL; i++) {
      assert.ok(i < 6, `${id} não avança`);
      const { phaseId } = h.round;
      if (h.round.phase === Phase.CHALLENGE && i % 2) h.round.onAdminNext();
      else h.round.onAdminSkip();
      assert.notEqual(h.round.phaseId, phaseId);
    }
  }
});

test('roleta: quem girou e todas as outras equipas podem sair a meio de qualquer desafio', () => {
  for (const { id } of EFFECTS) {
    for (const leaving of [[0], [1, 2], [0, 1, 2]]) {
      const h = land(id, { teams: 4 });
      for (const i of leaving) {
        h.round.onTeamRemoved(h.teamIds[i]);
        h.state.removeTeam(h.teamIds[i]);
      }
      for (let i = 0; h.round.phase !== Phase.REVEAL; i++) {
        assert.ok(i < 6, id);
        h.timeout();
      }
      assert.ok(h.scores().every((score) => score === null || score >= 0));
    }
  }
});

test('roleta: religar a meio de um passo devolve o que já se escolheu e quem já agiu', () => {
  const h = land('mind', { teams: 3 });
  h.pick(1, 'vote', 2);
  const mine = h.round.getPrivateFor(h.teamIds[1]).wheel;
  assert.deepEqual(mine, { phaseId: h.round.phaseId, input: 2, taps: 0 });
  assert.deepEqual(h.round.getResyncState().answeredTeamIds, [h.teamIds[1]]);
  // quem já respondeu cai: espera-se pelos ligados, não se conta cabeças
  h.drop(1);
  h.pick(0, 'vote', 2);
  h.clock.advance(1000);
  assert.equal(h.step(), 'mind');
  h.pick(2, 'vote', 0);
  h.timeout(600);
  assert.equal(h.step(), Phase.REVEAL);
});

test('roleta: a pausa congela os passos e não oferece toques', () => {
  const clock = fakeClock();
  const emitted = [];
  const io = { emit: (event, payload) => emitted.push({ event, payload }), to: () => ({ emit() {} }), sockets: { sockets: new Map() } };
  const timers = new TimerService({ now: clock.now, schedule: clock.schedule, cancel: clock.cancel, onError: (err) => { throw err; } });
  const game = new Game(io, gameConfig, { random: seededRandom(5), timers });
  game.wallNow = clock.now;
  const [a, b] = ['A', 'B'].map((name, i) => game.handleJoin({ name }, { id: `s${i}` }).team.teamId);
  game.showAction('startShow', { preset: 'custom', rounds: ['wheel'] });
  while (game.round.phase !== Phase.WHEEL) clock.advance(500);
  game.round.effect = effectOf('taps');
  while (game.round.phaseData.step !== 'taps') clock.advance(100);
  clock.advance(1000);
  assert.equal(game.handlePick(a, { kind: 'taps', value: 10 }).accepted, true);
  game.pause();
  const left = timers.remaining('round:wheelStep');
  clock.advance(60000);
  assert.equal(game.handlePick(b, { kind: 'taps', value: 900 }).reason, 'em_pausa');
  assert.equal(game.round.phaseData.step, 'taps');
  game.resume();
  assert.equal(timers.remaining('round:wheelStep'), left);
  game.handlePick(b, { kind: 'taps', value: 900 });
  assert.ok(game.round.phaseData.taps[b] <= 22, 'o tempo parado não dá direito a toques');
  while (game.round.phase !== Phase.REVEAL) clock.advance(500);
  while (game.round?.type === 'wheel') clock.advance(1000);
  assert.ok(emitted.some((e) => e.event === 'round:ended'), 'o espetáculo segue sozinho');
});
