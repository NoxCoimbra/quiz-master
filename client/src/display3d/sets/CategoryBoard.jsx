import { useCallback, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { RoundedBox } from '@react-three/drei';
import { Color, MathUtils, Object3D } from 'three';
import { ANSWER_LABELS } from '../../config';
import { t } from '../../i18n';
import { BOARD } from '../formation';
import { phaseElapsedMs } from '../rounds/shared';
import { THEME } from '../theme';
import { fitText, useCanvasTexture } from '../useCanvasTexture';
import { fitBlock } from './wrapText';

// Tábua de temas: quatro tambores de slot machine numa moldura de lâmpadas.
// Rodam enquanto se sorteia quem escolhe, param um a um e, feita a escolha, o
// tema escolhido salta para a frente e os outros viram as costas.

const C = THEME.board;
const CARD = { width: 4.05, height: 1.36, depth: 0.16 };
const STOP_MS = 1500; // os tambores param com o sorteio
const EACH_MS = 260;

function cardAt(index, count) {
  if (count === 1) return [0, 0];
  const rows = Math.ceil(count / 2);
  const row = Math.floor(index / 2);
  const alone = count % 2 && index === count - 1;
  return [alone ? 0 : (index % 2 ? 1 : -1) * (CARD.width / 2 + 0.11), ((rows - 1) / 2 - row) * (CARD.height + 0.14)];
}

function Bulbs({ width, height, step = 0.44, reducedMotion }) {
  const mesh = useRef(null);
  const spots = useMemo(() => {
    const list = [];
    const across = Math.round(width / step);
    const down = Math.round(height / step);
    for (let i = 0; i <= across; i++) list.push([(i / across - 0.5) * width, height / 2]);
    for (let i = 1; i < down; i++) list.push([width / 2, (0.5 - i / down) * height]);
    for (let i = across; i >= 0; i--) list.push([(i / across - 0.5) * width, -height / 2]);
    for (let i = down - 1; i > 0; i--) list.push([-width / 2, (0.5 - i / down) * height]);
    return list;
  }, [width, height, step]);
  const paint = useMemo(() => ({ on: new Color(C.bulb), off: new Color(C.bulbOff), dummy: new Object3D() }), []);
  const placed = useRef(false);
  useFrame(({ clock }) => {
    if (!mesh.current) return;
    const lap = reducedMotion ? 0 : Math.floor(clock.elapsedTime * 7);
    spots.forEach(([x, y], i) => {
      if (!placed.current) {
        paint.dummy.position.set(x, y, 0);
        paint.dummy.updateMatrix();
        mesh.current.setMatrixAt(i, paint.dummy.matrix);
      }
      mesh.current.setColorAt(i, (i + lap) % 4 < 2 ? paint.on : paint.off);
    });
    if (!placed.current) mesh.current.instanceMatrix.needsUpdate = true;
    placed.current = true;
    mesh.current.instanceColor.needsUpdate = true;
  });
  return (
    <instancedMesh ref={mesh} args={[undefined, undefined, spots.length]} frustumCulled={false}>
      <sphereGeometry args={[0.075, 10, 8]} />
      <meshBasicMaterial toneMapped={false} />
    </instancedMesh>
  );
}

function Card({ index, count, option, chosen, round, reducedMotion }) {
  const group = useRef(null);
  const label = ANSWER_LABELS[index];
  const color = THEME.hud[`--color-answer-${index % 4}`];
  const front = useCallback(
    (ctx, w, h) => {
      ctx.fillStyle = color;
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = C.paper;
      ctx.beginPath();
      ctx.roundRect(150, 16, w - 166, h - 32, 26);
      ctx.fill();
      ctx.fillStyle = THEME.answerText[index % 4];
      fitText(ctx, label, { x: 76, y: h * 0.53, maxWidth: 110, size: 130 });
      ctx.fillStyle = C.ink;
      fitBlock(ctx, option, { x: 150 + (w - 166) / 2, y: h * 0.52, maxWidth: w - 220, size: 104 });
    },
    [option, label, color, index]
  );
  const back = useCallback((ctx, w, h) => {
    for (let i = 0; i < 9; i++) {
      ctx.fillStyle = i % 2 ? C.back : C.backAlt;
      ctx.fillRect((i / 9) * w, 0, w / 9 + 1, h);
    }
    ctx.fillStyle = C.paper;
    ctx.beginPath();
    ctx.arc(w / 2, h / 2, h * 0.36, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = C.back;
    fitText(ctx, '?', { x: w / 2, y: h * 0.54, maxWidth: h, size: h * 0.56 });
  }, []);
  const frontMap = useCanvasTexture(1024, 344, front);
  const backMap = useCanvasTexture(512, 172, back);
  const [x, y] = cardAt(index, count);
  const state = !chosen ? 'open' : chosen === option ? 'winner' : 'loser';

  useFrame(({ clock }, rawDelta) => {
    if (!group.current) return;
    const { position, rotation, scale } = group.current;
    const k = reducedMotion ? 1 : 1 - Math.exp(-6 * Math.min(rawDelta, 0.2));
    if (state === 'open') {
      const left = reducedMotion ? 0 : (STOP_MS + index * EACH_MS - phaseElapsedMs(round)) / 1000;
      // a travar: voltas inteiras que acabam de frente
      const goal = left > 0 ? -left * left * Math.PI * 2 - left * 5 : 0;
      rotation.x = left > 0 ? goal : MathUtils.lerp(rotation.x % (Math.PI * 2), 0, k);
      const sway = left > 0 || reducedMotion ? 0 : Math.sin(clock.elapsedTime * 2.4 + index * 1.5);
      position.set(x, y + sway * 0.03, 0.12);
      scale.setScalar(1 + sway * 0.012);
      return;
    }
    const wins = state === 'winner';
    rotation.x = MathUtils.lerp(rotation.x, wins ? 0 : Math.PI, k);
    position.x = MathUtils.lerp(position.x, wins ? 0 : x, k);
    position.y = MathUtils.lerp(position.y, wins ? 0 : y, k);
    position.z = MathUtils.lerp(position.z, wins ? 1.1 : 0.05, k);
    scale.setScalar(MathUtils.lerp(scale.x, wins ? 1.5 + (reducedMotion ? 0 : Math.sin(clock.elapsedTime * 4) * 0.02) : 0.92, k));
  });

  return (
    <group ref={group} position={[x, y, 0.12]}>
      <RoundedBox args={[CARD.width, CARD.height, CARD.depth]} radius={0.06} smoothness={2}>
        <meshStandardMaterial color={C.trim} roughness={0.5} />
      </RoundedBox>
      <mesh position={[0, 0, CARD.depth / 2 + 0.006]}>
        <planeGeometry args={[CARD.width - 0.12, CARD.height - 0.12]} />
        <meshBasicMaterial map={frontMap} toneMapped={false} fog={false} />
      </mesh>
      <mesh position={[0, 0, -CARD.depth / 2 - 0.006]} rotation={[Math.PI, 0, 0]}>
        <planeGeometry args={[CARD.width - 0.12, CARD.height - 0.12]} />
        <meshBasicMaterial map={backMap} toneMapped={false} fog={false} />
      </mesh>
    </group>
  );
}

// Moldura de madeira com lâmpadas a correr e uma tabuleta em cima.
export function Marquee({ sign, width, height, reducedMotion, children }) {
  const draw = useCallback(
    (ctx, w, h) => {
      ctx.fillStyle = THEME.stripes[0];
      ctx.beginPath();
      ctx.roundRect(6, 6, w - 12, h - 12, h / 2);
      ctx.fill();
      ctx.lineWidth = 12;
      ctx.strokeStyle = C.trim;
      ctx.stroke();
      ctx.fillStyle = C.paper;
      fitText(ctx, sign, { x: w / 2, y: h * 0.54, maxWidth: w - 110, size: 84 });
    },
    [sign]
  );
  const texture = useCanvasTexture(768, 128, draw);
  return (
    <group>
      <RoundedBox args={[width, height, 0.4]} radius={0.16} smoothness={3} position={[0, 0, -0.3]}>
        <meshStandardMaterial color={C.frame} roughness={0.6} />
      </RoundedBox>
      <mesh position={[0, 0, -0.09]}>
        <planeGeometry args={[width - 0.42, height - 0.42]} />
        <meshStandardMaterial color={C.inset} roughness={0.8} />
      </mesh>
      <group position={[0, 0, -0.06]}>
        <Bulbs width={width - 0.2} height={height - 0.2} reducedMotion={reducedMotion} />
      </group>
      {[-0.36, 0.36].map((at) => (
        <mesh key={at} position={[width * at, height / 2 + 2, -0.3]}>
          <cylinderGeometry args={[0.035, 0.035, 4, 6]} />
          <meshStandardMaterial color={THEME.safe.rope} roughness={0.5} />
        </mesh>
      ))}
      {sign && (
        <mesh position={[0, height / 2 + 0.05, 0.08]}>
          <planeGeometry args={[3, 0.5]} />
          <meshBasicMaterial map={texture} transparent toneMapped={false} fog={false} />
        </mesh>
      )}
      {children}
    </group>
  );
}

export function CategoryBoard({ round, reducedMotion }) {
  const { options, chosen } = round.phaseData || {};
  const list = options?.length ? options : [chosen];
  return (
    <group position={[0, BOARD.y, BOARD.z]}>
      <Marquee sign={t('Escolha de tema', 'Topic pick')} width={BOARD.width} height={BOARD.height + 0.3} reducedMotion={reducedMotion}>
        {list.map((option, i) => (
          <Card key={i} index={i} count={list.length} option={option} chosen={chosen} round={round} reducedMotion={reducedMotion} />
        ))}
      </Marquee>
    </group>
  );
}
