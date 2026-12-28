const test = require('node:test');
const assert = require('node:assert');
const GameState = require('../src/core/GameState');
const { CATALOG, validateRecipe, defaultRecipe } = require('../src/players/recipe');

const preset = (i = 0) => structuredClone(CATALOG.presets[i].recipe);

test('todos os presets são receitas válidas, com ids únicos e descrição (não um nome) nas duas línguas', () => {
  assert.ok(CATALOG.presets.length >= 10);
  assert.strictEqual(new Set(CATALOG.presets.map((p) => p.id)).size, CATALOG.presets.length);
  for (const { id, label, name, recipe } of CATALOG.presets) {
    assert.deepStrictEqual(validateRecipe(recipe), { ok: true, recipe }, id);
    assert.ok(label.pt && label.en);
    assert.equal(name, undefined, 'o nome da personagem é o de quem joga');
  }
});

test('receita personalizada (peças misturadas) é aceite', () => {
  const mix = { ...preset(0), hair: CATALOG.presets[3].recipe.hair, colors: { ...preset(0).colors, top: '#ABCDEF' } };
  const result = validateRecipe(mix);
  assert.ok(result.ok);
  assert.strictEqual(result.recipe.colors.top, '#abcdef');
});

test('rejeita peças, slots e cores desconhecidos, em falta ou de tipo errado', () => {
  const bad = [
    null, 'afro', [], {},
    { ...preset(), hair: 'peruca-pirata' },
    { ...preset(), hair: ['afro'] },
    { ...preset(), wings: 'dragon' },
    { ...preset(), top: undefined },
    { ...preset(), colors: undefined },
    { ...preset(), colors: { ...preset().colors, top: 'red' } },
    { ...preset(), colors: { ...preset().colors, top: '#fff;}' } },
    { ...preset(), colors: { ...preset().colors, aura: '#ffffff' } },
    JSON.parse('{"__proto__":{"hair":"afro"},"hair":"constructor"}'),
  ];
  for (const recipe of bad) assert.strictEqual(validateRecipe(recipe).ok, false, JSON.stringify(recipe));
});

test('a escolha fica na equipa, vai no estado público e sobrevive à religação', () => {
  const state = new GameState();
  const { team } = state.joinOrResume({ name: 'Craques', character: preset(4) }, 's1');
  assert.deepStrictEqual(state.publicTeams()[0].character, preset(4));

  state.markDisconnected('s1');
  state.joinOrResume({ teamId: team.teamId }, 's2');
  assert.deepStrictEqual(state.publicTeams()[0].character, preset(4));

  // telemóvel novo com o mesmo nome pode trocar de personagem
  state.joinOrResume({ name: 'craques', character: preset(6) }, 's3');
  assert.deepStrictEqual(state.publicTeams()[0].character, preset(6));
});

test('sem escolha ou com receita inválida: entra com a personagem de origem do teamId', () => {
  const state = new GameState();
  const a = state.joinOrResume({ name: 'A' }, 's1').team;
  const b = state.joinOrResume({ name: 'B', character: { ...preset(), hair: 'x' } }, 's2');
  assert.ok(b.ok);
  assert.deepStrictEqual(a.character, defaultRecipe(a.teamId));
  assert.deepStrictEqual(b.team.character, defaultRecipe(b.team.teamId, [a.character]));

  // uma receita má também não apaga a que já lá estava
  state.joinOrResume({ teamId: a.teamId, character: { hair: 'afro' } }, 's3');
  assert.deepStrictEqual(a.character, defaultRecipe(a.teamId));
});

test('com a sala cheia de indecisos não há personagens repetidas', () => {
  const state = new GameState();
  for (let i = 0; i < 8; i++) state.joinOrResume({ name: `Equipa ${i}` }, `s${i}`);
  const looks = state.publicTeams().map((t) => JSON.stringify(t.character));
  assert.strictEqual(new Set(looks).size, 8);
});
