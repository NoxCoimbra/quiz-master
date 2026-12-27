import { useEffect, useState } from 'react';
import { serverNow } from '../../../state/store';

// O Salto — tudo o que TV 3D, TV clássica e telemóvel partilham: formato dos
// números e a linha de tempo do reveal. A animação é função pura de `u`
// (fração de revealMs já passada, pelo relógio do servidor) e do phaseData.

// (Sem imports de three/r3f: este ficheiro também vai no bundle dos telemóveis.)
const clamp01 = (value) => Math.min(1, Math.max(0, value));

// Separador de milhares só a partir de 10 000 e nunca em anos (sem unidade).
export function formatSalto(value, unit) {
  if (value === null || value === undefined) return '—';
  const digits = unit ? Math.round(value * 1000) / 1000 : value;
  const text = unit && Math.abs(digits) >= 10000 ? String(digits).replace(/\B(?=(\d{3})+(?!\d))/g, '\u202f') : String(digits);
  return unit ? `${text}\u00a0${unit}` : text;
}

// Momentos do reveal, em fração de revealMs.
export const BEAT = {
  windup: 0.08, // agacham-se
  land: 0.42, // o salto mais comprido aterra
  fogStart: 0.5, // o nevoeiro começa a recuar
  fogEnd: 0.8, // nevoeiro fora
  hang: 0.06, // quem passou fica um instante no ar…
  settle: 0.87, // …e a câmara assenta no vencedor
  result: 0.9, // HUD e telemóveis mostram o resultado
};

// Cenário (unidades ≈ metros). O salto faz-se ao longo de +X; pistas em Z.
export const RUNWAY = 22; // comprimento que corresponde a [min, max]
export const START_X = -0.75; // onde esperam, em cima da falésia
export const FOG_HOME = 0.35; // frente do nevoeiro durante a pergunta
export const FOG_AWAY = RUNWAY + 4; // frente do nevoeiro depois de recuar
// Altura e largura das placas (o palco 3D usa-as para afastar as etiquetas).
export const SCALE_BOARD = { y: 3.75, width: 2.3 };
export const EDGE_FLAG = { y: -0.35, width: 1.9 };
// Nos planos abertos as placas crescem, para se lerem do sofá.
export const boardGrow = (distance) => Math.min(1.9, Math.max(1, distance / 17));

export const fractionOf = (value, min, max) => (max > min ? clamp01((value - min) / (max - min)) : 0);

// Fração do reveal já passada. Sem revealAt (não devia acontecer) mostra o fim.
export function revealProgress(round) {
  const data = round?.phaseData;
  if (!data?.revealAt || !data.revealMs) return 1;
  return clamp01((serverNow() - data.revealAt) / data.revealMs);
}

// Frente do nevoeiro (x) em função de u.
export function fogFront(u) {
  const k = clamp01((u - BEAT.fogStart) / (BEAT.fogEnd - BEAT.fogStart));
  return FOG_HOME + (FOG_AWAY - FOG_HOME) * k;
}

// Instante (u) em que o nevoeiro destapa o ponto x.
export function uncoveredAt(x) {
  const k = clamp01((x + 0.5 - FOG_HOME) / (FOG_AWAY - FOG_HOME));
  return BEAT.fogStart + (BEAT.fogEnd - BEAT.fogStart) * k;
}

// Duração do voo: os saltos curtos aterram mais cedo.
const flightEnd = (fraction) => BEAT.windup + (BEAT.land - BEAT.windup) * (0.5 + 0.5 * fraction);

// Guião de uma equipa no reveal: tudo o que é preciso para a desenhar em qualquer u.
export function jumpScript(entry, data) {
  if (!entry?.answered) return { jumps: false, landX: START_X, over: false };
  const fraction = fractionOf(entry.guess, data.min, data.max);
  const landX = fraction * RUNWAY;
  const seenAt = uncoveredAt(landX);
  return {
    jumps: true,
    fraction,
    landX,
    over: entry.over,
    rank: entry.rank,
    landAt: flightEnd(fraction),
    height: 1.1 + 2.4 * fraction,
    seenAt,
    dropAt: entry.over ? seenAt + BEAT.hang : null,
  };
}

// Pose de uma equipa em u. `seconds` = duração total do reveal (para a queda).
export function poseAt(script, u, seconds, reducedMotion) {
  const pose = { x: START_X, y: 0, lean: 0, squash: 1, spin: 0, phase: 'cliff', visible: true };
  if (!script.jumps) return pose;

  if (u < BEAT.windup) {
    const k = u / BEAT.windup;
    pose.squash = 1 - 0.16 * Math.sin(k * Math.PI * 0.5);
    pose.phase = 'windup';
    return pose;
  }
  if (u < script.landAt) {
    const p = (u - BEAT.windup) / (script.landAt - BEAT.windup);
    pose.x = START_X + (script.landX - START_X) * p;
    pose.y = 4 * script.height * p * (1 - p);
    pose.lean = (0.5 - p) * 0.7;
    pose.squash = 1.06;
    pose.phase = 'air';
    return pose;
  }

  pose.x = script.landX;
  // amortece a aterragem durante um instante
  const since = (u - script.landAt) / 0.025;
  if (since < 1) pose.squash = 1 - 0.14 * Math.sin(since * Math.PI);
  if (u < script.seenAt) {
    pose.phase = 'fog';
    return pose;
  }
  if (!script.over) {
    pose.phase = u >= BEAT.settle && script.rank === 1 ? 'winner' : 'safe';
    return pose;
  }
  if (u < script.dropAt) {
    // suspenso no ar, a perceber o que aconteceu
    pose.phase = 'hang';
    if (!reducedMotion) pose.x += Math.sin(u * seconds * 38) * 0.035;
    return pose;
  }
  const fall = (u - script.dropAt) * seconds;
  pose.y = -0.5 * 9 * fall * fall;
  pose.spin = reducedMotion ? 0 : fall * 4.2;
  pose.phase = 'fallen';
  pose.visible = pose.y > -16;
  return pose;
}

// Passo atual do reveal para as camadas DOM: índice do último limiar já passado
// (0 = antes do primeiro). Só re-renderiza quando o passo muda.
export function useRevealStep(round, thresholds) {
  const key = thresholds.join(',');
  const [step, setStep] = useState(() => thresholds.filter((at) => revealProgress(round) >= at).length);
  const revealAt = round?.phaseData?.revealAt;
  const revealMs = round?.phaseData?.revealMs;

  useEffect(() => {
    const marks = key.split(',').map(Number);
    let raf;
    const tick = () => {
      const u = revealAt && revealMs ? clamp01((serverNow() - revealAt) / revealMs) : 1;
      const now = marks.filter((at) => u >= at).length;
      setStep(now);
      if (now < marks.length) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [key, revealAt, revealMs]);

  return step;
}

// Classificação do reveal, pronta a mostrar: aterrados por lugar, depois os
// que caíram, depois quem não saltou.
export function rankingOf(perTeam = []) {
  const weight = (p) => (p.rank ? p.rank : p.over ? 100 : 200);
  return [...perTeam].sort((a, b) => weight(a) - weight(b) || (b.guess ?? 0) - (a.guess ?? 0));
}

// Valores da escala (min, ¼, ½, ¾, max), encostados à grelha do passo.
export function scaleTicks(min = 0, max = 100, step = 1) {
  return [0, 0.25, 0.5, 0.75, 1].map((k) => ({
    k,
    value: Number((min + Math.round(((max - min) * k) / step) * step).toFixed(6)),
  }));
}
