const { test } = require('node:test');
const assert = require('node:assert');
const FastFingerRound = require('../src/rounds/FastFingerRound');
const { Phase } = require('../src/core/Round');
const { createRoundHarness } = require('./helpers');
const { categoryInfo } = require('../src/questions');

// Seletor de temas do admin: filtra as OFERTAS das escolhas de categoria.

test('com filtro ativo, só os temas ligados aparecem na escolha', () => {
  const h = createRoundHarness(FastFingerRound, 'fastFinger', { teams: 2 });
  h.setEnabledCategories(['História', 'Geografia']);
  h.round.onStart();
  h.round.onAdminNext();
  assert.equal(h.round.phase, Phase.CATEGORY_PICK);
  const { options } = h.lastEvent('round:phase').phaseData;
  assert.ok(options.length > 0);
  assert.ok(
    options.every((o) => ['História', 'Geografia'].includes(o)),
    `ofereceu tema desligado: ${options.join(', ')}`
  );
});

test('filtro que esvazia as opções é ignorado (a festa não encrava)', () => {
  const h = createRoundHarness(FastFingerRound, 'fastFinger', { teams: 2 });
  h.setEnabledCategories(['Categoria Que Não Existe']);
  h.round.onStart();
  h.round.onAdminNext();
  assert.equal(h.round.phase, Phase.CATEGORY_PICK);
  const { options } = h.lastEvent('round:phase').phaseData;
  assert.ok(options.length > 0, 'sem match, oferece todas em vez de encravar');
});

test('sem filtro (null) oferece de todas as categorias', () => {
  const h = createRoundHarness(FastFingerRound, 'fastFinger', { teams: 2 });
  h.round.onStart();
  h.round.onAdminNext();
  const { options } = h.lastEvent('round:phase').phaseData;
  assert.ok(options.length >= 4);
});

test('categoryInfo lista categorias de escolha e ordenação com contagens', () => {
  const info = categoryInfo();
  const choice = info.filter((i) => i.type === 'choice');
  const ordering = info.filter((i) => i.type === 'ordering');
  assert.ok(choice.length >= 9);
  assert.ok(ordering.length >= 4);
  assert.ok(info.every((i) => i.count > 0 && typeof i.category === 'string'));
});
