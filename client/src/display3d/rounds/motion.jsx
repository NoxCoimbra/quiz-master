/* eslint-disable react-refresh/only-export-components */
import { useCallback, useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import { Billboard } from '@react-three/drei';
import { MathUtils } from 'three';
import { stageNow } from '../../state/stageClock';
import { THEME } from '../theme';
import { fitText, useCanvasTexture } from '../useCanvasTexture';
import { MotionContext, makeMotion } from '../players/cast';
import { phaseElapsedMs } from './shared';
import { planTravel, turnTo } from './travel';

// Movimento partilhado pelos palcos: deslocar personagens (Mover), tempos do reveal e
// medidas das filas de equipas.

// Tempo dentro da fase. O reveal não tem prazo, por isso o servidor manda a hora
// real a que começou: uma TV que religa a meio retoma a animação no ponto certo.
export function stageElapsedMs(round) {
  const revealAt = round?.phaseData?.revealAt;
  return revealAt ? Math.max(0, stageNow() - revealAt) : phaseElapsedMs(round);
}

// Quantos dos instantes `beats` (ms, crescentes) desta fase já passaram.
export function useBeats(round, beats) {
  const passed = () => beats.filter((beat) => stageElapsedMs(round) >= beat).length;
  const [state, setState] = useState(() => ({ phaseId: round.phaseId, count: passed() }));
  useFrame(() => {
    const count = passed();
    if (state.phaseId !== round.phaseId || state.count !== count) setState({ phaseId: round.phaseId, count });
  });
  return state.phaseId === round.phaseId ? state.count : 0;
}

// Liga quem está dentro (Figure/PlayerCharacter) a um ref de makeMotion() escrito
// pelo palco a cada frame. Para guiões próprios (salto, chão que cai).
export function Puppet({ motion, children }) {
  return <MotionContext.Provider value={motion}>{children}</MotionContext.Provider>;
}

// A forma normal de deslocar uma personagem. Diz-se só onde deve estar; ela corre,
// anda, salta ou cai até lá, virada para onde vai, e no fim volta-se para `turn`.
//   target     [x, y, z] · 1.º frame: já nasce no sítio (a menos que haja `clock` + `from`)
//   via        pontos de passagem [[x, y, z], …]
//   turn       para onde olha parada (rad; 0 = câmara)
//   pace, within, leap, fall, air, strafe   ver planTravel (travel.js)
//   delay      segundos de espera antes de arrancar
//   clock      () => segundos desde que a deslocação começou, pelo relógio do servidor:
//              com ele uma TV que religa a meio apanha-a no ponto certo; sem ele conta
//              desde que o alvo mudou
//   from       de onde parte (com `clock`)
//   action     () => { name, time, hold? } | null: ação física enquanto está parada
//   look       [x, y, z] do mundo para onde vira a cabeça
//   label      acompanha, mas não roda com o corpo
//   onPose     (pose) => void a cada frame (etiquetas, sombras)
export function Mover({
  target, via = null, turn = 0, pace, within, leap, fall = false, air, strafe, delay = 0, clock = null, from = null,
  action = null, look = null, label = null, onPose = null, reducedMotion, children,
}) {
  const group = useRef(null);
  const body = useRef(null);
  const trip = useRef(null);
  const motion = useRef(makeMotion());

  useFrame(({ clock: ticker }, rawDelta) => {
    if (!group.current) return;
    const delta = Math.max(1e-4, Math.min(rawDelta, 0.1));
    const time = ticker.elapsedTime;
    const key = `${target}`;
    const options = { pace, within, leap, fall, air, strafe };
    if (!trip.current) {
      const start = clock && from ? from : target;
      trip.current = { key, since: time, plan: planTravel([start, ...(clock && from ? via || [] : []), target], options), turn0: turn, turn, pose: null };
    } else if (trip.current.key !== key) {
      const { x, y, z } = trip.current.pose;
      Object.assign(trip.current, { key, since: time, plan: planTravel([[x, y, z], ...(via || []), target], options), turn0: trip.current.turn });
    }
    const now = trip.current;
    const elapsed = (clock ? clock() : time - now.since) - delay;
    const pose = now.plan.at(reducedMotion ? Infinity : elapsed, now.turn0, turn);
    // parada, só se vira: roda depressa mas sem estalar
    const before = now.turn;
    now.turn = reducedMotion ? pose.turn : turnTo(before, pose.turn, 1 - Math.exp(-(pose.moving ? 22 : 9) * delta));
    now.pose = pose;

    const channel = motion.current;
    channel.speed = pose.speed;
    channel.turning = pose.moving ? 0 : Math.abs(turnTo(0, now.turn - before, 1)) / delta;
    channel.action = pose.action || (pose.moving ? null : action?.() || null);
    channel.look = look;
    group.current.position.set(pose.x, pose.y, pose.z);
    body.current.rotation.set(pose.lean, now.turn, 0, 'YXZ');
    onPose?.(pose);
  });
  return (
    <group ref={group} position={clock && from ? from : target}>
      <group ref={body}>
        <Puppet motion={motion}>{children}</Puppet>
      </group>
      {label}
    </group>
  );
}

// Adereços que só deslizam até ao sítio (nada de pernas).
export function Slide({ target, from = target, reducedMotion, children }) {
  const group = useRef(null);
  const now = useRef(null);
  useFrame((_, rawDelta) => {
    if (!group.current) return;
    now.current ??= [...from];
    const k = reducedMotion ? 1 : 1 - Math.exp(-4.5 * Math.min(rawDelta, 0.1));
    now.current = now.current.map((value, i) => MathUtils.lerp(value, target[i], k));
    group.current.position.set(...now.current);
  });
  return <group ref={group} position={from}>{children}</group>;
}

// Pontos ganhos/perdidos, a pairar por cima da equipa.
export function DeltaTag({ text, tone = 'good', y = 2.6, reducedMotion }) {
  const group = useRef(null);
  const start = useRef(null);
  const color = { good: '#2f8a4c', bad: '#c9401c', gold: THEME.hud['--color-accent'] }[tone];
  const draw = useCallback(
    (ctx, w, h) => {
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.roundRect(6, 6, w - 12, h - 12, 40);
      ctx.fill();
      ctx.lineWidth = 8;
      ctx.strokeStyle = '#ffffff';
      ctx.stroke();
      ctx.fillStyle = tone === 'gold' ? THEME.background : '#ffffff';
      fitText(ctx, text, { x: w / 2, y: h * 0.55, maxWidth: w - 40, size: 92 });
    },
    [text, tone, color]
  );
  const texture = useCanvasTexture(256, 128, draw);
  useFrame(({ clock }) => {
    if (!group.current) return;
    start.current ??= clock.elapsedTime;
    const u = reducedMotion ? 1 : Math.min(1, (clock.elapsedTime - start.current) / 0.45);
    const back = 1 + 2.7 * (u - 1) ** 3 + 1.7 * (u - 1) ** 2;
    group.current.scale.setScalar(Math.max(0.001, back));
  });
  return (
    <group ref={group} position={[0, y, 0.1]}>
      <Billboard>
        <mesh renderOrder={2}>
          <planeGeometry args={[0.96, 0.48]} />
          <meshBasicMaterial map={texture} transparent toneMapped={false} depthWrite={false} />
        </mesh>
      </Billboard>
    </group>
  );
}

// Caixa de câmara para uma fila de `halfWidth` metros, na zona livre do HUD de
// perguntas (iguais às dos planos 'question'/'questionMedia' do CameraRig).
export const QUESTION_REGION = { x0: 0.02, x1: 0.98, y0: 0.27, y1: 0.69 };
export const MEDIA_REGION = { x0: 0.02, x1: 0.98, y0: 0.7, y1: 0.99 };
export const hasVisualMedia = (question) => !!question?.media && question.media.type !== 'audio';

// Filas de equipas: 1,6 de intervalo é o mínimo para as etiquetas não se tocarem.
export const SPACING = 1.6;
export const slotX = (index, count) => (index - (count - 1) / 2) * SPACING;
export const rowWidth = (count) => Math.max(1, count) * SPACING + 0.3;
