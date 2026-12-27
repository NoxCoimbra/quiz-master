// Geometria do palco, partilhada por pódios, apresentador e câmara.
// Unidades ≈ metros; a câmara olha de +Z para -Z.

export const HOST_POSITION = [0, 0.3, -0.7];
export const WALL = { radius: 11, centerZ: 4, height: 6.6, arc: 2.2 };

const INNER_X = 1.95;
const SPACING = 1.5;

// Duas alas à volta do apresentador, em arco (as pontas avançam para a câmara).
export function podiumSlot(index, count) {
  const left = Math.ceil(count / 2);
  const onLeft = index < left;
  const step = onLeft ? left - 1 - index : index - left;
  const x = (onLeft ? -1 : 1) * (INNER_X + step * SPACING);
  return { position: [x, 0.12, x * x * 0.03], rotationY: -x * 0.05 };
}

// Meia-largura do conjunto (para a câmara enquadrar de 0 a 8 equipas).
export const podiumHalfWidth = (count) =>
  INNER_X + Math.max(0, Math.ceil(count / 2) - 1) * SPACING + 0.85;
