import { useCallback, useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Color, Object3D } from 'three';
import { t } from '../../../i18n';
import { THEME } from '../../theme';
import { fitText, useCanvasTexture } from '../../useCanvasTexture';
import { Plate } from '../effects';
import { clamp01 } from '../shared';
import { BACK, CAGE_FALL_MS, DOORWAY, FRONT, OUT, ROOM, TABLE, WALL } from './layout';

// Cenário d'O Cofre: a sala forte, a porta redonda aberta, cá fora, a mesa e as peças
// que o palco mexe (sacos, jaulas, marcas no chão).

const C = THEME.rounds.cofre;

const hash = (n) => {
  const x = Math.sin(n * 127.1) * 43758.5453;
  return x - Math.floor(x);
};

function Box({ at, size, color, roughness = 0.6, metalness = 0 }) {
  return (
    <mesh position={at}>
      <boxGeometry args={size} />
      <meshStandardMaterial color={color} roughness={roughness} metalness={metalness} />
    </mesh>
  );
}

// Placa luminosa na parede. `lit` = acesa (pisca devagar); apagada não se vê.
function Sign({ at, width, label, color, lit = true }) {
  const draw = useCallback(
    (ctx, w, h) => {
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.roundRect(8, 8, w - 16, h - 16, 36);
      ctx.fill();
      ctx.lineWidth = 10;
      ctx.strokeStyle = C.signText;
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.shadowColor = 'rgba(0,0,0,0.5)';
      ctx.shadowBlur = 8;
      fitText(ctx, label, { x: w / 2, y: h * 0.55, maxWidth: w - 80, size: 120 });
    },
    [label, color]
  );
  const texture = useCanvasTexture(1024, 200, draw);
  const panel = useRef(null);
  useFrame(({ clock }) => {
    if (panel.current) panel.current.color.setScalar(1.02 + Math.sin(clock.elapsedTime * 5) * 0.1);
  });
  return (
    <mesh position={at} visible={lit}>
      <planeGeometry args={[width, width * (200 / 1024)]} />
      <meshBasicMaterial ref={panel} map={texture} transparent toneMapped={false} />
    </mesh>
  );
}

// Parede do fundo da sala: gavetas de cofre, todas iguais.
function DrawerWall() {
  const width = ROOM.x1 - ROOM.x0;
  const draw = useCallback((ctx, w, h) => {
    ctx.fillStyle = C.wall;
    ctx.fillRect(0, 0, w, h);
    const [cols, rows] = [22, 6];
    const [cw, ch] = [w / cols, (h * 0.8) / rows];
    for (let i = 0; i < cols * rows; i++) {
      const [x, y] = [(i % cols) * cw, h * 0.06 + Math.floor(i / cols) * ch];
      ctx.fillStyle = hash(i) > 0.5 ? C.drawer : '#557f8e';
      ctx.fillRect(x + 5, y + 5, cw - 10, ch - 10);
      ctx.strokeStyle = C.wallLine;
      ctx.lineWidth = 3;
      ctx.strokeRect(x + 5, y + 5, cw - 10, ch - 10);
      ctx.fillStyle = C.trim;
      ctx.beginPath();
      ctx.arc(x + cw * 0.5, y + ch * 0.5, 5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = C.wallLine;
    ctx.fillRect(0, h * 0.9, w, h * 0.1);
  }, []);
  const texture = useCanvasTexture(2048, 512, draw);
  return (
    <mesh position={[(ROOM.x0 + ROOM.x1) / 2, WALL / 2, BACK]}>
      <planeGeometry args={[width, WALL]} />
      <meshBasicMaterial map={texture} toneMapped={false} />
    </mesh>
  );
}

// Faixa amarela e preta no chão: a soleira da porta.
function Threshold() {
  const draw = useCallback((ctx, w, h) => {
    ctx.fillStyle = C.hazard;
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = C.hazardDark;
    for (let y = -w; y < h + w; y += 56) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y + w);
      ctx.lineTo(w, y + w + 28);
      ctx.lineTo(0, y + 28);
      ctx.fill();
    }
  }, []);
  const texture = useCanvasTexture(64, 512, draw);
  const depth = FRONT - DOORWAY;
  return (
    <mesh position={[ROOM.x1, 0.012, DOORWAY + depth / 2]} rotation={[-Math.PI / 2, 0, 0]}>
      <planeGeometry args={[0.42, depth]} />
      <meshBasicMaterial map={texture} toneMapped={false} />
    </mesh>
  );
}

// A porta redonda do cofre, aberta e encostada à parede de cá de fora.
function RoundDoor() {
  const [x, y, r] = [ROOM.x1 + 1.62, 1.72, 1.42];
  return (
    <group position={[x, y, BACK + 0.2]}>
      <mesh rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[r, r, 0.3, 48]} />
        <meshStandardMaterial color={C.door} roughness={0.35} metalness={0.45} />
      </mesh>
      <mesh position={[0, 0, 0.16]}>
        <torusGeometry args={[r - 0.14, 0.09, 10, 48]} />
        <meshStandardMaterial color={C.doorDark} roughness={0.4} metalness={0.4} />
      </mesh>
      {/* ferrolhos à volta e o volante */}
      {Array.from({ length: 8 }, (_, i) => {
        const angle = (i / 8) * Math.PI * 2;
        return (
          <mesh key={i} position={[Math.cos(angle) * (r + 0.07), Math.sin(angle) * (r + 0.07), 0]} rotation={[0, 0, angle]}>
            <boxGeometry args={[0.24, 0.16, 0.2]} />
            <meshStandardMaterial color={C.doorDark} roughness={0.4} metalness={0.4} />
          </mesh>
        );
      })}
      <mesh position={[0, 0, 0.3]}>
        <torusGeometry args={[0.5, 0.06, 10, 32]} />
        <meshStandardMaterial color={C.trim} roughness={0.3} metalness={0.5} />
      </mesh>
      {[0, Math.PI / 3, (2 * Math.PI) / 3].map((spoke) => (
        <mesh key={spoke} position={[0, 0, 0.3]} rotation={[0, 0, spoke]}>
          <boxGeometry args={[1.0, 0.07, 0.07]} />
          <meshStandardMaterial color={C.trim} roughness={0.3} metalness={0.5} />
        </mesh>
      ))}
      <mesh position={[0, 0, 0.24]} rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[0.16, 0.2, 0.2, 20]} />
        <meshStandardMaterial color={C.doorDark} roughness={0.4} metalness={0.4} />
      </mesh>
    </group>
  );
}

// Sirene na parede: apagada até `alarm()` (segundos desde o alarme, ou null) arrancar.
function Beacon({ at, alarm, reducedMotion }) {
  const lamp = useRef(null);
  const light = useRef(null);
  const colors = useMemo(() => ({ on: new Color(C.alarm), off: new Color(C.alarmOff) }), []);
  useFrame(() => {
    if (!lamp.current) return;
    const s = alarm();
    const on = s !== null && s < 3.2;
    const pulse = on ? (reducedMotion ? 1 : 0.5 + 0.5 * Math.sin(s * 16)) : 0;
    lamp.current.color.copy(colors.off).lerp(colors.on, pulse);
    light.current.intensity = pulse * 26;
  });
  return (
    <group position={at}>
      <mesh>
        <sphereGeometry args={[0.2, 18, 14]} />
        <meshBasicMaterial ref={lamp} color={C.alarmOff} toneMapped={false} />
      </mesh>
      <Box at={[0, -0.2, -0.02]} size={[0.5, 0.12, 0.3]} color={C.wallLine} />
      <pointLight ref={light} position={[0, 0, 0.8]} color={C.alarm} intensity={0} distance={9} />
    </group>
  );
}

// A sala, cá fora e tudo o que não mexe. `last`: a pergunta no ar é a última do assalto.
export function Vault({ last, alarm, reducedMotion }) {
  const deep = FRONT - BACK;
  const middle = (FRONT + BACK) / 2;
  const roomW = ROOM.x1 - ROOM.x0;
  const outW = OUT.x1 - OUT.x0;
  const tiles = useCallback((ctx, w, h) => {
    const n = 16;
    for (let i = 0; i < n * n; i++) {
      ctx.fillStyle = (i + Math.floor(i / n)) % 2 ? C.floor : C.floorAlt;
      ctx.fillRect((i % n) * (w / n), Math.floor(i / n) * (h / n), w / n, h / n);
    }
  }, []);
  const floor = useCanvasTexture(512, 512, tiles);
  return (
    <group>
      {/* chão */}
      <mesh position={[(ROOM.x0 + ROOM.x1) / 2, 0.005, middle]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[roomW, deep]} />
        <meshStandardMaterial map={floor} roughness={0.7} />
      </mesh>
      <mesh position={[(OUT.x0 + OUT.x1) / 2, 0.005, middle]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[outW, deep]} />
        <meshStandardMaterial color={C.outFloor} roughness={0.9} />
      </mesh>
      <Threshold />
      {/* paredes */}
      <DrawerWall />
      <Box at={[ROOM.x0 - 0.12, WALL / 2, middle]} size={[0.24, WALL, deep]} color={C.wallLine} />
      <Box at={[ROOM.x1, WALL / 2, (BACK + DOORWAY) / 2]} size={[0.42, WALL, DOORWAY - BACK]} color={C.wallLine} metalness={0.2} />
      <Box at={[ROOM.x1, WALL / 2, DOORWAY - 0.08]} size={[0.5, WALL, 0.16]} color={C.trim} roughness={0.4} />
      <mesh position={[(OUT.x0 + OUT.x1) / 2, WALL / 2, BACK]}>
        <planeGeometry args={[outW, WALL]} />
        <meshBasicMaterial color={C.outWall} toneMapped={false} />
      </mesh>
      <Box at={[OUT.x1 + 0.12, WALL / 2, middle]} size={[0.24, WALL, deep]} color={C.outWall} />
      <RoundDoor />
      <Sign at={[(OUT.x0 + OUT.x1) / 2 + 0.2, WALL - 0.02, BACK + 0.62]} width={2.6} label={t('CÁ FORA', 'OUTSIDE')} color={C.exit} />
      <Sign at={[TABLE.x, WALL + 0.02, BACK + 0.05]} width={4.4} label={t('ÚLTIMA PERGUNTA', 'LAST QUESTION')} color={C.caught} lit={last} />
      <Beacon at={[ROOM.x0 + 0.9, WALL - 0.35, BACK + 0.25]} alarm={alarm} reducedMotion={reducedMotion} />
      <Beacon at={[ROOM.x1 - 0.9, WALL - 0.35, BACK + 0.25]} alarm={alarm} reducedMotion={reducedMotion} />
      <pointLight position={[TABLE.x, 3.1, 2.2]} intensity={16} distance={9} color="#ffe2b0" />
      <pointLight position={[(OUT.x0 + OUT.x1) / 2, 3.0, 2.0]} intensity={12} distance={7} color="#d9ffe4" />
    </group>
  );
}

// A mesa: o que lá está vê-se nas moedas e lê-se na chapa da frente.
export function Table({ value }) {
  const mesh = useRef(null);
  const max = 90;
  const dummy = useMemo(() => new Object3D(), []);
  const count = Math.min(max, Math.ceil(value / 5));
  useEffect(() => {
    if (!mesh.current) return;
    const piles = 12;
    for (let i = 0; i < max; i++) {
      const pile = i % piles;
      const level = Math.floor(i / piles);
      const x = ((pile % 6) - 2.5) * 0.34 + (hash(pile) - 0.5) * 0.08;
      const z = (pile < 6 ? -0.18 : 0.2) + (hash(pile + 20) - 0.5) * 0.06;
      dummy.position.set(x + (hash(i) - 0.5) * 0.03, TABLE.height + 0.07 + level * 0.045, z + (hash(i + 50) - 0.5) * 0.03);
      dummy.scale.setScalar(i < count ? 1 : 0.0001);
      dummy.updateMatrix();
      mesh.current.setMatrixAt(i, dummy.matrix);
    }
    mesh.current.instanceMatrix.needsUpdate = true;
  }, [count, dummy]);
  return (
    <group position={[TABLE.x, 0, TABLE.z]}>
      <Box at={[0, TABLE.height, 0]} size={[TABLE.width, 0.1, TABLE.depth]} color={C.cloth} roughness={0.9} />
      <Box at={[0, TABLE.height / 2 - 0.05, -0.05]} size={[TABLE.width - 0.2, TABLE.height - 0.1, TABLE.depth - 0.25]} color={C.table} />
      <instancedMesh ref={mesh} args={[undefined, undefined, max]} frustumCulled={false}>
        <cylinderGeometry args={[0.13, 0.13, 0.04, 16]} />
        <meshStandardMaterial color={C.coin} roughness={0.3} metalness={0.6} emissive={C.coin} emissiveIntensity={0.25} />
      </instancedMesh>
      <group position={[0, TABLE.height / 2 - 0.04, TABLE.depth / 2 + 0.01]}>
        <Plate name={t('MESA', 'TABLE')} big={String(value)} color={value > 0 ? C.sign : C.wallLine} width={1.5} height={0.66} />
      </group>
    </group>
  );
}

// Saco de pano atado em cima. O palco põe-no no sítio e dá-lhe o tamanho (grupo pai).
export function Bag() {
  return (
    <group>
      <mesh position={[0, 0.82, 0]} scale={[1, 0.86, 0.92]}>
        <sphereGeometry args={[1, 20, 16]} />
        <meshStandardMaterial color={C.bag} roughness={0.95} />
      </mesh>
      <mesh position={[0, 1.62, 0]}>
        <torusGeometry args={[0.3, 0.09, 8, 20]} />
        <meshStandardMaterial color={C.bagTie} roughness={0.8} />
      </mesh>
      <mesh position={[0, 1.86, 0]}>
        <coneGeometry args={[0.44, 0.42, 14, 1, true]} />
        <meshStandardMaterial color={C.bag} roughness={0.95} side={2} />
      </mesh>
      <mesh position={[0, 0.84, 0.9]}>
        <circleGeometry args={[0.36, 24]} />
        <meshBasicMaterial color={C.coin} toneMapped={false} />
      </mesh>
    </group>
  );
}

// Jaula que cai do teto sobre quem foi apanhado. `since()`: ms desde que caiu
// (null = ainda não; Infinity = já lá está).
export function Cage({ since, reducedMotion }) {
  const group = useRef(null);
  const bars = 10;
  const [r, h] = [0.56, 1.95];
  useFrame(() => {
    if (!group.current) return;
    const ms = since();
    group.current.visible = ms !== null;
    if (ms === null) return;
    const u = reducedMotion ? 1 : clamp01(ms / CAGE_FALL_MS);
    const bounce = u < 1 || !Number.isFinite(ms) ? 0 : Math.exp(-(ms - CAGE_FALL_MS) / 90) * Math.abs(Math.sin((ms - CAGE_FALL_MS) / 55)) * 0.12;
    group.current.position.y = (1 - u * u) * 4.4 + bounce;
  });
  return (
    <group ref={group} visible={false}>
      {Array.from({ length: bars }, (_, i) => {
        const angle = (i / bars) * Math.PI * 2;
        return (
          <mesh key={i} position={[Math.cos(angle) * r, h / 2, Math.sin(angle) * r]}>
            <cylinderGeometry args={[0.028, 0.028, h, 6]} />
            <meshStandardMaterial color={C.cage} roughness={0.35} metalness={0.5} />
          </mesh>
        );
      })}
      {[0.03, h].map((y) => (
        <mesh key={y} position={[0, y, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[r, 0.045, 8, 28]} />
          <meshStandardMaterial color={C.cage} roughness={0.35} metalness={0.5} />
        </mesh>
      ))}
    </group>
  );
}

// Marca no chão do lugar de cada equipa: a cor diz o estado dela.
export function Mark({ at, color }) {
  return (
    <group position={[at[0], 0.02, at[2]]} rotation={[-Math.PI / 2, 0, 0]}>
      <mesh>
        <ringGeometry args={[0.36, 0.5, 36]} />
        <meshBasicMaterial color={color} toneMapped={false} />
      </mesh>
      <mesh>
        <circleGeometry args={[0.36, 36]} />
        <meshBasicMaterial color={color} transparent opacity={0.28} toneMapped={false} />
      </mesh>
    </group>
  );
}
