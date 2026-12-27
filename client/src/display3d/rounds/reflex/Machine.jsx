import { useCallback, useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { Color, MathUtils, Object3D } from 'three';
import { THEME } from '../../theme';
import { useCanvasTexture } from '../../useCanvasTexture';
import { PANEL, cameraAt } from './layout';

// A máquina dos pares: dois painéis de folhas entre rolos às riscas, uma
// lâmpada ao meio (? → = verde ou ≠ vermelho) e a sala toda a mudar de cor.
const C = THEME.rounds.reflex;
const BULBS = 22; // por painel

export function FixedCamera() {
  const camera = useThree((state) => state.camera);
  useEffect(() => {
    camera.clearViewOffset();
  }, [camera]);
  useFrame(({ size }) => {
    const { y, z } = cameraAt(size.width / Math.max(1, size.height));
    camera.position.set(0, y, z);
    camera.lookAt(0, y, 0);
  });
  return null;
}

// Parede às riscas de sol: a cor diz o desfecho antes de se ler uma letra.
export function Wall({ state, reducedMotion }) {
  const material = useRef(null);
  const disc = useRef(null);
  const goal = useMemo(() => new Color(C[state]), [state]);
  const draw = useCallback((ctx, w, h) => {
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = `rgba(0,0,0,${1 - C.rayDark})`;
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(w / 2, h / 2);
      ctx.arc(w / 2, h / 2, w, a, a + Math.PI / 16);
      ctx.fill();
    }
  }, []);
  const texture = useCanvasTexture(1024, 1024, draw);
  useFrame((_, rawDelta) => {
    const delta = Math.min(rawDelta, 0.1);
    material.current.color.lerp(goal, reducedMotion ? 1 : 1 - Math.exp(-12 * delta));
    if (!reducedMotion) disc.current.rotation.z += delta * (state === 'idle' ? 0.09 : state === 'match' ? 0.5 : 0);
  });
  return (
    <mesh ref={disc} position={[0, PANEL.y - 1, -3.2]}>
      <circleGeometry args={[22, 48]} />
      <meshBasicMaterial ref={material} map={texture} color={C.idle} toneMapped={false} />
    </mesh>
  );
}

function Lamp({ state, reducedMotion }) {
  const group = useRef(null);
  const symbol = { idle: '?', match: '=', miss: '≠' }[state];
  const turned = useRef(null);
  const draw = useCallback(
    (ctx, w, h) => {
      ctx.fillStyle = state === 'idle' ? C.plinth : C[state];
      ctx.beginPath();
      ctx.arc(w / 2, h / 2, w * 0.49, 0, Math.PI * 2);
      ctx.fill();
      ctx.lineWidth = w * 0.055;
      ctx.strokeStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(w / 2, h / 2, w * 0.44, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      if (symbol === '?') {
        ctx.font = `${w * 0.62}px "Titan One", system-ui, sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('?', w / 2, h * 0.53);
        return;
      }
      // = e ≠ desenhados: grossos e iguais em qualquer fonte
      for (const y of [0.4, 0.6]) ctx.fillRect(w * 0.27, h * y - h * 0.045, w * 0.46, h * 0.09);
      if (symbol === '≠') {
        ctx.translate(w / 2, h / 2);
        ctx.rotate(0.5);
        ctx.fillRect(-w * 0.045, -h * 0.29, w * 0.09, h * 0.58);
      }
    },
    [state, symbol]
  );
  const texture = useCanvasTexture(256, 256, draw);
  useFrame(({ clock }) => {
    const now = clock.elapsedTime;
    if (turned.current?.state !== state) turned.current = { state, at: now };
    const u = Math.min(1, (now - turned.current.at) / 0.25);
    const punch = reducedMotion ? 1 : state === 'idle' ? 1 + Math.sin(now * 6) * 0.03 : 1.16 + Math.sin(u * Math.PI) * 0.35;
    group.current.scale.setScalar(punch);
  });
  return (
    <group ref={group} position={[0, PANEL.y, PANEL.z + 0.55]}>
      <mesh>
        <circleGeometry args={[0.78, 40]} />
        <meshBasicMaterial map={texture} transparent toneMapped={false} />
      </mesh>
    </group>
  );
}

// Lampadazinhas à volta dos dois painéis: correm à roda enquanto se decide.
function Bulbs({ state, reducedMotion }) {
  const mesh = useRef(null);
  const colors = useMemo(() => ({ on: new Color(C.bulb), off: new Color(C.bulbOff), match: new Color(C.match).multiplyScalar(1.7), miss: new Color(C.miss), out: new Color() }), []);
  const spots = useMemo(() => {
    const w = PANEL.width + 0.34;
    const h = PANEL.height + 0.34;
    const list = [];
    for (const side of [-1, 1]) {
      for (let i = 0; i < BULBS; i++) {
        let d = (i / BULBS) * 2 * (w + h);
        let x;
        let y;
        if (d < w) [x, y] = [-w / 2 + d, h / 2];
        else if ((d -= w) < h) [x, y] = [w / 2, h / 2 - d];
        else if ((d -= h) < w) [x, y] = [w / 2 - d, -h / 2];
        else [x, y] = [-w / 2, -h / 2 + (d - w)];
        list.push([side * PANEL.x + x, PANEL.y + y, PANEL.z + 0.02]);
      }
    }
    return list;
  }, []);
  useEffect(() => {
    const dummy = new Object3D();
    spots.forEach((spot, i) => {
      dummy.position.set(...spot);
      dummy.updateMatrix();
      mesh.current.setMatrixAt(i, dummy.matrix);
    });
    mesh.current.instanceMatrix.needsUpdate = true;
  }, [spots]);
  useFrame(({ clock }) => {
    const step = reducedMotion ? 0 : Math.floor(clock.elapsedTime * 9);
    spots.forEach((_, i) => {
      const lit = state !== 'idle' || (i + step) % 3 === 0;
      mesh.current.setColorAt(i, lit ? (state === 'idle' ? colors.on : colors[state]) : colors.off);
    });
    mesh.current.instanceColor.needsUpdate = true;
  });
  return (
    <instancedMesh ref={mesh} args={[undefined, undefined, spots.length]} frustumCulled={false}>
      <sphereGeometry args={[0.095, 10, 8]} />
      <meshBasicMaterial toneMapped={false} />
    </instancedMesh>
  );
}

// Rolos às riscas dos lados: dão um puxão a cada par novo.
function Rollers({ flashNo, reducedMotion }) {
  const rolls = useRef([]);
  const speed = useRef(0);
  const last = useRef(null);
  const draw = useCallback((ctx, w, h) => {
    THEME.stripes.forEach((color, i) => {
      ctx.fillStyle = color;
      ctx.fillRect(0, (i * h) / 3, w, h / 3 + 1);
    });
  }, []);
  const texture = useCanvasTexture(8, 96, draw);
  useFrame((_, rawDelta) => {
    const delta = Math.min(rawDelta, 0.1);
    if (last.current !== flashNo) {
      last.current = flashNo;
      speed.current = reducedMotion ? 0 : 16;
    }
    speed.current = MathUtils.damp(speed.current, reducedMotion ? 0 : 0.35, 4, delta);
    rolls.current.forEach((roll) => roll && (roll.rotation.y -= speed.current * delta));
  });
  return [-6.66, 6.66].map((x, i) => (
    <group key={x} position={[x, PANEL.y, PANEL.z - 0.25]} rotation={[0, 0, Math.PI / 2]}>
      <mesh
        ref={(mesh) => {
          rolls.current[i] = mesh;
        }}
      >
        <cylinderGeometry args={[0.95, 0.95, 0.4, 30]} />
        {/* a textura corre à volta: riscas ao comprido do rolo */}
        <meshStandardMaterial map={texture} map-rotation={Math.PI / 2} map-center={[0.5, 0.5]} roughness={0.5} />
      </mesh>
    </group>
  ));
}

export function Machine({ state, flashNo, reducedMotion }) {
  const link = useRef([]);
  const linkColor = useMemo(() => new Color(state === 'idle' ? C.bulbOff : C[state]), [state]);
  useFrame((_, delta) => {
    // o fio entre os painéis liga-se (combina) ou parte-se (não combina)
    const k = reducedMotion ? 1 : 1 - Math.exp(-14 * Math.min(delta, 0.1));
    link.current.forEach((bar, i) => {
      if (!bar) return;
      bar.rotation.z = MathUtils.lerp(bar.rotation.z, state === 'miss' ? (i ? 0.75 : -0.75) : 0, k);
      bar.children[0].material.color.lerp(linkColor, k);
    });
  });
  return (
    <group>
      <mesh position={[0, PANEL.y, PANEL.z - 0.62]}>
        <boxGeometry args={[13.1, 3.36, 0.7]} />
        <meshStandardMaterial color={C.cabinet} roughness={0.6} />
      </mesh>
      {[1, -1].map((side) => (
        <mesh key={side} position={[0, PANEL.y + side * 1.68, PANEL.z - 0.5]}>
          <boxGeometry args={[13.3, 0.13, 0.9]} />
          <meshStandardMaterial color={C.trim} roughness={0.4} metalness={0.2} />
        </mesh>
      ))}
      {[-4.6, 4.6].map((x) => (
        <mesh key={x} position={[x, 1.6, PANEL.z - 0.75]}>
          <cylinderGeometry args={[0.2, 0.3, 3.4, 16]} />
          <meshStandardMaterial color={C.cabinet} roughness={0.6} />
        </mesh>
      ))}
      {[-1, 1].map((side) => (
        <mesh key={side} position={[side * PANEL.x, PANEL.y, PANEL.z - 0.1]}>
          <planeGeometry args={[PANEL.width, PANEL.height]} />
          <meshBasicMaterial color={C.plinth} toneMapped={false} />
        </mesh>
      ))}
      {[-1, 1].map((side, i) => (
        <group
          key={side}
          position={[side * 0.95, PANEL.y, PANEL.z + 0.2]}
          ref={(bar) => {
            link.current[i] = bar;
          }}
        >
          <mesh position={[-side * 0.4, 0, 0]}>
            <boxGeometry args={[0.8, 0.22, 0.12]} />
            <meshBasicMaterial color={C.bulbOff} toneMapped={false} />
          </mesh>
        </group>
      ))}
      <Bulbs state={state} reducedMotion={reducedMotion} />
      <Rollers flashNo={flashNo} reducedMotion={reducedMotion} />
      <Lamp state={state} reducedMotion={reducedMotion} />
    </group>
  );
}
