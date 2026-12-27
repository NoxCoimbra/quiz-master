import { Phase } from '../../../net/protocol';
import { useStore } from '../../../state/store';
import { MEDIA_REGION, QUESTION_REGION, SPACING, hasVisualMedia, rowWidth, slotX } from '../motion';

// Geometria e tempos de Lança o Dardo.
export const FIGURE = 0.72;
export const BALLOON = { y: 2.72, z: -0.35, radius: 0.33, spread: 0.36 };
export const TARGET_Z = -1.0;
export const MARK_Z = 4.2;
export const REST_Y = 3.62;

// Reveal: o dardo parte, crava, e só depois se veem as consequências.
export const THROW_MS = 500;
export const HIT_MS = 1100;
export const LEAVE_MS = 2900; // a equipa eliminada desce pelo alçapão
export const HOME_MS = 3600; // o atirador volta ao seu lugar

// Marca de lançamento num intervalo entre postos, para não tapar ninguém.
export const markX = (count) => (count % 2 ? SPACING / 2 : 0);

// Onde está cada balão de uma equipa: enquanto há dois, lado a lado.
export function balloonAt(index, count, slot, lives) {
  const side = lives > 1 ? (slot - (lives - 1) / 2) * 2 * BALLOON.spread : 0;
  return [slotX(index, count) + side, BALLOON.y + (slot % 2) * 0.12, BALLOON.z];
}

export function dartShot(round) {
  const { teams, lastQuestion } = useStore.getState();
  const width = rowWidth(teams.length);
  if (round.phase === Phase.QUESTION) {
    const media = hasVisualMedia(round.phaseData?.question || lastQuestion);
    return { center: [0, 1.6, 0], width, height: 3.7, elevation: 0.08, region: media ? MEDIA_REGION : QUESTION_REGION };
  }
  return { center: [0, 0.8, 0], width: Math.max(9.5, width), depth: 0.6, height: 6.5, elevation: 0.38, region: { x0: 0.03, x1: 0.97, y0: 0.23, y1: 0.97 } };
}
