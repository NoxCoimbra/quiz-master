import { Phase } from '../../../net/protocol';
import { useStore } from '../../../state/store';
import { clamp01, smooth } from '../shared';
import { hasVisualMedia, rowWidth } from '../motion';

// Geometria e tempos de Ordena Lá Isso (partilhados por palco, HUD e câmara).
export const BELT = { z: -2.1, y: 2.5, width: 12.6, depth: 1.3, end: 6.15 };
export const CRATE = { width: 2.35, height: 1.5, depth: 0.7 };
export const SLOT_GAP = 2.72;
export const beltX = (slot) => (slot - 1.5) * SLOT_GAP;

// Reveal: o separador engole as caixas e devolve-as pela ordem certa.
export const EXIT_MS = 1100;
const EVERY_MS = 1150;
const TRAVEL_MS = 950;
export const LANDINGS = [0, 1, 2, 3].map((i) => EXIT_MS + 200 + i * EVERY_MS + TRAVEL_MS);
export const RESULT_MS = LANDINGS[3] + 500;

export function arrivalX(position, elapsedMs) {
  const u = smooth(clamp01((elapsedMs - (LANDINGS[position] - TRAVEL_MS)) / TRAVEL_MS));
  return BELT.end + (beltX(position) - BELT.end) * u;
}

export function orderingShot(round) {
  const { teams, lastQuestion } = useStore.getState();
  const media = hasVisualMedia(round.phaseData?.question || lastQuestion);
  const isReveal = round.phase === Phase.REVEAL;
  return {
    center: [0, 2.05, -0.4],
    width: Math.max(12.6, rowWidth(teams.length)),
    height: 4.8,
    depth: 0.6,
    elevation: 0.13,
    region: { x0: media ? 0.34 : 0.03, x1: 0.97, y0: isReveal ? 0.3 : 0.23, y1: 0.84 },
  };
}
