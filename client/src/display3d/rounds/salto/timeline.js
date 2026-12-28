// O Salto — contas puras (sem React nem three) que a TV 3D, a TV clássica, o som
// e os telemóveis partilham. A ponte é uma reta numérica: min à esquerda, max à
// direita. Cada equipa aterra no seu número; depois a ponte desfaz-se a partir do
// max e pára no número certo — quem estava para lá dele cai.
// Tudo é função de `u` (fração de revealMs já passada) e do phaseData.

const clamp = (value, lo, hi) => Math.min(hi, Math.max(lo, value));
const clamp01 = (value) => clamp(value, 0, 1);

// Separador de milhares só a partir de 10 000 e nunca em anos (sem unidade).
export function formatSalto(value, unit) {
  if (value === null || value === undefined) return '—';
  const digits = unit ? Math.round(value * 1000) / 1000 : value;
  const text = unit && Math.abs(digits) >= 10000 ? String(digits).replace(/\B(?=(\d{3})+(?!\d))/g, '\u202f') : String(digits);
  return unit ? `${text}\u00a0${unit}` : text;
}

// Diferença entre dois valores, pronta a ler ("1", nunca "1 elementos").
export function formatGap(a, b, unit) {
  const gap = Number(Math.abs(a - b).toFixed(6));
  return formatSalto(gap, gap === 1 && unit?.length > 3 ? '' : unit);
}

// Momentos do reveal, em fração de revealMs.
export const BEAT = {
  windup: 0.05, // agacham-se
  breakStart: 0.44, // a ponte começa a desfazer-se pelo lado do max
  breakEnd: 0.76, // …e pára no número certo
  hang: 0.03, // quem passou ainda pedala um instante no ar
  result: 0.86, // pontos, vencedor e telemóveis
};
const FLIGHT = 0.14;
const QUEUE = 0.15; // tempo total entre o 1.º e o último a saltar

// Medidas da ponte (unidades do palco 3D; a TV clássica usa-as em percentagem).
export const BRIDGE = 17;
export const DECK = { height: 1.62, depth: 2.4 }; // a face da frente leva número + nome
export const FACE_Z = DECK.depth / 2 + 0.02;
export const STEP_UP = 2.35; // altura do degrau de trás, na falésia de partida
const FIRST = 2.2; // onde fica quem aponta ao min…
const LAST = BRIDGE - 2.2; // …e ao max
const TOE = 0.9; // do último que se safou até à ponta
const HEEL = 0.85; // da ponta até ao primeiro que passou

// Quanto crescem personagens e números quando há poucas equipas.
export const sizeFor = (count) => (count <= 4 ? 1.12 : count <= 6 ? 1.05 : 1);

const linear = (value, { min, max }) => FIRST + (max > min ? clamp01((value - min) / (max - min)) : 0) * (LAST - FIRST);

// Posições proporcionais aos valores, mas nunca a menos de `gap` umas das outras
// (regressão isotónica): palpites iguais ou colados ficam lado a lado e legíveis.
function spread(wanted, gap) {
  const pools = [];
  wanted.forEach((x, i) => {
    let pool = { sum: x - i * gap, count: 1 };
    while (pools.length && pools.at(-1).sum / pools.at(-1).count > pool.sum / pool.count) {
      const before = pools.pop();
      pool = { sum: pool.sum + before.sum, count: pool.count + before.count };
    }
    pools.push(pool);
  });
  const room = LAST - (wanted.length - 1) * gap;
  return pools.flatMap(({ sum, count }) => Array(count).fill(clamp(sum / count, FIRST, room))).map((x, i) => x + i * gap);
}

// Guião completo do reveal: onde aterra cada equipa, quando salta e quando cai.
export function planReveal(data) {
  const jumpers = (data?.perTeam || []).filter((p) => p.answered).sort((a, b) => a.guess - b.guess);
  const gap = Math.min(1.9 * sizeFor(jumpers.length), (LAST - FIRST) / Math.max(1, jumpers.length - 1));
  // calculado sem olhar para a resposta: a disposição não a denuncia
  const spots = spread(jumpers.map((p) => linear(p.guess, data)), gap);

  const safe = jumpers.filter((p) => !p.over).length;
  const lo = safe ? spots[safe - 1] + TOE : 0.5;
  const hi = safe < jumpers.length ? spots[safe] - HEEL : BRIDGE;
  const edgeX = data ? clamp(linear(data.answer, data), lo, Math.max(lo, hi)) : BRIDGE;

  const jumps = {};
  jumpers.forEach((entry, i) => {
    const takeOff = BEAT.windup + (jumpers.length > 1 ? (QUEUE * i) / (jumpers.length - 1) : 0);
    const landAt = takeOff + FLIGHT;
    jumps[entry.teamId] = { ...entry, x: spots[i], takeOff, landAt, dropAt: entry.over ? passedAt(spots[i], edgeX) + BEAT.hang : null };
  });
  return {
    jumps,
    edgeX,
    // pontos [x, valor] da reta, para o contador que vem agarrado à ponta
    marks: data ? [[0, data.min], ...jumpers.map((p, i) => [spots[i], p.guess]), [edgeX, data.answer], [BRIDGE, data.max]].sort((a, b) => a[0] - b[0]) : [],
    step: data?.step || 1,
    answer: data?.answer,
  };
}

// Até onde ainda há ponte em `u` (trava ao chegar ao número certo).
export function frontAt(u, edgeX) {
  const left = 1 - clamp01((u - BEAT.breakStart) / (BEAT.breakEnd - BEAT.breakStart));
  return edgeX + (BRIDGE - edgeX) * left * left;
}

// Instante em que a ponte desaparece debaixo de x.
export function passedAt(x, edgeX) {
  if (x <= edgeX) return Infinity;
  return BEAT.breakStart + (BEAT.breakEnd - BEAT.breakStart) * (1 - Math.sqrt((x - edgeX) / (BRIDGE - edgeX)));
}

// Número que o contador mostra em `u`: desce de max até à resposta.
export function counterAt(u, { marks, edgeX, step, answer }) {
  if (u >= BEAT.breakEnd) return answer;
  const x = frontAt(u, edgeX);
  const i = clamp(marks.findIndex((mark) => mark[0] >= x), 1, marks.length - 1);
  const [[x0, v0], [x1, v1]] = [marks[i - 1], marks[i]];
  const value = v0 + (v1 - v0) * (x1 > x0 ? (x - x0) / (x1 - x0) : 1);
  return Number((marks[0][1] + Math.round((value - marks[0][1]) / step) * step).toFixed(6));
}

// Em que ponto da história está uma equipa em `u`.
export function phaseOf(jump, u) {
  if (!jump || u < 0) return 'waiting';
  if (u < jump.takeOff) return 'windup';
  if (u < jump.landAt) return 'air';
  if (jump.over && u >= jump.dropAt) return 'fallen';
  if (jump.over && u >= jump.dropAt - BEAT.hang) return 'hang';
  if (u >= BEAT.result) return jump.rank === 1 ? 'winner' : 'safe';
  return 'landed';
}
