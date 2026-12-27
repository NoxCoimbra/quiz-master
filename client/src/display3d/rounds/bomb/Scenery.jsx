import { useCallback, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { BackSide, MathUtils, RepeatWrapping } from 'three';
import { THEME } from '../../theme';
import { useCanvasTexture } from '../../useCanvasTexture';

// Sala de estar dos anos 70: papel de parede às bolas, sofá redondo embutido e
// um tapete felpudo no meio. `tension` 0–1 baixa a luz da sala.
const C = THEME.rounds.bomb;

function Wallpaper() {
  const draw = useCallback((ctx, w, h) => {
    ctx.fillStyle = C.wall;
    ctx.fillRect(0, 0, w, h);
    for (const [x, y] of [[0.25, 0.25], [0.75, 0.75]]) {
      [C.wallRing, C.wall, C.wallDot, C.wallCore].forEach((color, i) => {
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.arc(x * w, y * h, w * (0.235 - i * 0.055), 0, Math.PI * 2);
        ctx.fill();
      });
    }
  }, []);
  const texture = useCanvasTexture(256, 256, draw);
  return (
    <mesh position={[0, 3.2, 0]}>
      <cylinderGeometry args={[10.5, 10.5, 8.4, 48, 1, true]} />
      <meshBasicMaterial
        map={texture}
        map-wrapS={RepeatWrapping}
        map-wrapT={RepeatWrapping}
        map-repeat={[26, 3.3]}
        side={BackSide}
        toneMapped={false}
      />
    </mesh>
  );
}

function Rug() {
  const draw = useCallback((ctx, w, h) => {
    const rings = [C.rugEdge, C.rugA, C.rugB, C.rugA, C.rugC, C.rugB, C.rugA];
    rings.forEach((color, i) => {
      ctx.fillStyle = color;
      ctx.beginPath();
      // bordo aos dentinhos: franja do tapete
      for (let k = 0; k <= 180; k++) {
        const a = (k / 180) * Math.PI * 2;
        const r = (w / 2) * (0.98 - i * 0.135) * (k % 2 ? 1 : 0.985);
        ctx.lineTo(w / 2 + Math.cos(a) * r, h / 2 + Math.sin(a) * r);
      }
      ctx.fill();
    });
  }, []);
  const texture = useCanvasTexture(512, 512, draw);
  return (
    <mesh position={[0, 0.02, 0]} rotation={[-Math.PI / 2, 0, 0]} scale={[5.9, 3.5, 1]}>
      <circleGeometry args={[1, 64]} />
      <meshStandardMaterial map={texture} roughness={1} transparent />
    </mesh>
  );
}

// Meio donut com as pontas redondas.
const ARC = Math.PI + 0.3;
function Cushion({ y, radius, thickness, color }) {
  const material = <meshStandardMaterial color={color} roughness={0.9} />;
  return (
    <group position={[0, y, 0]} rotation={[-Math.PI / 2, 0, -0.15]}>
      <mesh>
        <torusGeometry args={[radius, thickness, 12, 64, ARC]} />
        {material}
      </mesh>
      {[0, ARC].map((angle) => (
        <mesh key={angle} position={[Math.cos(angle) * radius, Math.sin(angle) * radius, 0]}>
          <sphereGeometry args={[thickness, 20, 14]} />
          {material}
        </mesh>
      ))}
    </group>
  );
}

export function LivingRoom({ tension, reducedMotion }) {
  const fill = useRef(null);
  const key = useRef(null);
  useFrame((_, delta) => {
    const k = reducedMotion ? 1 : 1 - Math.exp(-3 * Math.min(delta, 0.1));
    if (fill.current) fill.current.intensity = MathUtils.lerp(fill.current.intensity, MathUtils.lerp(1.9, 1.15, tension), k);
    if (key.current) key.current.intensity = MathUtils.lerp(key.current.intensity, MathUtils.lerp(2.2, 1.3, tension), k);
  });
  return (
    <>
      <hemisphereLight ref={fill} args={[C.sky, C.ground, 1.5]} />
      <directionalLight ref={key} position={[3, 8, 7]} intensity={1.8} color={THEME.key} />
      <Wallpaper />
      <mesh rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[10.5, 48]} />
        <meshStandardMaterial color={C.floor} roughness={0.8} />
      </mesh>
      <Rug />
      {/* sofá corrido à volta do fundo: assento + encosto em almofadas gordas */}
      <group scale={[1, 1, 0.66]}>
        <Cushion y={0.28} radius={7.6} thickness={0.75} color={C.sofa} />
        <Cushion y={0.95} radius={8.25} thickness={0.55} color={C.sofaBack} />
      </group>
      {/* candeeiros de pé, um a cada canto */}
      {[-1, 1].map((side) => (
        <group key={side} position={[side * 6.9, 0, -4.4]}>
          <mesh position={[0, 1.2, 0]}>
            <cylinderGeometry args={[0.06, 0.06, 2.4, 8]} />
            <meshStandardMaterial color={THEME.truss} />
          </mesh>
          <mesh position={[0, 2.6, 0]}>
            <sphereGeometry args={[0.62, 20, 14]} />
            <meshBasicMaterial color={C.lamp} toneMapped={false} />
          </mesh>
        </group>
      ))}
    </>
  );
}

