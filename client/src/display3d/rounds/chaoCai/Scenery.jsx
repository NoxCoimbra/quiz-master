import { useCallback, useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Color, MathUtils, Object3D } from 'three';
import { t } from '../../../i18n';
import { THEME } from '../../theme';
import { fitText, useCanvasTexture } from '../../useCanvasTexture';
import { clamp01 } from '../shared';
import { BACK, DECK, FOAM, FRONT, HALF, RUMBLE, SIDE, SIGN, START } from './layout';

// Cenário de O Chão Cai: o andar com os três alçapões de tábuas, as placas, e o fundo.

const COLORS = THEME.rounds.chaoCai;
const FOAM_COLORS = ['#f2b134', '#e4572e', '#2a9d8f', '#f6ecd4', '#7b3fa0', '#1f9fb8'];
const THICK = 0.16;

const hash = (n) => {
  const x = Math.sin(n * 127.1) * 43758.5453;
  return x - Math.floor(x);
};

function Box({ at, size, color, roughness = 0.6 }) {
  return (
    <mesh position={at}>
      <boxGeometry args={size} />
      <meshStandardMaterial color={color} roughness={roughness} />
    </mesh>
  );
}

// Chão falso de tábuas. `planks`: de plankTimes(); `seconds()`: desde o início da fase.
//   falling  as tábuas caem à sua hora (no reveal)
//   hatches  [{ x, at }]: tábuas que se abrem um instante para deixar passar quem volta
export function PlankFloor({ planks, color, seconds, falling, hatches, reducedMotion }) {
  const mesh = useRef(null);
  const tools = useMemo(() => ({ dummy: new Object3D(), tint: new Color(), base: new Color(color), hot: new Color('#ff5a36') }), [color]);
  const missing = useRef(new Set()); // as que caíram e ainda não foram repostas

  useFrame(() => {
    if (!mesh.current) return;
    const { dummy, tint, base, hot } = tools;
    const time = reducedMotion ? Infinity : seconds();
    planks.forEach((plank, i) => {
      let y = DECK - THICK / 2;
      let [rx, rz, dx, scale] = [0, 0, 0, 1];
      let alarm = 0;
      if (falling) {
        const s = time - plank.at;
        if (s > 0) {
          y -= 0.4 * s + 7 * s * s;
          rx = (hash(i) - 0.5) * 7 * s;
          rz = (hash(i + 40) - 0.5) * 9 * s;
          if (y < FOAM - 0.2) scale = 0;
          missing.current.add(i);
        } else if (time > RUMBLE) {
          // aviso: treme cada vez mais, pisca a vermelho, e as tábuas vão descaindo
          const k = clamp01((time - RUMBLE) / (plank.at - RUMBLE));
          dx = Math.sin(time * 61 + i * 2.4) * 0.03 * k;
          rx = Math.sin(time * 53 + i) * 0.05 * k;
          rz = Math.cos(time * 47 + i * 1.7) * 0.06 * k;
          y -= k * k * 0.07 * hash(i + 9);
          alarm = Math.max(0, Math.sin(time * 19 + (i % 4) * 0.8)) * (0.35 + 0.65 * k);
        }
      } else {
        // fase nova: as tábuas que faltavam sobem do fundo e encaixam
        if (missing.current.has(i)) {
          const u = clamp01((time - 0.05 - hash(i + 3) * 0.25) / 0.38);
          y -= (1 - u) * (1 - u) * 1.1 - Math.sin(u * Math.PI) * 0.12;
          if (u >= 1) missing.current.delete(i);
        }
        const hatch = hatches?.find((one) => Math.abs(one.x - plank.x) < plank.w * 0.62);
        if (hatch) {
          const s = time - hatch.at;
          const open = clamp01((s + 0.12) / 0.12) * (1 - clamp01((s - 0.42) / 0.16));
          const side = plank.z > START.z ? 1 : -1; // duas folhas, a abrir para cima
          rx = -side * open * 1.7;
          y += open * plank.d * 0.45;
          dummy.position.z = plank.z + side * open * plank.d * 0.45;
          dummy.userData.shift = side * open * plank.d * 0.45;
        } else dummy.userData.shift = 0;
      }
      dummy.position.set(plank.x + dx, y, plank.z + (falling ? 0 : dummy.userData.shift || 0));
      dummy.rotation.set(rx, 0, rz);
      dummy.scale.set(scale * (plank.w - 0.035), scale * THICK, scale * (plank.d - 0.035));
      dummy.updateMatrix();
      mesh.current.setMatrixAt(i, dummy.matrix);
      mesh.current.setColorAt(i, tint.copy(base).multiplyScalar(0.88 + hash(i + 17) * 0.26).lerp(hot, alarm * 0.75));
    });
    mesh.current.instanceMatrix.needsUpdate = true;
    mesh.current.instanceColor.needsUpdate = true;
  });

  return (
    <instancedMesh ref={mesh} args={[undefined, undefined, planks.length]} frustumCulled={false}>
      <boxGeometry args={[1, 1, 1]} />
      <meshStandardMaterial roughness={0.55} />
    </instancedMesh>
  );
}

// Aro dourado à volta de um alçapão.
function Rim({ floor }) {
  const { x, z, width: w, depth: d } = floor;
  return [
    [[x, DECK - 0.05, z - d / 2 - 0.05], [w + 0.2, 0.2, 0.1]],
    [[x, DECK - 0.05, z + d / 2 + 0.05], [w + 0.2, 0.2, 0.1]],
    [[x - w / 2 - 0.05, DECK - 0.05, z], [0.1, 0.2, d]],
    [[x + w / 2 + 0.05, DECK - 0.05, z], [0.1, 0.2, d]],
  ].map(([at, size]) => <Box key={at.join()} at={at} size={size} color={COLORS.rim} roughness={0.4} />);
}

// Placa de pé atrás de cada lado. `lit` = é a resposta certa; `faded` = a errada.
export function Sign({ x, label, color, lit, faded }) {
  const draw = useCallback(
    (ctx, w, h) => {
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.roundRect(8, 8, w - 16, h - 16, 40);
      ctx.fill();
      ctx.lineWidth = 12;
      ctx.strokeStyle = COLORS.signText;
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.shadowColor = 'rgba(0,0,0,0.5)';
      ctx.shadowBlur = 10;
      fitText(ctx, label, { x: w / 2, y: h * 0.54, maxWidth: w - 90, size: 150 });
    },
    [label, color]
  );
  const texture = useCanvasTexture(1024, 256, draw);
  const panel = useRef(null);
  useFrame(({ clock }) => {
    if (!panel.current) return;
    panel.current.color.setScalar(lit ? 1.1 + Math.sin(clock.elapsedTime * 7) * 0.12 : faded ? 0.35 : 0.95);
  });
  return (
    <group position={[x, DECK, SIGN.z]}>
      {[-1.6, 1.6].map((post) => (
        <mesh key={post} position={[post, 0.95, -0.06]}>
          <cylinderGeometry args={[0.06, 0.06, 1.9, 10]} />
          <meshStandardMaterial color={THEME.truss} roughness={0.5} />
        </mesh>
      ))}
      <mesh position={[0, SIGN.y - DECK, 0]}>
        <planeGeometry args={[SIGN.width, SIGN.width / 4]} />
        <meshBasicMaterial ref={panel} map={texture} transparent toneMapped={false} />
      </mesh>
    </group>
  );
}

// Bolas de espuma no fundo; abrem-se em onda à volta de quem lá cai.
//   splashes  [{ x, z, at }] em segundos da fase
function Foam({ seconds, splashes, reducedMotion }) {
  const mesh = useRef(null);
  const { balls, dummy } = useMemo(() => {
    const [cols, rows] = [30, 13];
    return {
      dummy: new Object3D(),
      balls: Array.from({ length: cols * rows }, (_, i) => ({
        x: ((i % cols) - (cols - 1) / 2) * ((HALF * 2 - 0.5) / cols) + (hash(i) - 0.5) * 0.25,
        z: MathUtils.lerp(BACK + 0.35, FRONT - 0.55, Math.floor(i / cols) / (rows - 1)) + (hash(i + 70) - 0.5) * 0.22,
        y: FOAM - 0.24 + hash(i + 140) * 0.12,
        size: 0.2 + hash(i + 210) * 0.07,
        color: FOAM_COLORS[Math.floor(hash(i + 280) * FOAM_COLORS.length)],
      })),
    };
  }, []);
  useEffect(() => {
    const tint = new Color();
    balls.forEach((ball, i) => mesh.current.setColorAt(i, tint.set(ball.color).multiplyScalar(0.82)));
    mesh.current.instanceColor.needsUpdate = true;
  }, [balls]);
  useFrame(() => {
    const time = seconds();
    balls.forEach((ball, i) => {
      let lift = 0;
      if (!reducedMotion) {
        for (const splash of splashes) {
          const s = time - splash.at;
          if (s < 0 || s > 1.6) continue;
          const near = Math.hypot(ball.x - splash.x, ball.z - splash.z);
          lift += Math.max(0, Math.sin((s * 7 - near * 2.6))) * Math.exp(-near * 1.3 - s * 1.7) * 0.85;
        }
      }
      dummy.position.set(ball.x, ball.y + lift, ball.z);
      dummy.scale.setScalar(ball.size);
      dummy.updateMatrix();
      mesh.current.setMatrixAt(i, dummy.matrix);
    });
    mesh.current.instanceMatrix.needsUpdate = true;
  });
  return (
    <instancedMesh ref={mesh} args={[undefined, undefined, balls.length]} frustumCulled={false}>
      <icosahedronGeometry args={[1, 2]} />
      <meshStandardMaterial roughness={0.9} />
    </instancedMesh>
  );
}

function Fascia() {
  const label = t('NO FUNDO', 'DOWN BELOW');
  const draw = useCallback(
    (ctx, w, h) => {
      ctx.fillStyle = COLORS.rim;
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = COLORS.sign;
      ctx.fillRect(0, h * 0.1, w, h * 0.8);
      for (let x = 22; x < w; x += 44) {
        if (Math.abs(x - w / 2) < 230) continue;
        ctx.fillStyle = x % 88 < 44 ? '#fff1bf' : COLORS.rim;
        ctx.beginPath();
        ctx.arc(x, h / 2, 9, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = COLORS.signText;
      fitText(ctx, `▼  ${label}  ▼`, { x: w / 2, y: h * 0.55, maxWidth: 420, size: 42 });
    },
    [label]
  );
  const texture = useCanvasTexture(2048, 56, draw);
  return (
    <mesh position={[0, DECK - 0.16, FRONT + 0.012]}>
      <planeGeometry args={[HALF * 2 + 0.3, 0.32]} />
      <meshBasicMaterial map={texture} toneMapped={false} />
    </mesh>
  );
}

// Andar + fundo. O fundo é um buraco a sério: vê-se pela frente e pelos alçapões.
export function Building({ seconds, splashes, reducedMotion }) {
  const deep = FRONT - BACK;
  const middle = (FRONT + BACK) / 2;
  const slab = '#1a4459';
  const inner = SIDE.x - SIDE.width / 2 - 0.1;
  const frontOfSides = SIDE.z + SIDE.depth / 2 + 0.1;
  const backOfStart = START.z - START.depth / 2 - 0.1;
  const y = DECK - 0.1;
  return (
    <group>
      {/* andar: só o que está entre os alçapões */}
      <Box at={[0, y, (BACK + frontOfSides) / 2]} size={[inner * 2, 0.2, frontOfSides - BACK]} color={slab} />
      <Box at={[0, y, (frontOfSides + backOfStart) / 2]} size={[HALF * 2, 0.2, backOfStart - frontOfSides]} color={slab} />
      <Box at={[0, y, (BACK + SIDE.z - SIDE.depth / 2) / 2]} size={[HALF * 2, 0.2, SIDE.z - SIDE.depth / 2 - BACK]} color={slab} />
      <Box at={[0, y, (FRONT + START.z + START.depth / 2) / 2]} size={[HALF * 2, 0.2, FRONT - START.z - START.depth / 2]} color={slab} />
      {[-1, 1].map((side) => (
        <group key={side}>
          <Box at={[side * (HALF - 0.05), y, middle]} size={[0.16, 0.2, deep]} color={slab} />
          <Box at={[side * (HALF - 0.18), y, START.z]} size={[0.36, 0.2, START.depth]} color={slab} />
          {/* paredes e pilares */}
          <Box at={[side * HALF, DECK / 2, middle]} size={[0.14, DECK, deep]} color="#123243" />
          <Box at={[side * HALF, DECK / 2, FRONT - 0.05]} size={[0.3, DECK, 0.3]} color={COLORS.rim} roughness={0.4} />
          <Rim floor={{ ...SIDE, x: side * SIDE.x }} />
        </group>
      ))}
      <Rim floor={START} />
      <Fascia />
      {/* fundo */}
      <mesh position={[0, DECK / 2, BACK + 0.05]}>
        <planeGeometry args={[HALF * 2, DECK]} />
        <meshBasicMaterial color="#0d2b3b" toneMapped={false} />
      </mesh>
      <mesh position={[0, FOAM - 0.24, middle]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[HALF * 2, deep]} />
        <meshBasicMaterial color="#5a2f1a" toneMapped={false} />
      </mesh>
      <Box at={[0, 0.17, FRONT + 0.02]} size={[HALF * 2, 0.34, 0.1]} color={COLORS.sign} />
      <Foam seconds={seconds} splashes={splashes} reducedMotion={reducedMotion} />
      <pointLight position={[-2.8, 1.3, 1.6]} intensity={9} distance={6} color="#ffd9a0" />
      <pointLight position={[2.8, 1.3, 1.6]} intensity={9} distance={6} color="#ffd9a0" />
    </group>
  );
}

