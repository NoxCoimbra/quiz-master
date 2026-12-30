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

// Desafios de quem girou: os protagonistas vêm à boca de cena; no REVEAL voltam à fila,
// que é onde caem os pontos. Quem girou tem lugar fixo do princípio ao fim do desafio.
const FRONT_Z = ROW_Z + 1.9;
export const CROWD_Z = 0.9; // a plateia recua enquanto há protagonistas
const PAIR_X = 1.35;
const ALONE = ['hotSeat', 'dare'];
const PAIRED = ['duel', 'finger']; // o rival ou a vítima entra ao lado quando é escolhido
export function frontOf({ phase, phaseData: data = {} }) {
  if (phase !== Phase.CHALLENGE && phase !== Phase.QUESTION) return {};
  const id = data.effect?.id;
  if (ALONE.includes(id)) return { [data.spinnerTeamId]: [0, 0, FRONT_Z] };
  if (!PAIRED.includes(id)) return {};
  return {
    [data.spinnerTeamId]: [-PAIR_X, 0, FRONT_Z],
    ...(data.targetTeamId ? { [data.targetTeamId]: [PAIR_X, 0, FRONT_Z] } : {}),
  };
}

// Corrida de toques: cada equipa sobe numa coluna, à escala da que vai à frente.
export const PILLAR_MAX = 2.2;
export const pillarHeight = (taps, top) => (PILLAR_MAX * taps) / Math.max(50, top);
export const isTapRace = ({ phase, phaseData: data = {} }) => data.effect?.id === 'taps' && phase !== Phase.WHEEL;

const NO_ANSWERS_REGION = { x0: 0.02, x1: 0.98, y0: 0.34, y1: 0.975 }; // só a barra e a linha por baixo

export function wheelShot(round) {
  const { teams, lastQuestion } = useStore.getState();
  const width = rowWidth(teams.length);
  const data = round.phaseData || {};
  if (round.phase === Phase.WHEEL) {
    return { center: [0, 3.12, 0.4], width: Math.max(11.5, width), depth: 2, height: 7.6, elevation: 0.05, region: { x0: 0.02, x1: 0.98, y0: 0.25, y1: 0.985 } };
  }
  if (isTapRace(round)) {
    return { center: [0, 2.35, ROW_Z], width, depth: 0.8, height: 5, elevation: 0.05, region: NO_ANSWERS_REGION };
  }
  const stage = round.phase === Phase.CHALLENGE || (round.phase === Phase.REVEAL && !data.questionId);
  const options = data.options || data.outcome?.options;
  const media = !stage && hasVisualMedia(data.question || lastQuestion);
  const region = media ? MEDIA_REGION : stage && !options ? NO_ANSWERS_REGION : QUESTION_REGION;
  if (Object.keys(frontOf(round)).length) {
    return { center: [0, 1.3, FRONT_Z], width: 6.4, depth: 0.5, height: 2.9, elevation: 0.07, region };
  }
  return { center: [0, 1.36, ROW_Z], width, depth: 0.8, height: 2.95, elevation: 0.08, region };
}
