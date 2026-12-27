import { useCallback, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Billboard } from '@react-three/drei';
import { AdditiveBlending, Color, DoubleSide, Object3D } from 'three';
import { fitText, useCanvasTexture } from '../useCanvasTexture';
import { stageNow } from '../../state/stageClock';
import { clamp01 } from './shared';

// Efeitos partilhados pelos palcos da Bomba, do Reflexo e da Contagem Final.

/* eslint-disable react-refresh/only-export-components */
// Segundos desde uma hora do servidor (null = ainda não aconteceu).
export const secondsSince = (at) => (at ? Math.max(0, (stageNow() - at) / 1000) : null);

const hash = (n) => {
  const x = Math.sin(n * 91.7) * 43758.5453;
  return x - Math.floor(x);
};

// Nuvem de bolas (fumo, farinha, salpicos): UMA malha instanciada, e cada bola
// é função do tempo `seconds()` desde o rebentamento (null = escondida).
export function Burst({ seconds, colors, count = 18, spread = 1.4, rise = 1, size = 0.4, life = 1.6, gravity = 0 }) {
  const mesh = useRef(null);
  const painted = useRef(null);
  const dummy = useMemo(() => new Object3D(), []);

  useFrame(() => {
    if (!mesh.current) return;
    if (painted.current !== colors) {
      painted.current = colors;
      for (let i = 0; i < count; i++) mesh.current.setColorAt(i, new Color(colors[i % colors.length]));
      mesh.current.instanceColor.needsUpdate = true;
    }
    const time = seconds();
    mesh.current.visible = time !== null && time < life;
    if (!mesh.current.visible) return;
    for (let i = 0; i < count; i++) {
      const u = clamp01(time / (life * (0.6 + hash(i) * 0.4)));
      const out = (1 - (1 - u) ** 3) * spread * (0.45 + hash(i + 11) * 0.55);
      const angle = (i / count) * Math.PI * 2 + hash(i + 5);
      const tilt = hash(i + 23) * 1.2;
      dummy.position.set(
        Math.cos(angle) * Math.cos(tilt) * out,
        Math.sin(tilt) * out + rise * u * (0.5 + hash(i + 3)) - gravity * time * time,
        Math.sin(angle) * Math.cos(tilt) * out
      );
      dummy.scale.setScalar(Math.max(0.0001, size * (0.6 + hash(i + 31) * 0.8) * Math.sin(Math.min(1, u * 1.15 + 0.12) * Math.PI) ** 0.7));
      dummy.updateMatrix();
      mesh.current.setMatrixAt(i, dummy.matrix);
    }
    mesh.current.instanceMatrix.needsUpdate = true;
  });

  return (
    <instancedMesh ref={mesh} args={[undefined, undefined, count]} frustumCulled={false} visible={false}>
      <icosahedronGeometry args={[1, 2]} />
      <meshStandardMaterial roughness={1} />
    </instancedMesh>
  );
}

// Texto curto que salta por cima de uma personagem (+15, −40…). Monta-se com key
// nova por acontecimento; sobe e fica até ser desmontado.
export function PopText({ text, color, y = 2.3, width = 1.5, reducedMotion }) {
  const group = useRef(null);
  const born = useRef(null);
  const draw = useCallback(
    (ctx, w, h) => {
      ctx.lineJoin = 'round';
      ctx.lineWidth = 26;
      ctx.strokeStyle = '#ffffff';
      ctx.fillStyle = color;
      ctx.font = '120px "Titan One", system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.strokeText(text, w / 2, h * 0.54, w - 50);
      fitText(ctx, text, { x: w / 2, y: h * 0.54, maxWidth: w - 50, size: 120 });
    },
    [text, color]
  );
  const texture = useCanvasTexture(384, 192, draw);
  useFrame(({ clock }) => {
    if (!group.current) return;
    born.current ??= clock.elapsedTime;
    const u = reducedMotion ? 1 : clamp01((clock.elapsedTime - born.current) / 0.45);
    group.current.position.y = y - 0.5 * (1 - u) ** 2;
    group.current.scale.setScalar(Math.max(0.01, u < 1 ? 1.25 * Math.sin((u * Math.PI) / 1.7) : 1));
  });
  return (
    <group ref={group} position={[0, y, 0.5]}>
      <Billboard>
        <mesh renderOrder={5}>
          <planeGeometry args={[width, width / 2]} />
          <meshBasicMaterial map={texture} transparent toneMapped={false} depthWrite={false} fog={false} />
        </mesh>
      </Billboard>
    </group>
  );
}

// Foco vindo do teto: cone aditivo + poça de luz no chão do grupo pai.
export function Beam({ color, radius = 0.95, height = 7, opacity = 0.3, floor = 0.03 }) {
  const draw = useCallback((ctx, w, h) => {
    const gradient = ctx.createLinearGradient(0, 0, 0, h);
    gradient.addColorStop(0, 'rgba(255,255,255,0.75)');
    gradient.addColorStop(1, 'rgba(255,255,255,0.18)');
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, w, h);
  }, []);
  const texture = useCanvasTexture(4, 64, draw);
  return (
    <group>
      <mesh position={[0, height / 2 + floor, 0]}>
        <cylinderGeometry args={[radius * 0.25, radius, height, 28, 1, true]} />
        <meshBasicMaterial map={texture} color={color} transparent opacity={opacity} blending={AdditiveBlending} depthWrite={false} side={DoubleSide} toneMapped={false} />
      </mesh>
      <mesh position={[0, floor, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[radius, 32]} />
        <meshBasicMaterial color={color} transparent opacity={opacity * 1.6} blending={AdditiveBlending} depthWrite={false} toneMapped={false} />
      </mesh>
    </group>
  );
}

// Chapa com o nome da equipa (e uma linha grande opcional), para a frente do
// lugar dela: ao contrário de uma etiqueta por cima, nunca tapa quem está atrás.
export function Plate({ name, color, big = null, note = null, dimmed = false, width = 1.4, height = big === null ? 0.4 : 0.82 }) {
  const ratio = 256 / width;
  const canvasH = Math.round((height * ratio) / 2) * 2;
  const draw = useCallback(
    (ctx, w, h) => {
      ctx.fillStyle = dimmed ? '#3a4448' : color;
      ctx.beginPath();
      ctx.roundRect(6, 6, w - 12, h - 12, 36);
      ctx.fill();
      ctx.lineWidth = 9;
      ctx.strokeStyle = note ? '#ffffff' : 'rgba(255,255,255,0.75)';
      ctx.stroke();
      ctx.fillStyle = dimmed ? '#a9b6ba' : '#ffffff';
      ctx.shadowColor = 'rgba(0,0,0,0.6)';
      ctx.shadowBlur = 8;
      fitText(ctx, name, { x: w / 2, y: big === null ? h * 0.53 : h * (note ? 0.21 : 0.25), maxWidth: w - 48, size: 76, font: '"Nunito"', weight: '900' });
      if (big !== null) fitText(ctx, big, { x: w / 2, y: h * (note ? 0.53 : 0.68), maxWidth: w - 60, size: note ? 104 : 150 });
      if (note) {
        ctx.shadowBlur = 0;
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(6, h * 0.73, w - 12, h * 0.23);
        ctx.fillStyle = '#12212a';
        fitText(ctx, note, { x: w / 2, y: h * 0.85, maxWidth: w - 60, size: 58, font: '"Nunito"', weight: '900' });
      }
    },
    [name, color, big, note, dimmed]
  );
  const texture = useCanvasTexture(512, canvasH * 2, draw);
  return (
    <mesh>
      <planeGeometry args={[width, height]} />
      <meshBasicMaterial map={texture} transparent toneMapped={false} fog={false} />
    </mesh>
  );
}
