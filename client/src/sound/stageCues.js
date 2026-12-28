// Que efeitos tocam, e quando, em cada animação da TV: [[ms desde o início da
// fase, cue], …]. Função pura do anúncio da fase; quem agenda (e pára na pausa)
// é o useSoundCues. Os tempos são cópias dos palcos em display3d/rounds — o
// teste server/test/stageCues.test.js falha se deixarem de bater certo.
export const T = {
  chaoCai: { run: 120, rumble: 1950, drop: 2500, told: 2750, cheer: 3000, launch: 200, air: 950 },
  cadeia: { letGo: 260, land: 750, snap: 1500, fall: 1700, timeoutFall: 350, close: 700 },
  ordering: { landings: [2250, 3400, 4550, 5700], result: 6200 },
  dart: { release: 500, hit: 1100, leave: 2900 },
  theFloor: { sink: 500, flip: 1300, flipEvery: 320 },
  batoteiro: { arrowEvery: 380, arrow: 520, hunt: 2200 },
  interprete: { verdict: 900 },
  wheel: { spin: 4500, base: 500, effect: 1700 },
  salto: { windup: 0.08, land: 0.42, fogStart: 0.5, fogEnd: 0.8, hang: 0.06, result: 0.9 },
  bomb: { header: 250, received: 1050, landed: 950 },
};

// Pontos que se ouvem no momento da animação e não quando o servidor os soma.
const STAGED_SCORES = /^(chaoCai|salto|ordering|wheel|interprete|cadeia|dart:eliminado|theFloor:aposta|batoteiro:(apanhado|escapou))/;
export const isStagedScore = (reason) => STAGED_SCORES.test(reason);

// Quando cai a máscara do batoteiro, a partir do fim da votação.
export const unmaskAt = (votes) => 300 + (votes ? votes * T.batoteiro.arrowEvery + T.batoteiro.arrow + 500 : 300) + T.batoteiro.hunt;

const verdict = (perTeam = []) => (perTeam.some((p) => p.correct) ? 'correct' : 'wrong');

function chaoCai({ perTeam = [] }) {
  const t = T.chaoCai;
  const fallen = perTeam.filter((p) => p.fell).length;
  const cues = [[t.run, 'steps'], [t.rumble, 'rumble'], ...[0, 90, 200, 290].map((ms) => [t.drop + ms, 'plank']), [t.told, 'reveal']];
  if (fallen) cues.push([t.told, 'fall']);
  for (let i = 0; i < Math.min(3, fallen); i++) cues.push([3300 + i * 150, 'splash']);
  if (perTeam.some((p) => p.inWave && p.correct)) cues.push([t.cheer + 100, 'correct']);
  return cues;
}

function cadeia({ lastMove, reason }) {
  const t = T.cadeia;
  if (reason === 'declarada_certa' || reason === 'declarada_cedo') {
    return [[t.close, 'clank'], [t.close + 250, reason === 'declarada_certa' ? 'correct' : 'wrong']];
  }
  if (!lastMove || reason === 'skip') return [];
  if (lastMove.kind === 'tempo') return [[t.timeoutFall, 'wrong'], [t.timeoutFall, 'fall']];
  const played = [[t.letGo, 'whoosh'], [t.land, 'clank']];
  if (lastMove.kind === 'certa') return [...played, [t.land + 100, 'correct']];
  return [...played, [t.snap, 'snap'], [t.snap, 'wrong'], [t.fall, 'fall']];
}

function salto({ perTeam = [], revealMs = 0, min, max }) {
  const t = T.salto;
  const jumpers = perTeam.filter((p) => p.answered);
  if (!jumpers.length) return [[0, 'wrong']];
  const cues = [[t.windup * revealMs, 'jump']];
  for (const p of jumpers) {
    const far = max > min ? Math.min(1, Math.max(0, (p.guess - min) / (max - min))) : 0;
    cues.push([(t.windup + (t.land - t.windup) * (0.5 + 0.5 * far)) * revealMs, 'thud']);
    if (p.over) {
      // o nevoeiro vai de 0,35 a 26 m e destapa meio metro à frente (salto/model.js)
      const seen = t.fogStart + (t.fogEnd - t.fogStart) * Math.min(1, (far * 22 + 0.15) / 25.65);
      cues.push([(seen + t.hang) * revealMs, 'fall']);
    }
  }
  cues.push([t.result * revealMs, verdict(perTeam)]);
  return cues;
}

function dart({ dartResult }) {
  const t = T.dart;
  if (!dartResult) return [[0, 'reveal']];
  if (dartResult.wasted) return [[0, 'wrong']];
  const cues = [[t.release, 'whoosh'], [t.hit, 'pop']];
  if (dartResult.eliminated) cues.push([t.hit + 100, 'eliminated'], [t.leave, 'fall']);
  return cues;
}

function theFloor({ result, final }) {
  if (final || !result) return [[0, 'reveal']];
  const t = T.theFloor;
  const flips = Array.from({ length: Math.min(8, result.tilesWon || 0) }, (_, i) => [t.flip + i * t.flipEvery, 'plank']);
  const cues = [[t.sink, 'fall'], ...flips];
  if (result.betWinners?.length) cues.push([t.flip + 100, 'correct']);
  return cues;
}

function vote({ done }) {
  if (!done || done.aborted) return [];
  const votes = done.votes?.length || 0;
  const arrows = Array.from({ length: votes }, (_, i) => [300 + i * T.batoteiro.arrowEvery, 'whoosh']);
  const at = unmaskAt(votes);
  return [...arrows, [at, 'reveal'], [at + 250, done.caughtBy?.length ? 'correct' : 'steal']];
}

// a roda abranda: os pinos passam cada vez mais devagar
function wheelTicks() {
  const pins = 26;
  return Array.from({ length: pins }, (_, i) => [Math.round(T.wheel.spin * (1 - Math.cbrt(1 - i / pins))), 'wheel']);
}

const REVEALS = {
  chaoCai,
  cadeia,
  salto,
  dart,
  theFloor,
  ordering: ({ perTeam }) => [...T.ordering.landings.map((ms) => [ms, 'thud']), [T.ordering.result, 'reveal'], [T.ordering.result + 150, verdict(perTeam)]],
  interprete: ({ perTeam }) => [[350, 'reveal'], [T.interprete.verdict, verdict(perTeam)]],
  wheel: ({ perTeam, effectLog = [] }) => {
    const cues = [[0, 'reveal'], [T.wheel.base, verdict(perTeam)]];
    if (effectLog.some((e) => e.effect === 'swapRandom')) cues.push([T.wheel.effect, 'steal']);
    return cues;
  },
  bomb: () => [[T.bomb.landed, 'thud']], // a explosão tem evento próprio
};

export function stageCues({ phase, roundType, phaseData = {} }) {
  switch (phase) {
    case 'reveal':
      return REVEALS[roundType] ? REVEALS[roundType](phaseData) : [[0, 'reveal']];
    case 'question':
      if (roundType === 'cadeia') return cadeia(phaseData);
      if (roundType === 'chaoCai' && phaseData.wave > 1 && phaseData.questionInWave === 1) {
        return [[T.chaoCai.launch, 'jump'], [T.chaoCai.launch + T.chaoCai.air, 'thud']];
      }
      return [];
    case 'vote':
      return vote(phaseData);
    case 'passPick':
      return [[T.bomb.header, 'bombPass'], [T.bomb.received, 'thud']];
    case 'wheel':
      if (phaseData.landed) return [[0, 'reveal']];
      return phaseData.spun ? [[0, 'lever'], ...wheelTicks()] : [];
    case 'challenge': // passos dos desafios da roleta: a apitadela da corrida, o palco do desafio físico
      return [[0, { taps: 'roundStart', dare: 'reveal', bet: 'whoosh', judge: 'reveal' }[phaseData.step] || 'lockin']];
    default:
      return [];
  }
}
