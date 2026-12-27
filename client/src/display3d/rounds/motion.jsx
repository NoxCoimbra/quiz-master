/* eslint-disable react-refresh/only-export-components */
import { useCallback, useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import { Billboard } from '@react-three/drei';
import { MathUtils } from 'three';
import { serverNow } from '../../state/store';
import { THEME } from '../theme';
import { fitText, useCanvasTexture } from '../useCanvasTexture';
import { phaseElapsedMs } from './shared';

// Movimento partilhado por Ordena Lá Isso, Roleta da Sorte e Lança o Dardo.

// Tempo dentro da fase. O reveal não tem prazo, por isso o servidor manda a hora
// real a que começou: uma TV que religa a meio retoma a animação no ponto certo.
export function stageElapsedMs(round) {
  const revealAt = round?.phaseData?.revealAt;
  return revealAt ? Math.max(0, serverNow() - revealAt) : phaseElapsedMs(round);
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

// Leva os filhos até `target` [x, y, z]: aos pulinhos no chão, em arco se muda
// de altura (ou se `leap`). O 1.º frame já nasce no sítio. `label` acompanha,
// mas não roda com o corpo.
export function Walker({ target, turn = 0, leap = 0, nervous = false, label = null, reducedMotion, children }) {
  const group = useRef(null);
  const body = useRef(null);
  const now = useRef(null);
  useFrame(({ clock }, rawDelta) => {
    if (!group.current) return;
    const [x, y, z] = target;
    const pos = (now.current ??= { x, y, z, turn, from: [x, y, z], key: `${target}` });
    if (pos.key !== `${target}`) Object.assign(pos, { key: `${target}`, from: [pos.x, pos.y, pos.z] });
    const k = reducedMotion ? 1 : 1 - Math.exp(-4.5 * Math.min(rawDelta, 0.1));
    pos.x = MathUtils.lerp(pos.x, x, k);
    pos.y = MathUtils.lerp(pos.y, y, k);
    pos.z = MathUtils.lerp(pos.z, z, k);
    const left = Math.hypot(x - pos.x, z - pos.z);
    const total = Math.hypot(x - pos.from[0], z - pos.from[2], y - pos.from[1]);
    const moving = left > 0.12 && !reducedMotion;
    const height = leap || Math.abs(y - pos.from[1]) * 0.5;
    const arc = moving && total > 0 ? Math.sin(Math.min(1, left / total) * Math.PI) * height : 0;
    const step = moving && !height ? Math.abs(Math.sin(clock.elapsedTime * 11)) * 0.12 : 0;
    pos.turn = MathUtils.lerp(pos.turn, moving && !leap ? Math.atan2(x - pos.x, z - pos.z) * 0.5 : turn, k);
    const shake = nervous && !reducedMotion ? Math.sin(clock.elapsedTime * 34) * 0.045 : 0;
    group.current.position.set(pos.x + shake, pos.y + arc + step, pos.z);
    body.current.rotation.y = pos.turn;
  });
  return (
    <group ref={group}>
      <group ref={body}>{children}</group>
      {label}
    </group>
  );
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
