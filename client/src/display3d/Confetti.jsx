import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Color, DoubleSide, Object3D } from 'three';

const COLORS = ['#ff4757', '#1e90ff', '#2ed573', '#ffa502', '#a55eea', '#f9ca24'];
const HEIGHT = 8;

// pseudo-aleatório determinístico: a posição de cada papel é função do tempo
const hash = (n) => {
  const x = Math.sin(n * 127.1) * 43758.5453;
  return x - Math.floor(x);
};

export function Confetti({ count = 160 }) {
  const mesh = useRef(null);
  const start = useRef(null);
  const dummy = useMemo(() => new Object3D(), []);

  useFrame(({ clock }) => {
    if (!mesh.current) return;
    if (start.current === null) {
      start.current = clock.elapsedTime;
      for (let i = 0; i < count; i++) mesh.current.setColorAt(i, new Color(COLORS[i % COLORS.length]));
      mesh.current.instanceColor.needsUpdate = true;
    }
    const time = clock.elapsedTime - start.current;
    for (let i = 0; i < count; i++) {
      const speed = 0.9 + hash(i + 7) * 0.9;
      const fall = time * speed - hash(i) * HEIGHT;
      dummy.position.set(
        (hash(i + 13) - 0.5) * 17 + Math.sin(time * 1.3 + i) * 0.3,
        fall < 0 ? -5 : HEIGHT - (fall % HEIGHT),
        (hash(i + 29) - 0.5) * 7
      );
      dummy.rotation.set(time * 2 * speed + i, time * speed + i, 0);
      dummy.updateMatrix();
      mesh.current.setMatrixAt(i, dummy.matrix);
    }
    mesh.current.instanceMatrix.needsUpdate = true;
  });

  return (
    <instancedMesh ref={mesh} args={[undefined, undefined, count]} frustumCulled={false}>
      <planeGeometry args={[0.13, 0.2]} />
      <meshBasicMaterial side={DoubleSide} toneMapped={false} />
    </instancedMesh>
  );
}
