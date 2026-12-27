import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { MathUtils, Vector3 } from 'three';
import { HOST_POSITION, podiumHalfWidth, podiumSlot } from './layout';

// Cada plano diz QUE caixa do cenário enquadrar (centro + largura/altura) e EM
// QUE zona do ecrã ela deve cair (frações 0–1 a partir do canto superior
// esquerdo). A distância sai das contas → o HUD nunca tapa o que interessa,
// com 1 ou 8 equipas e em qualquer proporção de TV.
const FULL = { x0: 0, x1: 1, y0: 0, y1: 1 };

function shotBox(shot, count) {
  const all = podiumHalfWidth(count) * 2;
  // os pódios das pontas estão mais perto da câmara → parecem mais largos
  const depth = count ? podiumSlot(0, count).position[2] + 0.35 : 0;
  const host = { center: [HOST_POSITION[0], 1.5, HOST_POSITION[2]], width: 2.6, height: 3 };
  switch (shot) {
    case 'lobby':
      return { center: [0, 2.4, 0], width: Math.max(8, all), depth, height: 6, elevation: 0.08, region: { x0: 0.36, x1: 0.99, y0: 0.06, y1: 0.97 } };
    case 'host':
      return { ...host, elevation: 0.02, azimuth: -0.12, region: { x0: 0.02, x1: 0.42, y0: 0.1, y1: 0.97 } };
    case 'fallback':
      return { ...host, elevation: 0.02, azimuth: -0.1, width: 1.9, height: 3, region: { x0: 0, x1: 0.16, y0: 0.2, y1: 0.95 } };
    case 'countdown': // equipas em baixo, o número grande no céu do cenário
      return { center: [0, 1.5, 0], width: all, depth, height: 3.2, elevation: 0.05, region: { x0: 0.02, x1: 0.98, y0: 0.56, y1: 0.985 } };
    case 'question':
      return { center: [0, 1.5, 0], width: all, depth, height: 3.1, elevation: 0.08, region: { x0: 0.02, x1: 0.98, y0: 0.27, y1: 0.69 } };
    case 'questionStakes': // com os cofres pendurados por cima das cabeças
      return { center: [0, 2.15, 0], width: all, depth, height: 4.35, elevation: 0.05, region: { x0: 0.02, x1: 0.98, y0: 0.255, y1: 0.77 } };
    case 'questionMedia':
      return { center: [0, 1.35, 0], width: all, depth, height: 2.8, elevation: 0.08, region: { x0: 0.02, x1: 0.98, y0: 0.7, y1: 0.99 } };
    default: // wide
      return { center: [0, 2.4, 0], width: all + 1, depth, height: 6, elevation: 0.1, region: FULL };
  }
}

export function CameraRig({ shot, count, reducedMotion }) {
  const rig = useRef(null);

  useFrame((state, rawDelta) => {
    const { camera, size, clock } = state;
    const delta = Math.min(rawDelta, 0.2);
    // um palco de ronda pode trazer a sua própria caixa em vez de um nome
    const box = typeof shot === 'object' ? shot : shotBox(shot, count);
    const { x0, x1, y0, y1 } = box.region;

    const tan = Math.tan(MathUtils.degToRad(camera.fov / 2));
    const aspect = size.width / Math.max(1, size.height);
    const distance = Math.max(
      box.width / (2 * tan * aspect * (x1 - x0)) + (box.depth || 0),
      box.height / (2 * tan * (y1 - y0))
    );

    // deriva lenta de grua, desligada com prefers-reduced-motion
    const time = clock.elapsedTime;
    const drift = reducedMotion ? 0 : 1;
    const azimuth = (box.azimuth || 0) + Math.sin(time * 0.17) * 0.035 * drift;
    const elevation = box.elevation + Math.sin(time * 0.23) * 0.012 * drift;
    const sweepX = (box.sweep || 0) * Math.sin(time * 0.35) * drift;

    const goal = {
      target: new Vector3(box.center[0] + sweepX, box.center[1], box.center[2]),
      azimuth,
      elevation,
      distance: distance * (1 + Math.sin(time * 0.13) * 0.012 * drift),
      offsetX: (x0 + x1) / 2 - 0.5,
      offsetY: (y0 + y1) / 2 - 0.5,
    };

    // 1.º frame (atrás da cortina): já no enquadramento, um pouco recuada, para
    // o palco abrir com a grua a chegar. Movimento reduzido: sempre corte seco.
    if (reducedMotion) rig.current = goal;
    else if (!rig.current) rig.current = { ...goal, target: goal.target.clone(), distance: goal.distance * 1.22, elevation: goal.elevation + 0.05 };
    const now = rig.current;
    if (now !== goal) {
      const k = 1 - Math.exp(-2.6 * delta);
      now.target.lerp(goal.target, k);
      for (const key of ['azimuth', 'elevation', 'distance', 'offsetX', 'offsetY']) {
        now[key] = MathUtils.lerp(now[key], goal[key], k);
      }
    }

    const flat = Math.cos(now.elevation) * now.distance;
    camera.position.set(
      now.target.x + Math.sin(now.azimuth) * flat,
      Math.max(0.4, now.target.y + Math.sin(now.elevation) * now.distance),
      now.target.z + Math.cos(now.azimuth) * flat
    );
    camera.lookAt(now.target);
    camera.setViewOffset(
      size.width, size.height,
      -now.offsetX * size.width, -now.offsetY * size.height,
      size.width, size.height
    );
  });

  return null;
}
