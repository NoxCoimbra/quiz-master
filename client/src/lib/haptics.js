// Vibração nos telemóveis (no-op no iOS Safari, que não suporta a API).
export const haptics = {
  lockIn: () => navigator.vibrate?.(20),
  correct: () => navigator.vibrate?.([40, 60, 40]),
  wrong: () => navigator.vibrate?.(250),
  yourTurn: () => navigator.vibrate?.([40, 40, 40, 40, 40]),
  bombTick: () => navigator.vibrate?.(15),
  eliminated: () => navigator.vibrate?.(400),
};
