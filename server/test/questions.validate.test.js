const { test } = require('node:test');
const assert = require('node:assert');
const { banks, validateAll, createDrawPool } = require('../src/questions');
const { validateBanks } = require('../src/questions/validate');
const { weightedSample } = require('../src/utils/shuffle');

test('todos os bancos reais passam a validação completa (sem config)', () => {
  const errors = validateAll(null);
  assert.deepEqual(errors, [], errors.join('\n'));
});

test('validação apanha schema inválido', () => {
  const bad = {
    choice: [
      { id: 'x1', type: 'choice', category: 'C', text: 'ok?', options: ['a', 'b'], correct: 0 }, // 2 opções
      { id: 'x1', type: 'choice', category: 'C', text: 'dup', options: ['a', 'b', 'c', 'd'], correct: 9 }, // id dup + correct fora
      { id: 'x2', type: 'ordering', category: 'C', text: 'ord', options: ['a', 'b', 'c', 'd'], correct: [0, 1, 2, 2] }, // não é permutação
    ],
  };
  const errors = validateBanks(bad);
  assert.ok(errors.some((e) => e.includes('4 opções')));
  assert.ok(errors.some((e) => e.includes('duplicado')));
  assert.ok(errors.some((e) => e.includes('permutação')));
  assert.ok(errors.some((e) => e.includes('índice 0-3')));
});

test('draw não repete perguntas dentro do mesmo jogo', () => {
  const used = new Set();
  const pool = createDrawPool(used);
  const total = banks.choice.length;
  const first = pool.draw({ type: 'choice', count: total });
  assert.equal(first.length, total);
  const again = pool.draw({ type: 'choice', count: 5 });
  assert.equal(again.length, 0, 'pool esgotado não pode devolver repetidos');
});

test('draw por categoria respeita a categoria e o usedIds partilhado', () => {
  const used = new Set();
  const pool = createDrawPool(used);
  const qs = pool.draw({ type: 'choice', category: 'Ciência', count: 3 });
  assert.equal(qs.length, 3);
  assert.ok(qs.every((q) => q.category === 'Ciência'));
  assert.ok(qs.every((q) => used.has(q.id)));
});

test('categoriesWithSupply filtra categorias com poucas perguntas', () => {
  const used = new Set();
  const pool = createDrawPool(used);
  const cats = pool.categoriesWithSupply('choice', 6);
  assert.ok(cats.length >= 4, `esperava >=4 categorias com >=6 perguntas, tive: ${cats.join(', ')}`);
  // esgota uma categoria e confirma que sai da lista
  pool.draw({ type: 'choice', category: cats[0], count: 99 });
  const after = pool.categoriesWithSupply('choice', 6);
  assert.ok(!after.includes(cats[0]));
});

test('weightedSample respeita pesos e não repõe', () => {
  const items = [
    { id: 'a', w: 3 },
    { id: 'b', w: 1 },
  ];
  // random determinístico: 0.5 → r = 0.5*4 = 2 → 2-3 <= 0 → sai 'a' primeiro
  const seq = [0.5, 0.0];
  const random = () => seq.shift();
  const picked = weightedSample(items, 2, (i) => i.w, random);
  assert.deepEqual(picked.map((i) => i.id), ['a', 'b']);
  // pedir mais do que há devolve tudo, sem repetidos
  const all = weightedSample(items, 10, (i) => i.w);
  assert.equal(all.length, 2);
  assert.notEqual(all[0].id, all[1].id);
});

test('draw sem categoria puxa perguntas com media acima da proporção do banco', () => {
  const baseFrac = banks.choice.filter((q) => q.media).length / banks.choice.length;
  let mediaDrawn = 0;
  const trials = 800;
  for (let t = 0; t < trials; t++) {
    const pool = createDrawPool(new Set());
    const [q] = pool.draw({ type: 'choice', count: 1 });
    if (q.media) mediaDrawn++;
  }
  const frac = mediaDrawn / trials;
  // peso 2× ⇒ esperado 2m/(2m+n) (~46% com banco a 30%), folga estatística
  // generosa (+8pp sobre a base ≈ 4σ com 800 draws)
  assert.ok(
    frac > baseFrac + 0.08,
    `media com peso 2× devia sair bem acima da base: base=${baseFrac.toFixed(2)} obtido=${frac.toFixed(2)}`
  );
});

test('draw com tags prefere perguntas com a tag mas não encrava sem elas', () => {
  const used = new Set();
  const pool = createDrawPool(used);
  const quick = pool.draw({ type: 'choice', tags: ['quick'], count: 5 });
  assert.equal(quick.length, 5);
  assert.ok(quick.every((q) => (q.tags || []).includes('quick')));
});
