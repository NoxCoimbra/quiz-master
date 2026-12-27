// Geometria e tempos da linha de suspeitos, partilhados pelo palco, HUD e realizador.

export const STEP = 0.26; // altura do estrado
export const ROW_Z = 0.4;
export const FIGURE = 0.8;
export const LAMP_Y = 4.75;

const spacing = (count) => Math.min(2.2, 11.6 / Math.max(1, count - 1));
export const slotX = (index, count) => (index - (count - 1) / 2) * spacing(count);
export const rowWidth = (count) => (Math.max(1, count) - 1) * spacing(count) + 1.7;

// Desmascaramento, em ms desde done.resolvedAt: as setas aparecem voto a voto,
// apagam-se as luzes, o holofote percorre a fila e pára no batoteiro.
export const ARROW_EVERY = 380;
export const ARROW_MS = 520;
export const HUNT_MS = 2200;
export function timeline(done) {
  const votes = done?.votes?.length || 0;
  const dark = 300 + (votes ? votes * ARROW_EVERY + ARROW_MS + 500 : 300);
  return { dark, unmask: dark + HUNT_MS };
}
export const arrowAt = (index) => 300 + index * ARROW_EVERY;
