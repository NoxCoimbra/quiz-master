import { clamp01 } from '../shared';

// Geometria e tempos da Cadeia, partilhados pelo palco, HUD e realizador.

export const FIGURE = 0.76;
export const ROW_Z = 1.0;
export const STEP_UP = 0.75; // passo em frente de quem joga
export const HOLE_Y = -0.92; // quem cai fica com a cabeça de fora
export const RAIL_Y = 4.95;
export const ANCHOR = { x: -5.75, y: 3.85 }; // onde a corrente sai do tambor
export const PITCH = 0.76; // passo entre elos
export const POST_X = 6.6;
export const COUNTER = { x: 5.15, y: 3.62, z: 0 };

const spacing = (count) => Math.min(2.1, 11.6 / Math.max(1, count - 1));
export const slotX = (index, count) => (index - (count - 1) / 2) * spacing(count);

// Jogada (ms desde o início da fase): o elo voa, encaixa e — se for intruso —
// treme, parte-se e abre-se o buraco debaixo de quem o pôs.
export const LET_GO = 260; // o elo sai da mão
export const LAND = 750;
export const SNAP = 1500;
export const FALL = 1700;
export const TIMEOUT_FALL = 350;
// Fecho declarado: cadeado (certo) ou corrente rebentada ao meio (cedo demais).
export const CLOSE = 700;

// Posição do elo `i` (pode ser fracionário) numa corrente com `n` elos.
export function linkAt(i, n) {
  const u = n > 0 ? clamp01((i + 0.5) / n) : 0;
  const sag = Math.min(0.55, 0.035 * n * Math.sqrt(n));
  return [ANCHOR.x + (i + 0.5) * PITCH, ANCHOR.y - sag * 4 * u * (1 - u), 0];
}

// O que aconteceu na última jogada, só quando ainda é para encenar: um fecho
// declarado ou forçado pelo anfitrião não repete a jogada anterior.
export function moveToPlay(data, isReveal) {
  const move = data?.lastMove;
  if (!move) return null;
  if (isReveal && !['ultimo_sobrevivente', 'todos_eliminados'].includes(data.reason)) return null;
  return move;
}
