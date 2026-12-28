const CATALOG = require('../../../shared/players/catalog.json');

// Receitas de personagem: { body, head, hair, …, colors: { skin, … } }.
// O catálogo partilhado (shared/players/catalog.json) é a única lista de peças;
// tudo o que vem da rede passa por aqui antes de entrar no estado do jogo.

const SLOTS = Object.keys(CATALOG.slots);
const HEX = /^#[0-9a-f]{6}$/i;
const isObject = (v) => !!v && typeof v === 'object' && !Array.isArray(v);

// Rigoroso: slots/cores a mais, a menos ou desconhecidos rejeitam a receita.
// Devolve uma cópia limpa, nunca o objeto recebido.
function validateRecipe(input) {
  if (!isObject(input)) return { ok: false, errors: ['receita_invalida'] };
  const errors = [];
  for (const key of Object.keys(input)) {
    if (key !== 'colors' && !SLOTS.includes(key)) errors.push('slot_desconhecido');
  }
  const recipe = {};
  for (const slot of SLOTS) {
    if (CATALOG.slots[slot].includes(input[slot])) recipe[slot] = input[slot];
    else errors.push(`peca_invalida:${slot}`);
  }
  const colors = isObject(input.colors) ? input.colors : {};
  for (const key of Object.keys(colors)) {
    if (!CATALOG.colors.includes(key)) errors.push('cor_desconhecida');
  }
  recipe.colors = {};
  for (const key of CATALOG.colors) {
    if (typeof colors[key] === 'string' && HEX.test(colors[key])) recipe.colors[key] = colors[key].toLowerCase();
    else errors.push(`cor_invalida:${key}`);
  }
  return errors.length ? { ok: false, errors } : { ok: true, recipe };
}

// O que calha a quem não escolhe: ditado pelo teamId, ou o seguinte da lista que
// não esteja ocupado.
function firstFree(teamId, options, isTaken) {
  let hash = 0;
  for (const char of String(teamId)) hash = (hash * 31 + char.charCodeAt(0)) >>> 0;
  const inOrder = options.map((_, i) => options[(hash + i) % options.length]);
  return inOrder.find((option) => !isTaken(option)) ?? inOrder[0];
}

// `taken` = receitas das outras equipas
function defaultRecipe(teamId, taken = []) {
  const used = new Set(taken.map((recipe) => JSON.stringify(recipe)));
  return structuredClone(firstFree(teamId, CATALOG.presets, ({ recipe }) => used.has(JSON.stringify(recipe))).recipe);
}

module.exports = { CATALOG, validateRecipe, defaultRecipe, firstFree };
