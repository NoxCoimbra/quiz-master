// Colunas da Contagem Final. A altura é função ABSOLUTA da pontuação (não da do
// líder): a coluna de toda a gente desce quando os pontos escoam.
export const LOWEST = 0.92; // a chapa com os pontos fica sempre à vista
const RANGE = 2.35;
const HALF = 260; // pontos a que a coluna vai a meio

export const columnHeight = (score) => {
  const points = Math.max(0, score || 0);
  return LOWEST + (RANGE * points) / (points + HALF);
};

export const columnX = (index, count) => (index - (count - 1) / 2) * Math.min(2.3, Math.max(1.62, 12.9 / Math.max(1, count)));

export const shotIn = (region) => ({
  center: [0, 2.35, 0],
  width: 13.5,
  height: 5.2,
  depth: 0.7,
  elevation: 0.11,
  region,
});

// Fim do jogo: o vencedor (o palco põe-no em x = 0) à direita da classificação.
export const VICTORY_SHOT = { center: [0, 2.9, 0], width: 4.2, height: 5.4, elevation: 0.04, azimuth: -0.12, region: { x0: 0.56, x1: 0.99, y0: 0.04, y1: 0.98 } };
