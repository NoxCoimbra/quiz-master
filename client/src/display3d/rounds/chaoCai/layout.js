import { stageNow } from '../../../state/stageClock';
import { useStore } from '../../../state/store';
import { Phase } from '../../../net/protocol';
import { phaseElapsedMs, smooth } from '../shared';

// O Chão Cai — geometria e guião. O palco está num andar: em cima o chão de tábuas
// (VERDADEIRO à esquerda, FALSO à direita, linha de espera à frente); por baixo, aberto
// para a câmara, o fundo cheio de espuma onde aterra quem cai.
// Tudo o que mexe é função dos segundos desde o início da fase (relógio do servidor).

export const DECK = 1.75; // altura do andar
export const HALF = 5.75; // meia-largura do palco
export const BACK = -2.35;
export const FRONT = 3.3;
export const SIGN = { y: DECK + 2.4, z: BACK - 0.1, width: 4.3 }; // placas VERDADEIRO / FALSO
export const SIDE = { width: 4.6, depth: 3.0, x: 3.35, z: -0.6, cols: 4, rows: 4 };
export const START = { width: 10.8, depth: 1.3, x: 0, z: 2.45, cols: 8, rows: 2 };
export const FOAM = 0.3; // altura da espuma
export const FIGURE = 0.8;
export const SUNK = -0.54; // pés de quem está no fundo: metido na espuma até à cintura
const PIT_Z = 2.3;

// Reveal, em segundos
export const RUN = { first: 0.12, spread: 0.45, arrive: 1.5 };
export const HUSH = 1.5; // já toda a gente no sítio: silêncio
export const RUMBLE = 1.95; // o lado errado começa a tremer…
export const DROP = 2.5; // …e cai a 1.ª tábua
export const CASCADE = 0.55; // até à última (a de quem lá está)
export const TOLD = DROP + 0.25; // só agora se diz a resposta
export const CHEER = 3.0;
const GRAVITY = 15;
export const DIVE = 0.55; // s debaixo da espuma, da queda ao lugar no fundo
// Onda nova: o fundo dispara-os de volta pela linha de espera
export const LAUNCH = { wait: 0.2, air: 0.95, open: 0.7 };

export const startSlot = (index, count) => [(index - (count - 1) / 2) * Math.min(1.35, START.width / Math.max(1, count)), DECK, START.z + (index % 2 ? -0.16 : 0.16) * (count > 6 ? 1 : 0)];

// Até quatro ficam numa fila; mais do que isso em ziguezague, para a ordem da linha de
// espera se manter e ninguém cruzar o caminho de ninguém.
export function sideSlot(side, index, count) {
  const zigzag = count > 4;
  const columns = zigzag ? Math.ceil(count / 2) : count;
  const col = zigzag ? Math.floor(index / 2) : index;
  const back = zigzag && index % 2 === 1;
  const x = (col - (columns - 1) / 2) * 1.08 + (zigzag ? (back ? 0.27 : -0.27) : 0);
  return [side * SIDE.x + x, DECK, SIDE.z + (zigzag ? (back ? -0.8 : 0.62) : 0.1)];
}
export const isBackRow = (z) => z < SIDE.z - 0.5;

export const pitSlot = (index, count) => [(index - (count - 1) / 2) * Math.min(1.35, 10.2 / Math.max(1, count)), SUNK, PIT_Z - (index % 2 ? 0.45 : 0)];

const hash = (n) => {
  const x = Math.sin(n * 91.7) * 43758.5453;
  return x - Math.floor(x);
};

// Ordem de queda das tábuas de um alçapão: primeiro as vazias, em desordem; por fim as
// que têm alguém em cima, uma vítima de cada vez. Devolve segundos por tábua.
export function plankTimes(floor, victims) {
  const total = floor.cols * floor.rows;
  const [w, d] = [floor.width / floor.cols, floor.depth / floor.rows];
  return Array.from({ length: total }, (_, i) => {
    const x = floor.x + ((i % floor.cols) - (floor.cols - 1) / 2) * w;
    const z = floor.z + (Math.floor(i / floor.cols) - (floor.rows - 1) / 2) * d;
    const owner = victims.find((victim) => Math.abs(victim.x - x) < w / 2 + 0.24 && Math.abs(victim.z - z) < d / 2 + 0.22);
    return { x, z, w, d, at: owner ? owner.at - 0.03 : DROP + hash(i + floor.x) * CASCADE * 0.6 };
  });
}

// Quando cai a n-ésima vítima.
export const fallAt = (order, count) => DROP + CASCADE * (count > 1 ? 0.45 + (0.55 * order) / (count - 1) : 0.75);

// Queda → mergulho → vir à tona no lugar do fundo. `t` = s desde que o chão falhou.
export function fallPose(from, home, t) {
  const depth = DECK - FOAM + 0.5; // desaparece por completo na espuma
  const fall = Math.sqrt((2 * depth) / GRAVITY);
  if (t < fall) {
    const y = DECK - (GRAVITY * t * t) / 2;
    return { x: from[0], y, z: from[2], stage: 'fall', splash: null };
  }
  const under = fall + DIVE;
  if (t < under) {
    const u = smooth((t - fall) / DIVE);
    const y = DECK - depth - 2.6 * Math.sin(Math.min(1, u * 1.6) * Math.PI * 0.5);
    return { x: from[0] + (home[0] - from[0]) * u, y, z: from[2] + (home[2] - from[2]) * u, stage: 'under' };
  }
  // vem à tona como uma rolha
  const s = t - under;
  const y = s > 2 ? SUNK : SUNK + (-2.4 - SUNK) * Math.exp(-s * 9) * Math.cos(s * 9);
  return { x: home[0], y, z: home[2], stage: 'floating' };
}
export const SPLASH_AFTER = Math.sqrt((2 * (DECK - FOAM)) / GRAVITY) - 0.03;

// ── Câmara ──
// A caixa do CameraRig tem as medidas em getters: ele lê-as a cada frame, e assim o
// plano muda dentro da mesma fase (aproxima no silêncio, desce com quem cai).
const WIDE = { y: 1.95, height: 6.3, width: 12.6, elevation: 0.33 };
const TIGHT = { y: 2.35, height: 5.7, width: 11.9, elevation: 0.36 };
const LOW = { y: 1.45, height: 6.0, width: 12.2, elevation: 0.22 };

function framing(now) {
  const { round } = useStore.getState();
  if (round?.phase !== Phase.REVEAL) return WIDE;
  const t = phaseElapsedMs(round) / 1000;
  const mix = (a, b, k) => Object.fromEntries(Object.keys(a).map((key) => [key, a[key] + (b[key] - a[key]) * smooth(k)]));
  if (t < RUMBLE) return mix(WIDE, TIGHT, (t - 0.5) / 1.1);
  if (t < DROP) return { ...TIGHT, y: TIGHT.y + Math.sin(now * 0.055) * 0.09 }; // o palco treme
  if (t < CHEER + 0.9) return mix(TIGHT, LOW, (t - DROP) / 0.35);
  return mix(LOW, WIDE, (t - CHEER - 0.9) / 0.8);
}

export const SHOT = {
  // no fim da onda a faixa do vencedor (HUD) fica em baixo: a cena sobe um pouco
  get region() {
    const { round } = useStore.getState();
    const banner = round?.phase === Phase.REVEAL && round.phaseData?.waveOver && phaseElapsedMs(round) > CHEER * 1000;
    return { x0: 0.03, x1: 0.97, y0: 0.23, y1: banner ? 0.92 : 0.99 };
  },
  depth: 2.4,
  get center() {
    return [0, framing(stageNow()).y, 0.7];
  },
  get width() {
    return framing(stageNow()).width;
  },
  get height() {
    return framing(stageNow()).height;
  },
  get elevation() {
    return framing(stageNow()).elevation;
  },
};
