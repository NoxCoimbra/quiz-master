const { test } = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const CofreRound = require('../../src/rounds/CofreRound');
const Game = require('../../src/core/Game');
const { Phase } = require('../../src/core/Round');
const { createRoundHarness } = require('../helpers');
const { banks } = require('../../src/questions');
const { difficultyOf } = require('../../src/questions/difficulty');
const { loadAuthoredBanks } = require('../../src/questions/authoring');
const { validateBanks, choiceDemand } = require('../../src/questions/validate');
const QuestionHistory = require('../../src/questions/history');
const { maxQuestionsFor, difficultyFor, nearestLevels, splitTable } = require('../../src/rounds/cofre/rules');
const gameConfig = require('../../src/config/gameConfig');

const cfg = gameConfig.rounds.find((r) => r.type === 'cofre');
const [S1, S2, S3, S4, S5] = cfg.stepValues;

const harness = (teams, options = {}) => createRoundHarness(CofreRound, 'cofre', { teams, ...options });
const data = (h) => h.round.phaseData;
const fullQuestion = (h) => banks.choice.find((q) => q.id === data(h).question.id);
const score = (h, id) => h.state.getTeam(id).score;
// o próximo prazo da ronda acaba já (pergunta, reveal, decisão ou revelação)
const fire = (h) => h.timers.fire(h.timers.nextKey('round:'));

function start(h) {
  h.round.onStart();
  h.round.onAdminNext();
  assert.equal(h.round.phase, Phase.QUESTION);
}

// Responde por cada equipa (as que não aparecem ficam caladas) e vai até ao REVEAL.
function answer(h, right = [], wrong = []) {
  assert.equal(h.round.phase, Phase.QUESTION);
  const { correct } = fullQuestion(h);
  right.forEach((id) => assert.equal(h.round.onAnswer(id, correct).accepted, true));
  wrong.forEach((id) => assert.equal(h.round.onAnswer(id, (correct + 1) % 4).accepted, true));
  fire(h);
  assert.equal(h.round.phase, Phase.REVEAL);
  return data(h);
}

// Do REVEAL à decisão; decide por cada equipa e vai até à revelação.
function decide(h, leave = [], stay = []) {
  if (h.round.phase === Phase.REVEAL) fire(h);
  assert.equal(h.round.phase, Phase.DECISION);
  assert.equal(data(h).done, undefined);
  leave.forEach((id) => assert.equal(h.round.onPick(id, { kind: 'leave', value: true }).accepted, true));
  stay.forEach((id) => assert.equal(h.round.onPick(id, { kind: 'leave', value: false }).accepted, true));
  fire(h);
  assert.ok(data(h).done, 'decisões reveladas');
  return data(h);
}

const byTeam = (list) => Object.fromEntries(list.map((p) => [p.teamId, p]));

// ── regras ───────────────────────────────────────────────────────────
test('cofre: certa enche o saco (cada degrau vale mais); errada ou calada = fora e o saco cai na mesa', () => {
  const h = harness(4);
  const [t1, t2, t3, t4] = h.teamIds;
  start(h);
  const q = data(h);
  assert.deepEqual([q.heist, q.heists, q.questionInHeist, q.table, q.stepValue], [1, 2, 1, 0, S1]);
  assert.deepEqual([...q.inside].sort(), [...h.teamIds].sort(), 'todas começam dentro');
  assert.ok(Object.values(q.bags).every((bag) => bag === 0), 'de saco vazio');
  assert.ok(cfg.stepValues.every((value, i) => i === 0 || value > cfg.stepValues[i - 1]), 'cada degrau vale mais do que o anterior');

  let reveal = answer(h, [t1, t2, t3, t4]);
  assert.ok(reveal.perTeam.every((p) => p.correct && p.gained === S1 && p.bag === S1));
  decide(h, [], [t1, t2, t3, t4]);
  fire(h);

  // 2.ª pergunta: t3 erra, t4 não responde
  reveal = answer(h, [t1, t2], [t3]);
  const per = byTeam(reveal.perTeam);
  assert.equal(per[t1].bag, S1 + S2);
  assert.deepEqual([per[t3].caught, per[t3].dropped, per[t3].bag, per[t3].answered], [true, S1, 0, true]);
  assert.deepEqual([per[t4].caught, per[t4].dropped, per[t4].answered], [true, S1, false], 'não responder também é ser apanhado');
  assert.equal(reveal.table, 2 * S1, 'os dois sacos caíram na mesa');
  assert.deepEqual([...reveal.inside].sort(), [t1, t2].sort());
  assert.deepEqual(reveal.out[t3], { how: 'caught', amount: S1 });
  assert.equal(score(h, t1), 0, 'o saco só conta quando se sai');

  // quem está fora não responde nem decide
  fire(h);
  assert.equal(h.round.phase, Phase.DECISION);
  assert.equal(h.round.onPick(t3, { kind: 'leave', value: true }).reason, 'nao_elegivel');
  assert.equal(h.round.getPrivateFor(t3).inside, false);
  assert.deepEqual([h.round.getPrivateFor(t1).inside, h.round.getPrivateFor(t1).bag], [true, S1 + S2]);
});

test('cofre: sair guarda o saco nos pontos; ficar arrisca-o na pergunta seguinte', () => {
  const h = harness(3);
  const [t1, t2, t3] = h.teamIds;
  start(h);
  answer(h, [t1, t2, t3]);
  const done = decide(h, [t1], [t2, t3]).done;
  assert.deepEqual(done.leavers, [{ teamId: t1, bag: S1, share: 0, total: S1 }]);
  assert.deepEqual([...done.stayers].sort(), [t2, t3].sort());
  assert.equal(score(h, t1), S1);
  assert.equal(score(h, t2), 0);
  assert.deepEqual(data(h).out[t1], { how: 'left', amount: S1 });
  fire(h);
  assert.equal(h.round.phase, Phase.QUESTION);
  assert.deepEqual([...data(h).inside].sort(), [t2, t3].sort());
  assert.equal(h.round.onAnswer(t1, 0).reason, 'nao_elegivel');
});

test('cofre: as decisões são segredo até à revelação — a TV sabe QUEM decidiu, nunca O QUÊ', () => {
  const h = harness(3);
  const [t1, t2, t3] = h.teamIds;
  start(h);
  answer(h, [t1, t2, t3]);
  fire(h);
  const from = h.emitted.length - 1; // a fase DECISION, ainda sem decisões
  h.round.onPick(t1, { kind: 'leave', value: true });
  h.round.onPick(t2, { kind: 'leave', value: false });

  // tudo o que foi difundido e tudo o que um ecrã recebe ao religar
  const broadcast = JSON.stringify([h.emitted.slice(from), h.round.getSnapshot(), h.round.getResyncState()]);
  assert.ok(!/leave|stay|"decision":|"value"/.test(broadcast), `decisão à vista: ${broadcast}`);
  assert.deepEqual(data(h).decidedTeamIds, [t1, t2]);
  assert.deepEqual(h.round.getResyncState().answeredTeamIds, [t1, t2]);
  const answered = h.eventsOf('question:answered').at(-1);
  assert.deepEqual(answered, { teamId: t2, answeredCount: 2, eligibleCount: 3 });
  assert.equal(data(h).done, undefined);
  assert.equal(score(h, t1), 0, 'nada entra nos pontos antes da revelação');

  // cada telemóvel sabe a sua, e só a sua
  assert.deepEqual([h.round.getPrivateFor(t1).decision, h.round.getPrivateFor(t2).decision, h.round.getPrivateFor(t3).decision], ['leave', 'stay', null]);
  assert.equal(h.round.onPick(t1, { kind: 'leave', value: false }).reason, 'ja_decidiu');
  assert.equal(h.round.onPick(t3, { kind: 'leave', value: 'sair' }).reason, 'valor_invalido');

  // a última decisão fecha a fase: revelam-se todas juntas
  h.round.onPick(t3, { kind: 'leave', value: true });
  h.clock.advance(800);
  const { done } = data(h);
  assert.deepEqual(done.leavers.map((l) => l.teamId).sort(), [t1, t3].sort());
  assert.deepEqual(done.stayers, [t2]);
  assert.equal(h.round.getPrivateFor(t1).decision, null, 'depois da revelação já não há decisão pendente');
});

test('cofre: quem sai na mesma revelação reparte a mesa em partes iguais; o resto fica na mesa', () => {
  const h = harness(4);
  const [t1, t2, t3, t4] = h.teamIds;
  start(h);
  answer(h, [t1, t2, t3, t4]);
  decide(h, [], [t1, t2, t3, t4]);
  fire(h);
  answer(h, [t1, t2, t3], [t4]); // o saco de t4 (S1) cai na mesa
  const bag = S1 + S2;
  const share = Math.floor(S1 / 3);
  const rest = S1 - share * 3;
  assert.ok(rest > 0, 'o teste precisa de uma mesa que não se divida por 3');
  const { done, table, heistOver, lastHeist } = decide(h, [t1, t2, t3], []);
  assert.deepEqual(done.leavers, [t1, t2, t3].map((teamId) => ({ teamId, bag, share, total: bag + share })));
  assert.deepEqual([done.tableBefore, done.tableAfter, table], [S1, rest, rest]);
  [t1, t2, t3].forEach((id) => assert.equal(score(h, id), bag + share));
  assert.deepEqual([heistOver, lastHeist], [true, false]);
  assert.deepEqual(splitTable(100, 3), { share: 33, left: 1 });
  assert.deepEqual(splitTable(40, 0), { share: 0, left: 40 });
});

test('cofre: limite de perguntas por assalto = 4 + ceil(equipas / 2), calculado no início do assalto', () => {
  const expected = { 1: 5, 2: 5, 3: 6, 4: 6, 5: 7, 6: 7, 7: 8, 8: 8 };
  for (const [teams, max] of Object.entries(expected)) {
    assert.equal(maxQuestionsFor(cfg, Number(teams)), max, `${teams} equipas`);
    const h = harness(Number(teams));
    start(h);
    assert.equal(data(h).maxQuestions, max, `${teams} equipas (na ronda)`);
  }
  assert.deepEqual(cfg.maxQuestions, { base: 4, teamsPerExtra: 2 });
  assert.ok(cfg.stepValues.length >= maxQuestionsFor(cfg, gameConfig.maxTeams), 'há um degrau para cada pergunta possível');
});

test('cofre: a última pergunta do assalto é tudo ou nada — certa sai com saco + mesa, errada perde o saco', () => {
  const h = harness(2);
  const [t1, t2] = h.teamIds;
  start(h);
  for (let i = 1; i < 5; i++) {
    assert.equal(data(h).last, false, `pergunta ${i} não é a última`);
    answer(h, [t1, t2]);
    const pending = (fire(h), data(h));
    assert.equal(pending.nextIsLast, i === 4, 'quem decide sabe quando a seguinte é a última');
    decide(h, [], [t1, t2]);
    fire(h);
  }
  assert.deepEqual([data(h).questionInHeist, data(h).maxQuestions, data(h).last], [5, 5, true]);
  const bag = S1 + S2 + S3 + S4;
  const reveal = answer(h, [t1], [t2]);
  const per = byTeam(reveal.perTeam);
  assert.equal(reveal.final, true);
  assert.deepEqual([per[t1].left, per[t1].bag, per[t1].share, per[t1].banked], [true, bag + S5, bag, bag + S5 + bag], 'leva o saco e o que caiu na mesa nesta pergunta');
  assert.deepEqual([per[t2].caught, per[t2].dropped], [true, bag]);
  assert.equal(score(h, t1), 2 * bag + S5);
  assert.equal(score(h, t2), 0);
  assert.deepEqual([reveal.heistOver, reveal.table, reveal.inside.length], [true, 0, 0]);
  // sem fase de decisão: segue direto para o 2.º assalto
  fire(h);
  assert.equal(h.round.phase, Phase.QUESTION);
  assert.equal(data(h).heist, 2);
});

test('cofre: quem fica sozinho lá dentro tem exatamente mais uma pergunta, tudo ou nada', () => {
  for (const right of [true, false]) {
    const h = harness(3);
    const [t1, t2, t3] = h.teamIds;
    start(h);
    answer(h, [t1, t2, t3]);
    const shown = decide(h, [t2, t3], [t1]);
    assert.equal(shown.nextIsLast, true);
    fire(h);
    assert.deepEqual([data(h).questionInHeist, data(h).maxQuestions, data(h).last], [2, 6, true]);
    const reveal = answer(h, right ? [t1] : [], right ? [] : [t1]);
    assert.deepEqual([reveal.final, reveal.heistOver], [true, true]);
    assert.equal(score(h, t1), right ? S1 + S2 : 0);
    assert.equal(reveal.table, right ? 0 : S1, 'errou: o saco fica na mesa');
    fire(h);
    assert.equal(data(h).heist, 2, 'o assalto acabou');
  }
});

test('cofre: uma equipa sozinha a decidir (as outras foram apanhadas) também só tem mais uma', () => {
  const h = harness(3);
  const [t1, t2, t3] = h.teamIds;
  start(h);
  answer(h, [t1], [t2, t3]);
  fire(h);
  assert.equal(data(h).nextIsLast, true, 'sabe ao que vai antes de decidir');
  decide(h, [], [t1]);
  fire(h);
  assert.equal(data(h).last, true);
});

test('cofre: falham todos na mesma pergunta — os sacos vão para a mesa, que passa para o 2.º assalto', () => {
  const h = harness(3);
  const [t1, t2, t3] = h.teamIds;
  start(h);
  answer(h, [t1, t2, t3]);
  decide(h, [], [t1, t2, t3]);
  fire(h);
  const reveal = answer(h, [], [t1, t2]); // t3 nem responde
  assert.deepEqual([reveal.heistOver, reveal.lastHeist, reveal.table, reveal.inside.length], [true, false, 3 * S1, 0]);
  assert.ok(h.state.leaderboard().every((team) => team.score === 0));

  fire(h);
  const second = data(h);
  assert.equal(h.round.phase, Phase.QUESTION, 'sem ninguém dentro não há decisão');
  assert.deepEqual([second.heist, second.questionInHeist, second.table, second.carried], [2, 1, 3 * S1, 3 * S1]);
  assert.deepEqual([...second.inside].sort(), [...h.teamIds].sort(), 'voltam todas a entrar');
  assert.ok(Object.values(second.bags).every((bag) => bag === 0), 'de saco vazio outra vez');

  // quem sai primeiro no 2.º assalto leva a mesa que veio do 1.º
  answer(h, [t1, t2, t3]);
  decide(h, [t1], [t2, t3]);
  assert.equal(score(h, t1), S1 + 3 * S1);
});

test('cofre: a mesa que sobra do 2.º assalto perde-se e a ronda acaba', () => {
  const h = harness(2);
  const [t1, t2] = h.teamIds;
  start(h);
  answer(h, [], [t1, t2]); // 1.º assalto: apanhados à primeira, mesa vazia
  fire(h);
  answer(h, [t1, t2]);
  decide(h, [], [t1, t2]);
  fire(h);
  const reveal = answer(h, [], [t1, t2]);
  assert.deepEqual([reveal.heistOver, reveal.lastHeist, reveal.table], [true, true, 2 * S1]);
  fire(h);
  assert.equal(h.round.phase, Phase.SCOREBOARD);
  assert.ok(h.round.isFinished());
  assert.deepEqual(h.state.leaderboard().map((team) => team.score), [0, 0], 'ninguém fica com a mesa');
  assert.equal(h.eventsOf('score:applied').length, 0);
});

test('cofre: quem não decide a tempo sai (e quem caiu não faz esperar ninguém)', () => {
  const h = harness(3);
  const [t1, t2, t3] = h.teamIds;
  start(h);
  answer(h, [t1, t2, t3]);
  fire(h);
  assert.equal(h.round.phase, Phase.DECISION);
  assert.equal(h.lastEvent('round:phase').durationMs, cfg.decisionSec * 1000);
  h.clock.advance(cfg.decisionSec * 1000 - 1);
  assert.equal(data(h).done, undefined);
  h.clock.advance(1);
  let { done } = data(h);
  assert.deepEqual([...done.defaulted].sort(), [...h.teamIds].sort());
  assert.equal(done.leavers.length, 3);
  h.teamIds.forEach((id) => assert.equal(score(h, id), S1));

  // 2.º assalto: t3 cai da rede; as decisões de t1 e t2 fecham a fase sem esperar por ela
  fire(h);
  answer(h, [t1, t2, t3]);
  fire(h);
  h.state.markDisconnected('socket-3');
  h.round.onPick(t1, { kind: 'leave', value: false });
  h.round.onPick(t2, { kind: 'leave', value: false });
  h.clock.advance(800);
  ({ done } = data(h));
  assert.deepEqual(done.defaulted, [t3]);
  assert.deepEqual(done.leavers.map((l) => l.teamId), [t3], 'a equipa desligada sai com o que tinha');
  assert.equal(score(h, t3), 2 * S1);
});

test('cofre: a ronda nunca tira pontos e o tempo de resposta não encolhe', () => {
  const h = harness(4, { seed: 9 });
  h.teamIds.forEach((id, i) => { h.state.getTeam(id).score = 100 * (i + 1); });
  const before = Object.fromEntries(h.teamIds.map((id) => [id, score(h, id)]));
  start(h);
  let guard = 0;
  while (!h.round.isFinished() && guard++ < 200) {
    if (h.round.phase === Phase.QUESTION) {
      assert.equal(h.lastEvent('round:phase').durationMs, cfg.timeLimit * 1000);
      const { correct } = fullQuestion(h);
      data(h).inside.forEach((id, i) => h.round.onAnswer(id, (i + guard) % 3 ? correct : (correct + 1) % 4));
    } else if (h.round.phase === Phase.DECISION && !data(h).done) {
      data(h).inside.forEach((id, i) => h.round.onPick(id, { kind: 'leave', value: (i + guard) % 2 === 0 }));
    }
    fire(h);
  }
  assert.ok(h.round.isFinished());
  assert.ok(h.eventsOf('score:applied').length > 0);
  for (const event of h.eventsOf('score:applied')) {
    assert.ok(event.delta > 0, `delta ${event.delta}`);
    assert.equal(event.reason, 'cofre:saiu');
  }
  h.teamIds.forEach((id) => assert.ok(score(h, id) >= before[id]));
});

// ── dificuldade ──────────────────────────────────────────────────────
test('cofre: o nível sobe ao longo do assalto — começa no 1 e acaba no 3', () => {
  assert.deepEqual([1, 2, 3, 4, 5].map((i) => difficultyFor(i, 5)), [1, 1, 2, 2, 3]);
  assert.deepEqual([1, 2, 3, 4, 5, 6].map((i) => difficultyFor(i, 6)), [1, 1, 2, 2, 3, 3]);
  assert.deepEqual([1, 2, 3, 4, 5, 6, 7].map((i) => difficultyFor(i, 7)), [1, 1, 1, 2, 2, 3, 3]);
  assert.deepEqual([1, 2, 3, 4, 5, 6, 7, 8].map((i) => difficultyFor(i, 8)), [1, 1, 1, 2, 2, 2, 3, 3]);
  for (let max = 5; max <= 8; max++) {
    const levels = Array.from({ length: max }, (_, i) => difficultyFor(i + 1, max));
    assert.equal(levels[0], 1);
    assert.equal(levels.at(-1), 3);
    assert.ok(levels.every((level, i) => i === 0 || level >= levels[i - 1]), `nunca desce (${levels})`);
  }
  assert.deepEqual([nearestLevels(1), nearestLevels(2), nearestLevels(3)], [[1, 2, 3], [2, 1, 3], [3, 2, 1]]);
});

test('cofre: as perguntas saem do nível pedido, sem áudio nem vídeo, e nunca se repetem', () => {
  const h = harness(8, { seed: 3 });
  start(h);
  const seen = new Set();
  let guard = 0;
  while (!h.round.isFinished() && guard++ < 200) {
    if (h.round.phase === Phase.QUESTION) {
      const q = fullQuestion(h);
      const { questionInHeist, maxQuestions, difficulty, question, inside } = data(h);
      assert.equal(difficulty, difficultyFor(questionInHeist, maxQuestions));
      assert.equal(difficultyOf(q), difficulty, `pergunta ${questionInHeist}/${maxQuestions}: ${q.id}`);
      assert.ok(!q.media || q.media.type === 'image', `media ${q.media?.type}`);
      assert.ok(!seen.has(q.id), 'pergunta repetida');
      seen.add(q.id);
      assert.equal(question.correct, undefined, 'a resposta certa não vai para o ar');
      inside.forEach((id) => h.round.onAnswer(id, q.correct));
    } else if (h.round.phase === Phase.DECISION && !data(h).done) {
      data(h).inside.forEach((id) => h.round.onPick(id, { kind: 'leave', value: false }));
    }
    fire(h);
  }
  assert.equal(seen.size, 16, '8 equipas, ninguém sai: 2 assaltos × 8 perguntas');
});

test('cofre: sem perguntas por usar num nível, vai ao nível mais próximo', () => {
  const h = harness(2);
  const easy = banks.choice.filter((q) => difficultyOf(q) === 1);
  assert.ok(easy.length > 0, 'o banco tem perguntas fáceis');
  easy.forEach((q) => h.state.usedQuestionIds.add(q.id));
  start(h);
  assert.equal(data(h).difficulty, 1, 'o nível pedido continua a ser o 1');
  assert.equal(difficultyOf(fullQuestion(h)), 2, 'mas a pergunta veio do nível ao lado');
});

test('cofre: sem pergunta nenhuma, quem está dentro sai com o que tem e a ronda fecha', () => {
  const h = harness(2);
  const [t1, t2] = h.teamIds;
  start(h);
  answer(h, [t1, t2]);
  decide(h, [], [t1, t2]);
  banks.choice.forEach((q) => h.state.usedQuestionIds.add(q.id));
  fire(h);
  assert.equal(h.round.phase, Phase.SCOREBOARD);
  assert.deepEqual([score(h, t1), score(h, t2)], [S1, S1]);
});

test('dificuldade: opcional e só 1, 2 ou 3 — na autoria e no banco; sem ela conta como 2', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'cofre-perguntas-'));
  fs.mkdirSync(path.join(dir, 'escolha'));
  const question = (extra) => `{ pergunta: 'P?', opcoes: ['a *', 'b', 'c', 'd'], ${extra} }`;
  fs.writeFileSync(
    path.join(dir, 'escolha', 'tema.js'),
    `module.exports = { categoria: 'Tema', perguntas: [${[question('dificuldade: 3'), question(''), question('dificuldade: 4'), question("dificuldade: '2'"), question('dificuldade: 1.5')].join(',')}] };`
  );
  const { banks: loaded, errors } = loadAuthoredBanks(dir);
  assert.deepEqual(loaded.choice.map((q) => q.difficulty), [3, undefined, undefined, undefined, undefined]);
  assert.deepEqual(loaded.choice.map(difficultyOf), [3, 2, 2, 2, 2]);
  assert.equal(errors.length, 3);
  assert.match(errors[0], /tema\.js, pergunta 3: "dificuldade" tem de ser 1, 2, 3/);
  // os ids não dependem da dificuldade
  assert.deepEqual(loaded.choice.map((q) => q.id), [1, 2, 3, 4, 5].map((n) => `escolha-tema-${n}`));

  const ok = { id: 'x', type: 'boolean', category: 'C', text: 'T', correct: true };
  assert.deepEqual(validateBanks({ boolean: [{ ...ok, difficulty: 2 }, { ...ok, id: 'y' }] }), []);
  assert.match(validateBanks({ boolean: [{ ...ok, difficulty: 0 }] })[0], /difficulty tem de ser um inteiro de 1 a 3/);
});

test('dificuldade: não muda a chave do histórico — uma pergunta já vista continua vista', () => {
  const history = new QuestionHistory();
  const q = banks.choice[0];
  history.markSeen([q]);
  for (const difficulty of [undefined, 1, 3]) {
    assert.equal(history.lastSeen({ ...q, difficulty }), 1, `difficulty ${difficulty}`);
  }
  assert.equal(history.lastSeen({ ...q, text: `${q.text} (outra)` }), 0);
});

test('o sorteio filtra por dificuldade e a validação conta com O Cofre', () => {
  const h = harness(2);
  for (const level of [1, 2, 3]) {
    const pool = h.round.ctx.draw.available({ type: 'choice', difficulty: level });
    assert.ok(pool.length > 0 && pool.every((q) => difficultyOf(q) === level), `nível ${level}`);
  }
  assert.equal(choiceDemand(cfg, 8), 2 * 8, '2 assaltos × 8 perguntas com a casa cheia');
  assert.equal(choiceDemand(cfg, 7), 2 * 8, '7 equipas também dão 8 perguntas');
  assert.equal(choiceDemand(cfg, 2), 2 * 5);
});

// ── robustez ─────────────────────────────────────────────────────────
test('cofre: equipa retirada a meio — o saco sai com ela e a fase não fica à espera', () => {
  const h = harness(3);
  const [t1, t2, t3] = h.teamIds;
  start(h);
  answer(h, [t1, t2, t3]);
  decide(h, [], [t1, t2, t3]);
  fire(h);
  // a meio de uma pergunta: t3 é retirada; com t1 e t2 respondidos, o reveal vem já
  const { correct } = fullQuestion(h);
  h.round.onAnswer(t1, correct);
  h.round.onAnswer(t2, correct);
  h.round.onTeamRemoved(t3);
  h.state.removeTeam(t3);
  h.clock.advance(0);
  assert.equal(h.round.phase, Phase.REVEAL);
  assert.deepEqual(data(h).perTeam.map((p) => p.teamId).sort(), [t1, t2].sort());
  assert.equal(data(h).table, 0, 'o saco de quem foi retirado não vai para a mesa');
  assert.equal(h.round.getPrivateFor(t3).inside, false);

  // a meio da decisão: falta só t2, que é retirada — revela-se já
  fire(h);
  h.round.onPick(t1, { kind: 'leave', value: false });
  h.round.onTeamRemoved(t2);
  h.state.removeTeam(t2);
  h.clock.advance(0);
  assert.deepEqual(data(h).done.stayers, [t1]);
  assert.deepEqual(data(h).done.leavers, []);
  fire(h);
  assert.equal(data(h).last, true, 'ficou sozinha: a seguinte é a última');

  // a única equipa dentro é retirada a meio da pergunta: o assalto acaba
  h.round.onTeamRemoved(t1);
  h.clock.advance(0);
  assert.deepEqual([h.round.phase, data(h).heistOver], [Phase.REVEAL, true]);
});

test('cofre: o anfitrião empurra qualquer fase (Avançar / Saltar / Revelar)', () => {
  const h = harness(2);
  start(h);
  h.round.onAdminReveal();
  assert.equal(h.round.phase, Phase.REVEAL);
  h.round.onAdminNext(); // ninguém respondeu: assalto acabado, segue para o 2.º
  assert.deepEqual([h.round.phase, data(h).heist], [Phase.QUESTION, 2]);
  h.teamIds.forEach((id) => h.round.onAnswer(id, fullQuestion(h).correct));
  h.round.onAdminSkip();
  assert.equal(h.round.phase, Phase.REVEAL);
  h.round.onAdminNext();
  assert.equal(h.round.phase, Phase.DECISION);
  h.round.onAdminSkip();
  assert.ok(data(h).done, 'decisões fechadas à força: saem todos');
  h.round.onAdminNext();
  assert.equal(h.round.phase, Phase.SCOREBOARD);
});

test('cofre: jogo com uma equipa só', () => {
  const h = harness(1);
  const [t1] = h.teamIds;
  start(h);
  assert.deepEqual([data(h).maxQuestions, data(h).last], [5, false]);
  answer(h, [t1]);
  fire(h);
  assert.equal(data(h).nextIsLast, true);
  decide(h, [], [t1]);
  fire(h);
  assert.equal(data(h).last, true);
  answer(h, [t1]);
  assert.equal(score(h, t1), S1 + S2);
  fire(h);
  assert.equal(data(h).heist, 2);
  answer(h, [t1]);
  decide(h, [t1], []);
  fire(h);
  assert.equal(h.round.phase, Phase.SCOREBOARD);
  assert.equal(score(h, t1), S1 + S2 + S1);
});

test('cofre: todas as fases de espera têm prazo próprio (o espetáculo não precisa de as empurrar)', () => {
  const h = harness(3);
  const [t1, t2, t3] = h.teamIds;
  start(h);
  const timed = () => assert.ok(h.timers.hasPrefix('round:') && h.lastEvent('round:phase').deadline, `${h.round.phase} sem prazo`);
  timed();
  answer(h, [t1, t2, t3]);
  timed();
  assert.equal(h.lastEvent('round:phase').durationMs, cfg.revealMs);
  fire(h);
  timed();
  h.clock.advance(cfg.decisionSec * 1000);
  timed();
  assert.equal(h.lastEvent('round:phase').durationMs, cfg.heistEndMs, 'saíram todos: fecho do assalto');
});

// ── a Roleta sai de jogo, O Cofre entra ──────────────────────────────
test('a Roleta está desligada por uma só flag: fora do catálogo e das listas, mas o código continua lá', () => {
  const io = { emit() {}, to: () => ({ emit() {} }), sockets: { sockets: new Map() } };
  const game = new Game(io, gameConfig);
  game.handleJoin({ name: 'A' }, { id: 's1' });
  const wheel = gameConfig.rounds.find((r) => r.type === 'wheel');
  assert.equal(wheel.disabled, true);
  assert.deepEqual(gameConfig.rounds.filter((r) => r.disabled).map((r) => r.type), ['wheel']);

  const catalog = game.catalog().map((r) => r.type);
  assert.ok(!catalog.includes('wheel'));
  assert.ok(game.catalog().find((r) => r.type === 'cofre').implemented);
  // O Cofre ocupa o lugar da Roleta na ordem do catálogo
  const order = gameConfig.rounds.map((r) => r.type);
  assert.equal(order.indexOf('cofre') + 1, order.indexOf('wheel'));

  const presets = Object.fromEntries(game.show.presets().map((p) => [p.id, p.rounds.map((r) => r.type)]));
  for (const types of Object.values(presets)) assert.ok(!types.includes('wheel'));
  assert.ok(presets.normal.includes('cofre'));
  assert.deepEqual(presets.marathon, [...catalog.filter((type) => type !== 'finalCountdown'), 'finalCountdown']);

  // reativar é apagar a flag
  wheel.disabled = false;
  try {
    assert.ok(game.catalog().some((r) => r.type === 'wheel'));
    assert.ok(game.show.presets().find((p) => p.id === 'marathon').rounds.some((r) => r.type === 'wheel'));
  } finally {
    wheel.disabled = true;
  }
  assert.ok(Game.ROUND_CLASSES.wheel, 'a classe continua registada');
});
