// Lugares da Bomba: uma roda larga em ziguezague — os X são todos diferentes e
// igualmente espaçados, por isso quem está à frente nunca tapa quem está atrás.
// Partilhado pelo palco e pelo realizador.
const RING = { x: 6.4, z: 2.35 };
const GAP = 2.3;
const HALF_WIDTH = 5.25;
export const HEAD = 2.2; // altura a que a bomba pousa (em cima da cabeça)

export function seatXZ(index, count) {
  const gap = Math.min(GAP, (HALF_WIDTH * 2) / Math.max(1, count - 1));
  const x = (index - (count - 1) / 2) * gap;
  if (count <= 2) return [x * 1.4, 0];
  const back = index % 2 === 1;
  // compensa a perspetiva (a fila de trás parece mais estreita): X iguais NO ECRÃ
  return [x * (back ? 1.12 : 0.93), (back ? -1 : 1) * RING.z * Math.sqrt(1 - (x / RING.x) ** 2)];
}

export const shotIn = (region) => ({
  center: [0, 1.25, 0],
  width: 12.2,
  height: 5.8,
  depth: 1.2,
  elevation: 0.5,
  region,
});
