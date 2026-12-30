// Geometria do palco, partilhada pelo Stage e pelo realizador.
export const STEP = 0.22; // altura do estrado
export const FIGURE = 0.8;
const spacing = (count) => Math.min(2.2, 11.6 / Math.max(1, count - 1));
export const slotX = (index, count) => (index - (count - 1) / 2) * spacing(count);
export const rowWidth = (count) => (Math.max(1, count) - 1) * spacing(count) + 2.2;
