const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('path');
const { pathToFileURL } = require('url');

const load = (file) => import(pathToFileURL(path.join(__dirname, '../../client/src/display3d', file)).href);
const seeded = (seed) => () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
const calm = { mood: 'thinking', talking: false, moving: false, focus: null, teams: 4, roam: [-1, 1], reducedMotion: false };

// corre o guião `seconds` a 30 fps; andar demora 1 s
function play(update, seconds, cue) {
  const seen = [];
  let walking = 0;
  let offset = 0;
  for (let t = 0; t < seconds; t += 1 / 30) {
    walking = Math.max(0, walking - 1 / 30);
    const state = update(1 / 30, { ...calm, ...cue, moving: walking > 0 });
    if (state.offset !== offset) {
      offset = state.offset;
      walking = 1;
    }
    if (seen.at(-1)?.act !== state.act || seen.at(-1).offset !== offset) seen.push({ act: state.act, offset, t });
  }
  return seen;
}

test('apresentador: calado varia entre afazeres e passeia sem sair do espaço livre', async () => {
  const { createActing } = await load('presenters/acting.js');
  const seen = play(createActing(seeded(7)), 120, { roam: [-0.4, 1] });
  assert.ok(new Set(seen.map(({ act }) => act)).size >= 4);
  assert.ok(new Set(seen.map(({ offset }) => offset)).size >= 2, 'anda');
  assert.ok(seen.every(({ offset }) => offset >= -0.4 && offset <= 1));
  assert.ok(!seen.some(({ act }) => act.startsWith('Talk')), 'sem voz não gesticula');
});

test('apresentador: a falar usa os gestos de fala e cala-se com a voz', async () => {
  const { createActing } = await load('presenters/acting.js');
  const update = createActing(seeded(3));
  play(update, 2, {});
  const talking = play(update, 40, { talking: true });
  assert.ok(new Set(talking.map(({ act }) => act).filter((act) => act.startsWith('Talk'))).size >= 2);
  const after = play(update, 3, {});
  assert.ok(!after.at(-1).act.startsWith('Talk'));
});

test('apresentador: para apontar volta à marca e não sai de lá', async () => {
  const { createActing } = await load('presenters/acting.js');
  const update = createActing(seeded(11));
  play(update, 60, {});
  const seen = play(update, 6, { mood: 'correct', focus: 'a' });
  assert.equal(seen.at(-1).offset, 0);
  const acts = seen.map(({ act }) => act);
  assert.ok(acts.indexOf('Correct') >= 0 && acts.indexOf('Point') > acts.indexOf('Correct'), acts.join());
  assert.ok(seen.slice(1).every(({ offset }) => offset === 0));
});

test('apresentador: movimento reduzido fica quieto na marca', async () => {
  const { createActing } = await load('presenters/acting.js');
  const seen = play(createActing(seeded(5)), 60, { reducedMotion: true, mood: 'celebrate' });
  assert.deepEqual([...new Set(seen.map(({ act, offset }) => `${act}${offset}`))], ['Idle0']);
});

test('apresentador: o espaço para andar pára antes dos pódios', async () => {
  const { freeSpace } = await load('presenters/acting.js');
  const [low, high] = freeSpace({ position: [0, 0, -0.7] }, { a: { position: [-1.95, 0.12, 0.1], size: 1 }, b: { position: [1.95, 0.12, 0.1], size: 1 } });
  assert.ok(low > -0.8 && low < 0 && high > 0 && high < 0.8);
  assert.deepEqual(freeSpace({ position: [0, 0, 0] }, { a: { position: [0.5, 0, 0] } })[1], 0);
});

test('classificação: só dança o primeiro lugar', async () => {
  const { leadersOf, playerMood, standingsMoods } = await load('players/moods.js');
  assert.deepEqual(standingsMoods({ scores: { a: 30, b: 20, c: 0 } }), { a: 'dance', b: 'clap', c: 'lose' });
  assert.deepEqual(standingsMoods({ scores: { a: 30, b: 30, c: 10 }, gains: { a: 5, b: 0, c: -5 } }), { a: 'dance', b: 'dance', c: 'wrong' });
  assert.deepEqual(standingsMoods({ scores: { a: 30, b: 20, c: 10 }, gains: { a: 0, b: 5, c: 0 } }), { a: 'dance', b: 'correct', c: 'clap' });
  // tudo a zero: ninguém dança, a não ser que o servidor diga quem ganhou
  assert.ok(Object.values(standingsMoods({ scores: { a: 0, b: 0 } })).every((mood) => mood !== 'dance'));
  assert.deepEqual(standingsMoods({ scores: { a: 0, b: 0 }, champion: 'b' }), { a: 'clap', b: 'dance' });
  assert.deepEqual(leadersOf({ a: 0 }), []);
  assert.equal(playerMood('focus', 'winner'), 'dance');
  assert.equal(playerMood('idle', 'draw'), 'clap');
});
