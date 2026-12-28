const { test } = require('node:test');
const assert = require('node:assert');
const { profileStats, rivalries, hallOfFame, newUnlocks } = require('../src/profiles/stats');

// Registo de jogo mínimo. As equipas têm o id do perfil, para simplificar.
let seq = 0;
const answer = (teamId, correct, ms = 3000, category = 'História') => ({ teamId, correct, ms, category });
const round = (type, points, answers = [], tallies = {}) => {
  const ids = Object.keys(points);
  const results = Object.fromEntries(
    ids.map((id) => {
      const others = ids.filter((x) => x !== id);
      const worse = others.filter((x) => points[x] < points[id]).length;
      const better = others.filter((x) => points[x] > points[id]).length;
      return [id, { points: points[id], place: better + 1, beat: (worse + (others.length - worse - better) / 2) / others.length }];
    })
  );
  return { type, startedAt: 0, results, answers, tallies };
};
const game = (winner, scores, rounds, status = 'finished') => ({
  id: `g${++seq}`,
  startedAt: seq,
  status,
  winnerTeamId: status === 'finished' ? winner : null,
  teams: Object.entries(scores).map(([id, score]) => ({ teamId: id, profileId: id, name: id, score })),
  rounds,
});
const profiles = [{ id: 'afonso' }, { id: 'bia' }];
const repeat = (n, make) => Array.from({ length: n }, (_, i) => make(i));

test('vitórias só contam em jogos acabados; o resto do que se jogou conta sempre', () => {
  const rounds = [round('fastFinger', { afonso: 20, bia: 0 }, [answer('afonso', true)])];
  const games = [game('afonso', { afonso: 20, bia: 5 }, rounds), game('afonso', { afonso: 20, bia: 5 }, rounds, 'incomplete')];
  const stats = profileStats('afonso', games);
  assert.deepEqual([stats.games, stats.finishedGames, stats.wins, stats.winRate, stats.correct], [2, 1, 1, 1, 2]);
});

test('empate no topo: a vitória é de todos os que empataram', () => {
  const tied = { ...game('afonso', { afonso: 40, bia: 40, caio: 5 }, [round('fastFinger', { afonso: 40, bia: 40, caio: 5 })]), winnerTeamIds: ['afonso', 'bia'] };
  assert.deepEqual(['afonso', 'bia', 'caio'].map((id) => profileStats(id, [tied]).wins), [1, 1, 0]);
  const [rival] = rivalries('afonso', [tied], profiles);
  assert.deepEqual([rival.games, rival.ahead, rival.behind], [1, 0, 0]);
  assert.deepEqual(hallOfFame(profiles, [tied]).games[0].winnerTeamIds, ['afonso', 'bia']);
});

test('melhor modo e melhor categoria não se deixam enganar por um golpe de sorte', () => {
  const steady = repeat(6, () => game('bia', { afonso: 1, bia: 2 }, [
    round('wheel', { afonso: 30, bia: 10 }, repeat(5, () => answer('afonso', true, 3000, 'Cinema'))),
  ]));
  const lucky = game('bia', { afonso: 1, bia: 2 }, [
    round('bomb', { afonso: 5, bia: 0 }, repeat(3, () => answer('afonso', true, 3000, 'Química'))),
    round('dart', { afonso: 0, bia: 9 }, [answer('afonso', true, 3000, 'Moda')]),
  ]);
  const stats = profileStats('afonso', [...steady, lucky]);
  assert.equal(stats.bestRound.type, 'wheel');
  assert.equal(stats.bestCategory.category, 'Cinema');
  assert.equal(stats.byRound.at(-1).type, 'dart');
});

test('sem dados não há "melhor": nunca ganhou a ninguém nem acertou nada', () => {
  const stats = profileStats('afonso', [
    game('bia', { afonso: 0, bia: 9 }, [round('wheel', { afonso: 0, bia: 9 }, repeat(3, () => answer('afonso', false)))]),
  ]);
  assert.equal(stats.bestRound, null);
  assert.equal(stats.bestCategory, null);
  assert.equal(profileStats('bia', []).accuracy, null);
});

test('rapidez: só respostas certas, em rondas de carregar depressa', () => {
  const stats = profileStats('afonso', [
    game('afonso', { afonso: 1, bia: 0 }, [
      round('fastFinger', { afonso: 1, bia: 0 }, [answer('afonso', true, 1000), answer('afonso', true, 3000), answer('afonso', false, 100), answer('afonso', true, null)]),
      round('ordering', { afonso: 1, bia: 0 }, [answer('afonso', true, 25000)]),
    ]),
  ]);
  assert.deepEqual([stats.avgMs, stats.fastestMs, stats.timed, stats.lightning], [2000, 1000, 2, 1]);
});

test('quadro de honra: o mais rápido é o de menor tempo e há mínimos para entrar', () => {
  const rounds = [round('fastFinger', { afonso: 1, bia: 2 }, [
    ...repeat(10, () => answer('afonso', true, 2000)),
    ...repeat(10, (i) => answer('bia', i < 5, 4000)),
  ])];
  const hall = hallOfFame([...profiles, { id: 'caio' }], [game('bia', { afonso: 1, bia: 2 }, rounds)]);
  assert.deepEqual(hall.rankings.fastest.map((r) => r.profileId), ['afonso', 'bia']);
  assert.deepEqual(hall.rankings.accuracy.map((r) => [r.profileId, r.value]), [['afonso', 1], ['bia', 0.5]]);
  assert.deepEqual(hall.rankings.wins.map((r) => r.profileId), ['bia']);
  assert.deepEqual(hall.roundKings.map((k) => [k.type, k.profileId]), [['fastFinger', 'bia']]);
  assert.deepEqual(hall.categoryKings.map((k) => [k.category, k.profileId]), [['História', 'afonso']]);
  assert.equal(hall.players.find((p) => p.profileId === 'caio').games, 0);
});

test('rivais: o vencedor da Contagem Final fica à frente mesmo com menos pontos', () => {
  const r = [round('wheel', { afonso: 1, bia: 2 })];
  const games = [game('afonso', { afonso: 0, bia: 0 }, r), game('bia', { afonso: 3, bia: 9 }, r), game('x', { afonso: 0, bia: 0 }, r)];
  assert.deepEqual(rivalries('afonso', games, profiles), [{ profileId: 'bia', games: 3, ahead: 1, behind: 1 }]);
});

test('conquistas novas são só as deste jogo', () => {
  const r = () => [round('wheel', { afonso: 2, bia: 1 })];
  const first = game('afonso', { afonso: 2, bia: 1 }, r());
  const second = game('afonso', { afonso: 2, bia: 1 }, r());
  const third = game('afonso', { afonso: 2, bia: 1 }, r());
  const ids = (games, last) => newUnlocks([profiles[0]], games, last).map((u) => u.id);
  assert.deepEqual(ids([first], first), ['estreia', 'vitoria']);
  assert.deepEqual(ids([first, second], second), []);
  assert.deepEqual(ids([first, second, third], third), ['hattrick']);
});
