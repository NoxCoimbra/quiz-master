/* eslint-disable react-refresh/only-export-components */
import { PlayerCharacter } from './players/PlayerCharacter';

// ══ LIGAÇÃO AOS CLIPS DE ANDAR ═════════════════════════════════════════
// ÚNICO sítio das cenas comuns (lobby, tema, roubo, classificação…) que sabe
// como uma personagem se desloca. Quem a move é o grupo pai (Podiums.jsx); aqui
// só se diz à personagem QUE está a mover-se:
//   moving   null | 'walk' | 'run' | 'jump'
// O modelo ainda não tem esses clips, por isso o passo é um saltinho do grupo
// (`stepBounce`). Quando os tiver: PlayerCharacter passa a usar `moving` e
// CLIPS_READY muda para true — nada mais precisa de mexer.
export const CLIPS_READY = false;

// Passada conforme a pressa (m/s); no ar ganha sempre o salto.
export const gaitFor = (speed, airborne) => (airborne ? 'jump' : speed < 0.15 ? null : speed > 4.2 ? 'run' : 'walk');

// Altura do passo a fingir, enquanto não há clip.
export const stepBounce = (moving, time, seed) =>
  CLIPS_READY || !moving || moving === 'jump' ? 0 : Math.abs(Math.sin(time * 9 + seed)) * 0.09;

export function MovingCharacter({ moving = null, ...props }) {
  return <PlayerCharacter {...props} moving={moving} />;
}
