import CATALOG from '../../../shared/players/catalog.json';

// Personagens prontas a escolher. Uma "receita" diz que peça usar em cada slot e
// que cores aplicar; o servidor valida-a contra este mesmo catálogo.
export const PRESETS = CATALOG.presets;
export const thumbUrl = (id) => `${import.meta.env.BASE_URL}models/players/thumbs/${id}.webp`;

const same = (a, b) =>
  Object.keys(CATALOG.slots).every((slot) => a[slot] === b[slot]) &&
  CATALOG.colors.every((key) => a.colors?.[key]?.toLowerCase() === b.colors[key].toLowerCase());

export const presetFor = (recipe) => (recipe && PRESETS.find((p) => same(recipe, p.recipe))) || null;

// Só os presets têm miniatura; uma receita personalizada devolve null.
export function characterThumb(recipe) {
  const preset = presetFor(recipe);
  return preset ? thumbUrl(preset.id) : null;
}
