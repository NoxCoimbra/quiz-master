import { Phase } from '../../../net/protocol';
import { useStore } from '../../../state/store';
import { clamp01 } from '../shared';
import { MEDIA_REGION, QUESTION_REGION, hasVisualMedia, rowWidth } from '../motion';

// Geometria e tempos da Roleta da Sorte.
export const WHEEL = { y: 4.05, z: -0.9, radius: 2.5 };
export const ROW_Z = 1.9;
export const TOWER = { x: 4.2, y: 2.05, z: -0.7 }; // onde sobe quem gira
export const LADDER_Z = 0.7; // corredor entre a fila e o móvel, de onde se salta para a torre
export const LEVER_X = 3.2;

const SPIN_MS = 4500;
export const SPIN_DONE_MS = 4700; // tal como a TV clássica (o servidor espera 6 s)
const TURNS = 6;

// Ângulo (rad, no sentido dos ponteiros) que deixa a fatia `index` no ponteiro.
export const restAngle = (index, count) => Math.PI * 2 * (1 - (index + 0.5) / count);
export function spinAngle(index, count, elapsedMs) {
  const u = clamp01(elapsedMs / SPIN_MS);
  return (TURNS * Math.PI * 2 + restAngle(index, count)) * (1 - (1 - u) ** 3.2);
}

export function wheelShot(round) {
  const { teams, lastQuestion } = useStore.getState();
  const width = rowWidth(teams.length);
  if (round.phase === Phase.WHEEL) {
    return { center: [0, 3.12, 0.4], width: Math.max(11.5, width), depth: 2, height: 7.6, elevation: 0.05, region: { x0: 0.02, x1: 0.98, y0: 0.25, y1: 0.985 } };
  }
  const media = hasVisualMedia(round.phaseData?.question || lastQuestion);
  return { center: [0, 1.36, ROW_Z], width, depth: 0.8, height: 2.95, elevation: 0.08, region: media ? MEDIA_REGION : QUESTION_REGION };
}
