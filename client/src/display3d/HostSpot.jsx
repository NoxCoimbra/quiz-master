import { useCallback, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Billboard } from '@react-three/drei';
import { Color, MathUtils } from 'three';
import { Presenter } from './Presenter';
import { HOST_POSITION } from './layout';
import { smooth } from './rounds/shared';
import { THEME } from './theme';
import { useCanvasTexture } from './useCanvasTexture';
import { fitBlock } from './sets/wrapText';

// O apresentador no seu estrado com rodas: desliza até à marca de cada cena e
// comenta num balão. O balão é 3D para o acompanhar na viagem.

const BEHIND = 2.6; // m
const BUBBLE = { width: 3, height: 0.94 };

function Bubble({ text }) {
  const group = useRef(null);
  const age = useRef(0);
  const draw = useCallback(
    (ctx, w, h) => {
      const body = h * 0.8;
      // frase curta, balão estreito: não tapa o que está ao lado do apresentador
      ctx.font = '900 78px "Nunito", system-ui, sans-serif';
      const wide = Math.min(w - 20, Math.max(420, ctx.measureText(text).width + 110));
      ctx.fillStyle = THEME.bubble.fill;
      ctx.strokeStyle = THEME.bubble.line;
      ctx.lineWidth = 12;
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.roundRect((w - wide) / 2, 10, wide, body - 10, 54);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(w * 0.44, body - 7);
      ctx.lineTo(w * 0.5, h - 10);
      ctx.lineTo(w * 0.57, body - 7);
      ctx.fill();
      ctx.stroke();
      ctx.fillRect(w * 0.435, body - 20, w * 0.145, 16);
      ctx.fillStyle = THEME.bubble.ink;
      fitBlock(ctx, text, { x: w / 2, y: body / 2 + 6, maxWidth: w - 90, size: 78, font: '"Nunito"', weight: '900' });
    },
    [text]
  );
  const texture = useCanvasTexture(1024, 320, draw);
  useFrame((_, delta) => {
    if (!group.current) return;
    age.current += Math.min(delta, 0.2);
    const u = smooth(age.current / 0.3);
    group.current.scale.setScalar(Math.max(0.01, u * (1 + 0.12 * Math.sin(u * Math.PI))));
  });
  return (
    <group ref={group} position={[0, 2.78, 0.5]}>
      <Billboard>
        <mesh position={[0, BUBBLE.height / 2, 0]} renderOrder={8}>
          <planeGeometry args={[BUBBLE.width, BUBBLE.height]} />
          <meshBasicMaterial map={texture} transparent toneMapped={false} depthTest={false} fog={false} />
        </mesh>
      </Billboard>
    </group>
  );
}

export function HostSpot({ mark, mood, talking, lookAt, line, glow, reducedMotion }) {
  const group = useRef(null);
  const ring = useRef(null);
  const now = useRef(null);
  const goal = useRef(new Color());

  useFrame((_, rawDelta) => {
    if (!group.current) return;
    const delta = Math.min(rawDelta, 0.2);
    const [x, , z] = mark.position;
    now.current ??= { x, z, turn: mark.rotationY, from: x, goal: x };
    const spot = now.current;
    if (spot.goal !== x) Object.assign(spot, { goal: x, from: spot.x });
    const k = reducedMotion ? 1 : 1 - Math.exp(-3.2 * delta);
    spot.x = MathUtils.lerp(spot.x, x, k);
    spot.z = MathUtils.lerp(spot.z, z, k);
    spot.turn = MathUtils.lerp(spot.turn, mark.rotationY, k);
    // atravessar o palco faz-se por trás das equipas, nunca pelo meio delas
    const way = Math.abs(x - spot.from);
    const behind = way > 2 && !reducedMotion ? Math.sin(MathUtils.clamp((spot.x - spot.from) / (x - spot.from), 0, 1) * Math.PI) ** 0.6 * BEHIND : 0;
    group.current.position.set(spot.x, 0, spot.z - behind);
    group.current.rotation.y = spot.turn;
    ring.current.color.lerp(goal.current.set(glow), k);
  });

  return (
    <group ref={group} position={[mark.position[0], 0, mark.position[2]]}>
      <mesh position={[0, 0.15, 0]}>
        <cylinderGeometry args={[1.12, 1.22, 0.3, 48]} />
        <meshStandardMaterial attach="material-0" color={THEME.dais.side} roughness={0.5} />
        <meshStandardMaterial attach="material-1" color={THEME.dais.top} roughness={0.45} />
        <meshStandardMaterial attach="material-2" color={THEME.dais.side} />
      </mesh>
      <mesh position={[0, 0.29, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[1.12, 0.035, 8, 64]} />
        <meshBasicMaterial ref={ring} color={glow} toneMapped={false} />
      </mesh>
      <group position={[0, HOST_POSITION[1], 0]}>
        <Presenter mood={mood} talking={talking} lookAt={lookAt} />
      </group>
      {line && <Bubble key={line} text={line} />}
    </group>
  );
}
