import { useCallback, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { BackSide, Object3D } from 'three';
import { THEME } from '../../theme';
import { fitText, useCanvasTexture } from '../../useCanvasTexture';
import { BRIDGE, DECK, FACE_Z, STEP_UP, passedAt } from './model';

// Cenário d'O Salto, visto sempre de frente: falésia de partida à esquerda, a
// ponte dos números até à falésia do outro lado, e o abismo por baixo.

const C = THEME.rounds.salto;

const hash = (n) => {
  const x = Math.sin(n * 127.1) * 43758.5453;
  return x - Math.floor(x);
};

// Céu em degradé + luzes próprias (a ronda não usa o estúdio).
export function Sky() {
  const draw = useCallback((ctx, w, h) => {
    const gradient = ctx.createLinearGradient(0, 0, 0, h);
    gradient.addColorStop(0, C.skyTop);
    gradient.addColorStop(0.44, C.skyMid);
    gradient.addColorStop(0.54, C.horizon);
    gradient.addColorStop(1, C.haze);
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, w, h);
  }, []);
  const texture = useCanvasTexture(8, 256, draw);
  const dome = useRef(null);
  useFrame(({ camera }) => dome.current?.position.copy(camera.position));
  return (
    <>
      <color attach="background" args={[C.horizon]} />
      <hemisphereLight args={[C.lightSky, C.lightGround, 1.35]} />
      <directionalLight position={[-5, 11, 12]} intensity={2.1} color={C.sun} />
      <mesh ref={dome} renderOrder={-1}>
        <sphereGeometry args={[90, 24, 16]} />
        <meshBasicMaterial map={texture} side={BackSide} toneMapped={false} depthWrite={false} />
      </mesh>
    </>
  );
}

const Rock = ({ at, size, color }) => (
  <mesh position={at}>
    <boxGeometry args={size} />
    <meshStandardMaterial color={color} roughness={1} />
  </mesh>
);

// As duas falésias, o degrau de trás e o abismo escuro.
export function Canyon({ ledge, rows }) {
  return (
    <group>
      <Rock at={[-20, -10, -0.8]} size={[40, 20, 4.3]} color={C.rock} />
      <Rock at={[-20, -0.05, -0.78]} size={[40.02, 0.12, 4.32]} color={C.rockTop} />
      {rows > 1 && (
        <group>
          <Rock at={[-ledge / 2 - 20, STEP_UP / 2, -2.05]} size={[ledge + 40, STEP_UP, 1.7]} color={C.rock} />
          <Rock at={[-ledge / 2 - 20, STEP_UP - 0.05, -2.03]} size={[ledge + 40.02, 0.12, 1.72]} color={C.rockTop} />
        </group>
      )}
      <Rock at={[BRIDGE + 20, -10, -0.8]} size={[40, 20, 4.3]} color={C.rock} />
      <Rock at={[BRIDGE + 20, -0.05, -0.78]} size={[40.02, 0.12, 4.32]} color={C.rockTop} />
      {/* o abismo: parede escura por trás, para os números se lerem */}
      <mesh position={[BRIDGE / 2, -13.4, -9]}>
        <planeGeometry args={[80, 25]} />
        <meshBasicMaterial color={C.pit} toneMapped={false} />
      </mesh>
      <mesh position={[BRIDGE / 2, -1.6, -8.9]}>
        <planeGeometry args={[80, 1.6]} />
        <meshBasicMaterial color={C.rockDark} toneMapped={false} />
      </mesh>
      {[-3, 4, 12, 21].map((x, i) => (
        <mesh key={x} position={[x, -1.6 + hash(i) * 0.8, -20]}>
          <boxGeometry args={[7 + hash(i + 5) * 5, 6 + hash(i + 9) * 2, 3]} />
          <meshBasicMaterial color={C.mesa} toneMapped={false} />
        </mesh>
      ))}
    </group>
  );
}

const PLANKS = 34;
const PLANK = BRIDGE / PLANKS;

// A ponte. `frontOf()` = até onde ainda existe; o que ficou para lá cai às tábuas.
export function Bridge({ frontOf, edgeX, progress, seconds }) {
  const solid = useRef(null);
  const planks = useRef(null);
  const dummy = useMemo(() => new Object3D(), []);
  const drawTop = useCallback((ctx, w, h) => {
    ctx.fillStyle = C.runway;
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = C.runwayMark;
    for (let i = 1; i < PLANKS; i++) ctx.fillRect((i / PLANKS) * w - 2, 0, 4, h);
  }, []);
  const top = useCanvasTexture(2048, 64, drawTop);

  useFrame(() => {
    const front = frontOf();
    if (solid.current) {
      solid.current.scale.x = Math.max(0.001, front);
      top.repeat.set(front / BRIDGE, 1);
    }
    if (!planks.current) return;
    const u = progress();
    for (let i = 0; i < PLANKS; i++) {
      const x = (i + 0.5) * PLANK;
      const t = u === null ? -1 : (u - passedAt(x, edgeX)) * seconds;
      if (t > 0 && t < 2.2) {
        dummy.position.set(x + t * 0.3 * (hash(i) - 0.3), -DECK.height / 2 - 6 * t * t, 0);
        dummy.rotation.set(t * 2 * (hash(i + 4) - 0.5), 0, -t * (0.6 + hash(i + 8)));
        dummy.scale.setScalar(1);
      } else dummy.scale.setScalar(0);
      dummy.updateMatrix();
      planks.current.setMatrixAt(i, dummy.matrix);
    }
    planks.current.instanceMatrix.needsUpdate = true;
  });

  return (
    <group>
      <group ref={solid}>
        <mesh position={[0.5, -DECK.height / 2, 0]}>
          <boxGeometry args={[1, DECK.height, DECK.depth]} />
          <meshStandardMaterial color={C.boardText} roughness={0.8} />
        </mesh>
        <mesh position={[0.5, 0.012, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[1, DECK.depth]} />
          <meshStandardMaterial map={top} roughness={0.85} />
        </mesh>
        <mesh position={[0.5, -0.05, FACE_Z]}>
          <planeGeometry args={[1, 0.1]} />
          <meshBasicMaterial color={C.line} toneMapped={false} />
        </mesh>
      </group>
      <instancedMesh ref={planks} args={[undefined, undefined, PLANKS]} frustumCulled={false}>
        <boxGeometry args={[PLANK * 0.9, DECK.height, DECK.depth]} />
        <meshStandardMaterial color={C.boardText} emissive={C.over} emissiveIntensity={0.25} roughness={0.8} />
      </instancedMesh>
    </group>
  );
}

// Nome comprido em duas linhas, para se ler do sofá numa placa estreita.
export function NamePlate({ name, prefix = '', ...plate }) {
  const words = name.split(/\s+/);
  let cut = 0;
  if (name.length > 9 && words.length > 1) {
    const widest = (i) => Math.max(words.slice(0, i).join(' ').length, words.slice(i).join(' ').length);
    cut = words.slice(1).reduce((best, _, i) => (widest(i + 1) < widest(best) ? i + 1 : best), 1);
  }
  const rows = cut ? [words.slice(0, cut).join(' '), words.slice(cut).join(' ')] : [name];
  return <Plate {...plate} lines={rows.map((row, i) => ({ text: (i ? '' : prefix) + row, size: cut ? 0.44 : 0.66, font: 'name' }))} />;
}

// Placa plana com texto (uma ou duas linhas), virada para a frente.
// `lines`: [{ text, size, color?, font? }]; `size` em fração da altura.
export function Plate({ position, width, height, lines, bg = null, border = null, order = 5 }) {
  const key = JSON.stringify(lines);
  const draw = useCallback(
    (ctx, w, h) => {
      if (bg) {
        ctx.fillStyle = bg;
        ctx.beginPath();
        ctx.roundRect(5, 5, w - 10, h - 10, h * 0.2);
        ctx.fill();
      }
      if (border) {
        ctx.lineWidth = 9;
        ctx.strokeStyle = border;
        ctx.stroke();
      }
      const list = JSON.parse(key);
      const total = list.reduce((sum, line) => sum + line.size, 0);
      let y = ((1 - total) / 2) * h;
      for (const { text, size, color, font } of list) {
        ctx.fillStyle = color || '#ffffff';
        fitText(ctx, text, { x: w / 2, y: y + size * h * 0.54, maxWidth: w - 64, size: size * h * 0.92, ...(font === 'name' ? { font: '"Nunito"', weight: '900' } : {}) });
        y += size * h;
      }
    },
    [key, bg, border]
  );
  // o tamanho da textura não muda com o texto; só com a forma da placa
  const texture = useCanvasTexture(Math.round((width / height) * 256), 256, draw);
  return (
    <mesh position={position} renderOrder={order}>
      <planeGeometry args={[width, height]} />
      <meshBasicMaterial map={texture} transparent toneMapped={false} depthWrite={false} />
    </mesh>
  );
}
