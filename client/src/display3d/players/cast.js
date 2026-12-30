import { createContext } from 'react';
import { Vector3 } from 'three';

// Que clip toca cada personagem. Duas posturas: 'desk' (atrás de um pódio, mãos no
// tampo) e 'free' (de pé num palco, braços soltos). Várias opções no mesmo humor =
// cada personagem fica com a sua, para um grupo não reagir em coro.
//   loop  ciclo · once  toca uma vez e volta ao repouso com a expressão `face`
//   again segundos de calma até repetir o `once` · hands 'clap': bate palmas por cima do ciclo
//   exit  segundos a partir dos quais já pode sair (por omissão, o do próprio clip)
const HAPPY = { smile: 0.9, browsUp: 0.4 };
const SAD = { frown: 0.8, browsUp: 0.3 };

export const CASTS = {
  desk: {
    rest: 'Idle',
    fidgets: [],
    moods: {
      idle: [{ loop: 'Idle' }],
      answered: [{ loop: 'Answered' }],
      buzz: [{ once: 'Buzz', face: { smile: 0.3, browsDown: 0.4 } }],
      correct: [{ once: 'Correct', face: HAPPY }],
      wrong: [{ once: 'Wrong', face: SAD }],
      // festeja e acalma; dançar é só para quem vai em primeiro na classificação
      win: [{ once: 'Correct', again: 4.5, face: HAPPY }],
      clap: [{ loop: 'Idle', hands: 'clap', face: { smile: 0.6 } }],
      dance: [{ loop: 'Win' }, { loop: 'Win' }, { loop: 'Dance' }],
      lose: [{ loop: 'Lose' }],
    },
  },
  free: {
    rest: 'Stand',
    fidgets: ['LookAround', 'Scratch', 'Fidget'],
    moods: {
      idle: [{ loop: 'Stand' }],
      answered: [{ loop: 'Answered' }],
      buzz: [{ loop: 'Ready' }],
      // estes dois acabam com as mãos num tampo que aqui não existe: saem antes
      correct: [{ once: 'Correct', exit: 1.95, face: HAPPY }, { once: 'Cheer', face: HAPPY }],
      wrong: [{ once: 'Wrong', exit: 2.15, face: SAD }, { once: 'Slump', face: SAD }],
      win: [{ once: 'Cheer', again: 4.5, face: HAPPY }, { once: 'Correct', exit: 1.95, again: 4.5, face: HAPPY }],
      clap: [{ loop: 'Stand', hands: 'clap', face: { smile: 0.6 } }],
      dance: [{ loop: 'Win' }, { loop: 'Dance' }],
      lose: [{ loop: 'Sulk' }],
      nervous: [{ loop: 'Nervous' }],
      cower: [{ loop: 'Cower' }],
      dizzy: [{ loop: 'Dizzy' }],
      talk: [{ loop: 'Talk' }],
    },
  },
};

// Canal entre quem move a personagem (Mover, palcos) e quem a anima. É um ref
// escrito a cada frame, sem passar pelo React:
//   speed    velocidade no chão (unidades do mundo por segundo) → andar/correr;
//            negativa = às arrecuas
//   turning  rad/s a rodar no sítio → passinhos
//   action   { name, time, hold? }: clip e segundos desde que começou. O tempo vem de
//            quem manda, por isso uma TV que religa a meio apanha a pose certa.
//   tall     (lê-se) altura até ao topo do cabelo ou chapéu, em unidades do modelo
//   carry    bola nas mãos: { at: [x, y, z], gap, weight, radius } ou null. x e y no espaço do
//            modelo (direito), z a contar da barriga; gap = mãos abertas a essa distância;
//            radius em unidades do mundo. A posição que daí sai lê-se em `grip` (mundo), e
//            onGrip(grip) é chamado logo que a pose do frame está feita
//   look     ponto do mundo para onde vira a cabeça ([x, y, z]) ou null
export const MotionContext = createContext(null);
export const makeMotion = () => ({ speed: 0, turning: 0, action: null, look: null, tall: 2.4, carry: null, grip: new Vector3(), onGrip: null });
