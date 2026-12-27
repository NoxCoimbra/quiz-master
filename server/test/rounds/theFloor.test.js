const { test } = require('node:test');
const assert = require('node:assert');
const TheFloorRound = require('../../src/rounds/TheFloorRound');
const { Phase } = require('../../src/core/Round');
const { S2C } = require('../../src/core/protocol');
const { createRoundHarness, fakeClock, seededRandom } = require('../helpers');
const Game = require('../../src/core/Game');
const TimerService = require('../../src/core/TimerService');
const gameConfig = require('../../src/config/gameConfig');
const { banks } = require('../../src/questions');
const { PICK_KINDS } = require('../../src/sockets/playerSocket');

const make = (teams, opts = {}) => createRoundHarness(TheFloorRound, 'theFloor', { teams, ...opts });
const last = (h) => h.lastEvent('round:phase');
const data = (h) => last(h).phaseData;
const count = (tiles, id) => tiles.filter((owner) => owner === id).length;

function start(h) {
  h.round.onStart();
  h.round.onAdminNext();
}

// até ao duelo: o desafiador escolhe o 1.º vizinho e a janela de apostas passa
function toDuel(h, bets = {}) {
  const pick = data(h);
  assert.equal(last(h).phase, Phase.DUEL_PICK);
  assert.equal(pick.state, 'choose');
  const challenger = pick.challengerTeamId;
  const defender = pick.neighbours[0].teamId;
  assert.equal(h.round.onPick(challenger, { kind: 'challenge', value: defender }).accepted, true);
  for (const [teamId, on] of Object.entries(bets)) h.round.onPick(teamId, { kind: 'bet', value: on });
  h.clock.advance(8000);
  assert.equal(h.round.phase, Phase.DUEL);
  return { challenger, defender };
}

function indexes(h) {
  const { item } = data(h).duel;
  const right = banks.pairs.find((p) => p.id === item.id).right;
  const correct = item.options.indexOf(right);
  return { correct, wrong: (correct + 1) % 4, right };
}

function contiguous(grid, teamId) {
  const mine = grid.tiles.map((owner, i) => (owner === teamId ? i : -1)).filter((i) => i >= 0);
  const seen = new Set([mine[0]]);
  const queue = [mine[0]];
  while (queue.length) {
    const i = queue.shift();
    const col = i % grid.cols;
    const around = [i - grid.cols, i + grid.cols, ...(col > 0 ? [i - 1] : []), ...(col < grid.cols - 1 ? [i + 1] : [])];
    for (const j of around) {
      if (grid.tiles[j] === teamId && !seen.has(j)) {
        seen.add(j);
        queue.push(j);
      }
    }
  }
  return seen.size === mine.length;
}

test('theFloor: reparte a grelha em territórios contíguos e equilibrados, com temas distintos (1 a 8 equipas)', () => {
  for (let n = 1; n <= 8; n++) {
    const h = make(n, { seed: n });
    h.round.onStart();
    assert.equal(h.round.phase, Phase.INTRO);
    const { grid, topics, maxDuels, duelNumber } = data(h);
    assert.equal(grid.tiles.length, 16);
    assert.equal(maxDuels, Math.min(6, Math.max(1, n - 2)), 'sobram sempre pelo menos dois territórios');
    assert.equal(duelNumber, 0);
    assert.ok(grid.tiles.every((owner) => h.teamIds.includes(owner)));
    const sizes = h.teamIds.map((id) => count(grid.tiles, id));
    assert.ok(Math.max(...sizes) - Math.min(...sizes) <= 1, `tamanhos ${sizes}`);
    for (const id of h.teamIds) assert.ok(contiguous(grid, id), `território partido com ${n} equipas`);
    assert.equal(new Set(Object.values(topics)).size, n, 'temas repetidos');
    assert.ok(data(h).rules.length > 0, 'o INTRO continua a levar as regras');
  }
});

test('theFloor: só o desafiador escolhe, e só um vizinho; sem escolha, vai um vizinho ao acaso', () => {
  const h = make(4);
  start(h);
  const pick = data(h);
  assert.equal(pick.state, 'choose');
  assert.equal(pick.duelNumber, 1);
  assert.equal(last(h).durationMs, 15000);
  const challenger = pick.challengerTeamId;
  const neighbourIds = pick.neighbours.map((n) => n.teamId);
  assert.ok(neighbourIds.length >= 1);
  assert.ok(!neighbourIds.includes(challenger));
  for (const n of pick.neighbours) {
    assert.equal(n.topic, pick.topics[n.teamId]);
    assert.equal(n.tiles, count(pick.grid.tiles, n.teamId));
  }
  const outsider = h.teamIds.find((id) => id !== challenger);
  assert.equal(h.round.onPick(outsider, { kind: 'challenge', value: neighbourIds[0] }).reason, 'nao_es_o_escolhido');
  assert.equal(h.round.onPick(challenger, { kind: 'challenge', value: challenger }).reason, 'valor_invalido');
  assert.equal(h.round.onPick(challenger, { kind: 'challenge', value: 'xpto' }).reason, 'valor_invalido');

  h.clock.advance(15000);
  const matchup = data(h);
  assert.equal(matchup.state, 'matchup');
  assert.ok(neighbourIds.includes(matchup.defenderTeamId));
  assert.equal(matchup.topic, matchup.topics[matchup.defenderTeamId], 'joga-se no tema do DESAFIADO');
  assert.equal(h.round.onPick(challenger, { kind: 'challenge', value: neighbourIds[0] }).reason, 'fora_de_tempo');
});

test('theFloor: apostas — só quem está de fora, uma vez, sem mexer no prazo', () => {
  const h = make(4);
  start(h);
  const challenger = data(h).challengerTeamId;
  const defender = data(h).neighbours[0].teamId;
  const others = h.teamIds.filter((id) => id !== challenger && id !== defender);
  assert.equal(h.round.onPick(others[0], { kind: 'bet', value: challenger }).reason, 'fora_de_tempo');
  h.round.onPick(challenger, { kind: 'challenge', value: defender });
  const { deadline, phaseId } = last(h);
  assert.deepEqual(data(h).bettorIds, []);

  h.clock.advance(3000);
  assert.equal(h.round.onPick(challenger, { kind: 'bet', value: challenger }).reason, 'nao_elegivel');
  assert.equal(h.round.onPick(others[0], { kind: 'bet', value: others[1] }).reason, 'valor_invalido');
  assert.equal(h.round.onPick(others[0], { kind: 'bet', value: challenger }).accepted, true);
  assert.equal(h.round.onPick(others[0], { kind: 'bet', value: defender }).reason, 'ja_respondeu');
  // a aposta NÃO re-anuncia a fase (phaseId novo recusaria apostas a caminho): segue por S2C.ANSWERED
  assert.equal(last(h).phaseId, phaseId, 'a aposta não muda o phaseId');
  assert.equal(h.round.phaseId, phaseId);
  assert.deepEqual(h.eventsOf(S2C.ANSWERED), [{ teamId: others[0], answeredCount: 1, eligibleCount: 2 }]);
  assert.equal(h.round.onPick(others[1], { kind: 'bet', value: defender }).accepted, true);
  assert.deepEqual(h.lastEvent(S2C.ANSWERED), { teamId: others[1], answeredCount: 2, eligibleCount: 2 });
  assert.equal(JSON.stringify(h.emitted).includes('"betOn"'), false, 'não se diz em quem apostou');
  assert.equal(last(h).deadline, deadline, 'a aposta não reinicia o relógio');
  assert.equal(h.round.getPrivateFor(others[0]).bet, challenger);
  assert.deepEqual(h.round.getResyncState().answeredTeamIds, others, 'quem religa recebe os apostadores no resync');

  h.clock.advance(5000);
  assert.equal(h.round.phase, Phase.DUEL);
  const { duel } = data(h);
  assert.equal(duel.activeTeamId, challenger, 'o desafiador responde primeiro');
  assert.equal(duel.topic, data(h).topics[defender]);
  assert.deepEqual(duel.clocks, { [challenger]: 25000, [defender]: 25000 });
  assert.equal(last(h).durationMs, 25000);
  assert.equal(duel.item.options.length, 4);
  assert.equal(new Set(duel.item.options).size, 4);
  assert.equal(duel.last, null);
  assert.deepEqual(data(h).bettorIds, others, 'o duelo leva quem apostou');
  assert.equal(h.round.onPick(others[1], { kind: 'bet', value: defender }).reason, 'fora_de_tempo');
});

test('theFloor: duas apostas enviadas com o MESMO phaseId são ambas aceites (pelo Game)', (t) => {
  const clock = fakeClock();
  t.mock.method(Date, 'now', clock.now);
  const io = { emit() {}, to: () => ({ emit() {} }), sockets: { sockets: new Map() } };
  const timers = new TimerService({ now: clock.now, schedule: clock.schedule, cancel: clock.cancel });
  const game = new Game(io, gameConfig, { random: seededRandom(7), timers });
  const teamIds = ['Alfa', 'Beta', 'Gama', 'Delta'].map((name, i) => game.handleJoin({ name }, { id: `s${i}` }).team.teamId);
  game.startRound('theFloor');
  game.adminNext();
  clock.advance(3000);
  assert.equal(game.round.phase, Phase.DUEL_PICK);
  const { challengerTeamId, neighbours } = game.round.phaseData;
  const defender = neighbours[0].teamId;
  assert.equal(game.handlePick(challengerTeamId, { kind: 'challenge', value: defender }, game.round.phaseId).accepted, true);

  const { phaseId } = game.round; // o que os dois telemóveis têm no ecrã
  const [b1, b2] = teamIds.filter((id) => id !== challengerTeamId && id !== defender);
  assert.equal(game.handlePick(b1, { kind: 'bet', value: defender }, phaseId).accepted, true);
  assert.equal(game.handlePick(b2, { kind: 'bet', value: challengerTeamId }, phaseId).accepted, true);
  assert.equal(game.round.phaseId, phaseId);
  assert.deepEqual(game.snapshotFor('display').round.answeredTeamIds, [b1, b2]);
  assert.equal(game.snapshotFor('player', b2).you.bet, challengerTeamId);
});

test('theFloor: certa cobra o tempo gasto e passa a vez; errada cobra tempo + 3 s e a vez fica', () => {
  const h = make(3);
  start(h);
  const { challenger, defender } = toDuel(h);
  const first = data(h).duel.item;
  assert.equal(JSON.stringify(data(h)).includes('correct'), false, 'a certa não vai no phaseData');
  assert.equal(h.round.onAnswer(defender, 0).reason, 'nao_e_a_tua_vez');
  assert.equal(h.round.onAnswer(challenger, 4).reason, 'valor_invalido');
  assert.equal(h.round.onAnswer(challenger, true).reason, 'valor_invalido');

  h.clock.advance(4000);
  let pick = indexes(h);
  assert.equal(h.round.onAnswer(challenger, pick.correct).accepted, true);
  let duel = data(h).duel;
  assert.equal(duel.clocks[challenger], 21000);
  assert.equal(duel.activeTeamId, defender);
  assert.deepEqual(duel.last, { teamId: challenger, correct: true, correctText: pick.right });
  assert.notEqual(duel.item.id, first.id);
  assert.equal(duel.itemNumber, 2);
  assert.equal(last(h).durationMs, 25000, 'o prazo é o relógio de quem tem a vez');

  h.clock.advance(2000);
  pick = indexes(h);
  h.round.onAnswer(defender, pick.wrong);
  duel = data(h).duel;
  assert.equal(duel.clocks[defender], 25000 - 2000 - 3000);
  assert.equal(duel.activeTeamId, defender, 'quem erra continua');
  assert.deepEqual(duel.last, { teamId: defender, correct: false, correctText: pick.right });
  assert.equal(duel.clocks[challenger], 21000, 'o relógio parado não mexe');
  assert.equal(last(h).durationMs, 20000);
  assert.equal(h.round.getPrivateFor(defender).isActive, true);
  assert.equal(h.round.getPrivateFor(challenger).inDuel, true);
  assert.equal(h.round.getPrivateFor(challenger).isChallenger, true);
});

test('theFloor: relógio a zero → o território todo muda de dono, tema trocado e apostas pagas', () => {
  const h = make(4);
  start(h);
  const before = data(h);
  const challenger = before.challengerTeamId;
  const defender = before.neighbours[0].teamId;
  const [b1, b2] = h.teamIds.filter((id) => id !== challenger && id !== defender);
  toDuel(h, { [b1]: defender, [b2]: challenger });
  const challengerTopic = before.topics[challenger];
  const lostTiles = count(before.grid.tiles, challenger);

  h.clock.advance(25000); // o desafiador não responde
  assert.equal(h.round.phase, Phase.REVEAL);
  const reveal = data(h);
  const { result } = reveal;
  assert.equal(result.winnerTeamId, defender);
  assert.equal(result.loserTeamId, challenger);
  assert.equal(result.tilesWon, lostTiles);
  assert.equal(result.clocks[challenger], 0);
  assert.equal(result.clocks[defender], 25000);
  assert.equal(count(reveal.grid.tiles, challenger), 0);
  assert.equal(count(reveal.grid.tiles, defender), 4 + lostTiles);
  assert.ok(result.tiles.every((i) => before.grid.tiles[i] === challenger && reveal.grid.tiles[i] === defender));
  assert.equal(reveal.topics[defender], challengerTopic, 'o vencedor fica com o tema que não se jogou');
  assert.equal(reveal.topics[challenger], undefined, 'o derrotado sai do mapa');
  assert.deepEqual(result.betOn, { [b1]: defender, [b2]: challenger });
  assert.deepEqual(result.betWinners, [b1]);
  const per = Object.fromEntries(reveal.perTeam.map((p) => [p.teamId, p]));
  assert.deepEqual(per[b1], { teamId: b1, answered: true, correct: true, delta: 10 });
  assert.deepEqual(per[b2], { teamId: b2, answered: true, correct: false, delta: 0 });
  assert.deepEqual(per[defender], { teamId: defender, answered: true, correct: true, delta: 0 });
  assert.deepEqual(per[challenger], { teamId: challenger, answered: true, correct: false, delta: 0 });
  assert.equal(h.state.getTeam(b1).score, 10);
  assert.equal(last(h).deadline, null, 'o resultado espera pelo anfitrião');

  // quem ficou sem casas não é sorteado nem aparece como vizinho, mas aposta
  h.round.onAdminNext();
  const pick = data(h);
  assert.equal(pick.state, 'choose');
  assert.equal(pick.duelNumber, 2);
  assert.notEqual(pick.challengerTeamId, challenger);
  assert.ok(pick.neighbours.every((n) => n.teamId !== challenger));
  h.round.onPick(pick.challengerTeamId, { kind: 'challenge', value: pick.neighbours[0].teamId });
  assert.equal(h.round.onPick(challenger, { kind: 'bet', value: pick.challengerTeamId }).accepted, true);
});

test('theFloor: a penalização também pode esgotar o relógio; o desafiador que ganha mantém o seu tema', () => {
  const h = make(2, { configOverrides: { clockSec: 5 } });
  start(h);
  const before = data(h);
  const { challenger, defender } = toDuel(h);
  h.round.onAnswer(challenger, indexes(h).correct);
  h.round.onAnswer(defender, indexes(h).wrong); // 5 → 2 s
  assert.equal(data(h).duel.clocks[defender], 2000);
  h.round.onAnswer(defender, indexes(h).wrong); // 2 → 0
  assert.equal(h.round.phase, Phase.REVEAL);
  const { result, topics, grid } = data(h);
  assert.equal(result.loserTeamId, defender);
  assert.equal(result.clocks[defender], 0);
  assert.equal(topics[challenger], before.topics[challenger]);
  assert.ok(grid.tiles.every((owner) => owner === challenger));

  // um só dono → acabou: reveal final
  h.round.onAdminNext();
  const final = data(h);
  assert.equal(final.final, true);
  assert.deepEqual(final.territory, [
    { teamId: challenger, tiles: 16, delta: 190, biggest: true },
    { teamId: defender, tiles: 0, delta: 0, biggest: false },
  ]);
  assert.equal(h.state.getTeam(challenger).score, 190);
  h.round.onAdminNext();
  assert.equal(h.round.phase, Phase.SCOREBOARD);
  assert.ok(h.round.isFinished());
});

test('theFloor: maxDuels duelos e depois o final; empate no maior território dá bónus a todos', () => {
  const h = make(8, { configOverrides: { maxDuels: 2 } });
  start(h);
  const losers = [];
  for (let d = 1; d <= 2; d++) {
    assert.equal(data(h).duelNumber, d);
    assert.equal(last(h).questionNumber, d);
    const { challenger } = toDuel(h);
    h.clock.advance(25000);
    assert.equal(data(h).result.loserTeamId, challenger);
    losers.push(challenger);
    h.round.onAdminNext();
  }
  const final = data(h);
  assert.equal(last(h).phase, Phase.REVEAL);
  assert.equal(final.final, true);
  const most = final.territory[0].tiles;
  assert.ok(most >= 4);
  for (const row of final.territory) {
    assert.equal(row.biggest, row.tiles === most);
    assert.equal(row.delta, row.tiles * 10 + (row.biggest ? 30 : 0));
    assert.equal(h.state.getTeam(row.teamId).score, row.delta);
  }
  assert.equal(final.territory.reduce((sum, row) => sum + row.tiles, 0), 16);
  assert.equal(final.perTeam.length, 8);
  h.round.onAdminNext();
  assert.equal(h.round.phase, Phase.SCOREBOARD);
});

test('theFloor: uma só equipa → sem duelo, direto ao final', () => {
  const h = make(1);
  start(h);
  assert.equal(h.round.phase, Phase.REVEAL);
  assert.equal(data(h).final, true);
  assert.equal(data(h).duelNumber, 0);
  assert.equal(h.state.getTeam(h.teamIds[0]).score, 16 * 10 + 30);
  h.round.onAdminNext();
  assert.equal(h.round.phase, Phase.SCOREBOARD);
});

test('theFloor: ninguém faz nada → a ronda chega ao fim sozinha com o anfitrião a avançar', () => {
  const h = make(5);
  start(h);
  let guard = 0;
  while (h.round.phase !== Phase.SCOREBOARD && guard++ < 40) {
    if (h.round.phase === Phase.REVEAL) h.round.onAdminNext();
    else h.clock.advance(30000);
  }
  assert.equal(h.round.phase, Phase.SCOREBOARD);
  assert.ok(h.state.leaderboard().every((t) => t.score >= 0));
});

test('theFloor: saltar/revelar — no duelo perde quem tem menos tempo (empate: quem tinha a vez); na escolha age como o prazo', () => {
  const h = make(3);
  start(h);
  h.round.onAdminSkip();
  assert.equal(data(h).state, 'matchup');
  const challenger = data(h).challengerTeamId;
  const defender = data(h).defenderTeamId;
  h.round.onAdminReveal();
  assert.equal(h.round.phase, Phase.DUEL);

  h.clock.advance(1000);
  h.round.onAnswer(challenger, indexes(h).correct); // desafiador 24 s, vez do desafiado
  h.clock.advance(500);
  h.round.onAdminSkip(); // desafiado fica com 24,5 s
  assert.equal(data(h).result.loserTeamId, challenger);
  assert.equal(data(h).result.clocks[defender], 24500);

  // empate: perde quem tinha a vez
  const h2 = make(2);
  start(h2);
  const duel2 = toDuel(h2);
  h2.round.forceReveal();
  assert.equal(data(h2).result.loserTeamId, duel2.challenger);
});

test('theFloor: equipa removida a meio do duelo → ganha o outro lado e as casas ficam sem dono', () => {
  const h = make(4);
  start(h);
  const before = data(h);
  const challenger = before.challengerTeamId;
  const defender = before.neighbours[0].teamId;
  const [b1, b2] = h.teamIds.filter((id) => id !== challenger && id !== defender);
  toDuel(h, { [b1]: challenger, [b2]: defender });

  h.round.onTeamRemoved(defender);
  h.state.removeTeam(defender);
  assert.equal(h.round.phase, Phase.REVEAL);
  const reveal = data(h);
  assert.equal(reveal.result.winnerTeamId, challenger);
  assert.equal(reveal.result.tilesWon, 0);
  assert.equal(count(reveal.grid.tiles, null), count(before.grid.tiles, defender));
  assert.equal(count(reveal.grid.tiles, defender), 0);
  assert.ok(reveal.perTeam.every((p) => p.teamId !== defender));
  assert.deepEqual(reveal.result.betWinners, [b1]);
  assert.equal(reveal.topics[defender], undefined);

  // a ronda continua sem ela
  h.round.onAdminNext();
  assert.equal(h.round.phase, Phase.DUEL_PICK);
  assert.ok(data(h).neighbours.every((n) => n.teamId !== defender));
});

test('theFloor: removida durante a escolha/apostas → sorteia-se outro duelo sem gastar o número', () => {
  const h = make(4);
  start(h);
  const first = data(h).challengerTeamId;
  h.round.onTeamRemoved(first);
  h.state.removeTeam(first);
  let pick = data(h);
  assert.equal(pick.state, 'choose');
  assert.equal(pick.duelNumber, 1);
  assert.notEqual(pick.challengerTeamId, first);
  assert.equal(count(pick.grid.tiles, null), 4);
  assert.ok(pick.neighbours.length >= 1);
  assert.ok(pick.neighbours.every((n) => n.teamId !== first));

  // espectador removido nas apostas: a aposta sai, o duelo mantém-se
  const challenger = pick.challengerTeamId;
  const defender = pick.neighbours[0].teamId;
  const bettor = h.teamIds.find((id) => ![first, challenger, defender].includes(id));
  h.round.onPick(challenger, { kind: 'challenge', value: defender });
  h.round.onPick(bettor, { kind: 'bet', value: defender });
  h.round.onTeamRemoved(bettor);
  h.state.removeTeam(bettor);
  pick = data(h);
  assert.equal(pick.state, 'matchup');
  assert.deepEqual(pick.bettorIds, []);

  // desafiado removido nas apostas: o duelo cai e, sem vizinhos, vai-se ao final
  h.round.onTeamRemoved(defender);
  h.state.removeTeam(defender);
  const next = data(h);
  if (next.final) {
    assert.equal(next.territory.length, 1);
  } else {
    assert.equal(next.state, 'choose');
    assert.equal(next.duelNumber, 1);
  }
  let guard = 0;
  while (h.round.phase !== Phase.SCOREBOARD && guard++ < 40) {
    if (h.round.phase === Phase.REVEAL) h.round.onAdminNext();
    else h.clock.advance(30000);
  }
  assert.equal(h.round.phase, Phase.SCOREBOARD);
});

test('theFloor: equipa desligada não é sorteada para desafiar', () => {
  for (let seed = 1; seed <= 6; seed++) {
    const h = make(3, { seed });
    h.state.markDisconnected('socket-1');
    start(h);
    assert.notEqual(data(h).challengerTeamId, h.teamIds[0]);
  }
});

test('theFloor: um duelo comprido recicla os itens do tema sem rebentar nem repetir de seguida', () => {
  const h = make(2);
  start(h);
  const { challenger, defender } = toDuel(h);
  const topic = data(h).duel.topic;
  const poolSize = banks.pairs.filter((p) => p.category === topic).length;
  let previous = null;
  for (let i = 0; i < poolSize * 2 + 3; i++) {
    const { duel } = data(h);
    assert.notEqual(duel.item.id, previous);
    assert.equal(banks.pairs.find((p) => p.id === duel.item.id).category, topic);
    assert.equal(new Set(duel.item.options).size, 4);
    previous = duel.item.id;
    h.round.onAnswer(duel.activeTeamId, indexes(h).correct);
  }
  assert.equal(h.round.phase, Phase.DUEL);
  assert.deepEqual(data(h).duel.clocks, { [challenger]: 25000, [defender]: 25000 });
  assert.ok(h.state.usedQuestionIds.size === 0, 'não gasta o banco de pares das outras rondas');
});

test("theFloor: os picks 'challenge' e 'bet' passam no socket", () => {
  assert.ok(PICK_KINDS.includes('challenge'));
  assert.ok(PICK_KINDS.includes('bet'));
});
