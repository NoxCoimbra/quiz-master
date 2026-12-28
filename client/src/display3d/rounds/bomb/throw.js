import { MathUtils } from 'three';
import { clamp01, smooth } from '../shared';

// Coreografia do passe, em matemática pura: dado o tempo dentro do salto, diz onde está
// a bomba em relação ao corpo de quem a tem, de quem a vai apanhar, e que clip toca por
// baixo. Uma TV recarregada (ou parada) a meio dá sempre a mesma pose.

// segundos dentro do salto (dura passRevealMs = 1,8 s); os sons estão em sound/stageCues.js
export const PASS = {
  WINDUP: 0.12, // vira-se para o alvo e começa a agachar
  LOW: 0.38, // bomba em baixo, joelhos dobrados
  RELEASE: 0.52, // abre as mãos
  CATCH: 1.1, // o outro agarra (o servidor não deixa rebentar antes: passCatchMs)
  STEADY: 1.62, // passou o coice
};
export const BOMB_RADIUS = 0.3;

// alturas no espaço do modelo e distância da bomba à barriga
const HOLD = [0, 1.02, 0.02];
const LOW = [0, 0.78, -0.02];
const HIGH = [0, 1.5, 0.05];
const CATCH = [0, 1.4, 0.06];
const SUNK = [0, 0.84, -0.02];
const OPEN = 0.1; // folga das mãos à espera

const mix = (a, b, k) => a.map((value, i) => MathUtils.lerp(value, b[i], k));
// passa por [t, pose] com velocidade nula em cada marca
function through(marks, t) {
  if (t <= marks[0][0]) return marks[0][1];
  for (let i = 1; i < marks.length; i++) {
    if (t < marks[i][0]) return mix(marks[i - 1][1], marks[i][1], smooth((t - marks[i - 1][0]) / (marks[i][0] - marks[i - 1][0])));
  }
  return marks[marks.length - 1][1];
}

const THROW = [[PASS.WINDUP, HOLD], [PASS.LOW, LOW]];
const RECEIVE = [[PASS.CATCH, CATCH], [PASS.CATCH + 0.17, SUNK], [PASS.CATCH + 0.36, [0, 1.08, 0.03]], [PASS.STEADY, HOLD]];

// { at, gap, weight, clip: { name, time } | null, turn: 0–1 (virado para o outro) }
export function thrower(t) {
  const after = t - PASS.RELEASE;
  let at = through(THROW, t);
  if (t > PASS.LOW) {
    // acelera até largar, e as mãos seguem o movimento
    const u = clamp01((t - PASS.LOW) / (PASS.RELEASE - PASS.LOW));
    at = mix(LOW, HIGH, u ** 1.7);
  }
  return {
    at,
    gap: after > 0 ? 0.12 * smooth(after / 0.18) : 0,
    weight: 1 - smooth((after - 0.12) / 0.33),
    clip: t < PASS.WINDUP || after > 0.1 ? null : { name: 'JumpStart', time: t < PASS.LOW ? ((t - PASS.WINDUP) / (PASS.LOW - PASS.WINDUP)) * 0.27 : 0.27 + Math.min(0.145, ((t - PASS.LOW) / (PASS.RELEASE - PASS.LOW)) * 0.145), hold: true },
    turn: smooth(t / 0.3) * (1 - smooth((t - 1.05) / 0.45)),
  };
}

export function receiver(t) {
  const past = t - PASS.CATCH;
  return {
    at: through(RECEIVE, t),
    gap: OPEN * (1 - smooth((t - (PASS.CATCH - 0.1)) / 0.1)),
    weight: smooth((t - 0.42) / 0.34),
    clip: past >= 0 && past < 0.42 ? { name: 'Land', time: 0.03 + past } : null,
    turn: smooth((t - 0.1) / 0.3) * (1 - smooth((past - 0.12) / 0.4)),
    lean: past > 0 ? -0.13 * Math.sin(Math.min(1, past / 0.42) * Math.PI) : 0,
  };
}

// Com a bomba nas mãos: cada vez mais nervoso. `tension` 0–1 conta só há quanto tempo a
// equipa a segura; não diz nada sobre o rastilho.
export function holder(time, tension) {
  const shake = 0.004 + 0.02 * tension;
  const sway = Math.sin(time * 1.9) * 0.02;
  return {
    at: [
      HOLD[0] + shake * Math.sin(time * 41) + sway,
      HOLD[1] + shake * 0.8 * Math.sin(time * 47 + 1.3) + Math.sin(time * 2.6) * 0.012,
      HOLD[2] + 0.02 * tension * Math.max(0, Math.sin(time * 1.3)),
    ],
    gap: 0,
    weight: 1,
    clip: null,
    turn: 0,
  };
}

// Arco pelo ar entre duas mãos. u: 0 = larga, 1 = agarra
export const flightU = (t) => clamp01((t - PASS.RELEASE) / (PASS.CATCH - PASS.RELEASE));
export function arc(from, to, u, out, lift = 0.75) {
  const distance = Math.hypot(to.x - from.x, to.z - from.z);
  out.lerpVectors(from, to, u);
  out.y += 4 * u * (1 - u) * (lift + distance * 0.13);
  return out;
}
