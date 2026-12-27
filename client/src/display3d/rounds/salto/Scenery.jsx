import { useCallback, useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Billboard } from '@react-three/drei';
import { BackSide, Object3D, Vector3 } from 'three';
import { THEME } from '../../theme';
import { fitText, useCanvasTexture } from '../../useCanvasTexture';
import { EDGE_FLAG, SCALE_BOARD, formatSalto, RUNWAY, boardGrow, scaleTicks } from './model';

// Cenário d'O Salto: um desfiladeiro ao fim da tarde. Falésia à esquerda (x<0),
// plataforma de pedra ao longo de +X, mar de nevoeiro por cima do abismo.

const C = THEME.rounds.salto;
export const FAR_X = RUNWAY + 6; // onde começa a falésia do outro lado
const DEPTH = 9; // fundo do desfiladeiro (tapado por névoa)
const FOG_TOP = 0.5;

const hash = (n) => {
  const x = Math.sin(n * 127.1) * 43758.5453;
  return x - Math.floor(x);
};

// Céu em degradé + sol + luzes próprias (a ronda não usa o estúdio).
export function Sky() {
  const draw = useCallback((ctx, w, h) => {
    const gradient = ctx.createLinearGradient(0, 0, 0, h);
    gradient.addColorStop(0, C.skyTop);
    gradient.addColorStop(0.46, C.skyMid);
    gradient.addColorStop(0.62, C.horizon);
    gradient.addColorStop(1, C.haze);
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, w, h);
  }, []);
  const texture = useCanvasTexture(8, 256, draw);
  // o céu anda com a câmara: nos planos afastados não fica para lá do alcance dela
  const dome = useRef(null);
  useFrame(({ camera }) => dome.current?.position.copy(camera.position));
  return (
    <>
      <color attach="background" args={[C.horizon]} />
      <fog attach="fog" args={[C.haze, 34, 110]} />
      <hemisphereLight args={[C.lightSky, C.lightGround, 1.25]} />
      <directionalLight position={[-7, 11, 9]} intensity={2.1} color={C.sun} />
      {/* desenhado primeiro e sem escrever profundidade: tudo o resto pinta por cima */}
      <mesh ref={dome} renderOrder={-1}>
        <sphereGeometry args={[58, 24, 16]} />
        <meshBasicMaterial map={texture} side={BackSide} fog={false} toneMapped={false} depthWrite={false} />
      </mesh>
      <mesh position={[-48, 12, -18]} rotation={[0, Math.PI / 2, 0]}>
        <circleGeometry args={[6.5, 40]} />
        <meshBasicMaterial color={C.sun} fog={false} toneMapped={false} />
      </mesh>
    </>
  );
}

// Rocha: as duas falésias, a parede do fundo, mesas ao longe e a névoa do fundo.
export function Canyon({ width }) {
  const mesas = useMemo(
    () =>
      Array.from({ length: 9 }, (_, i) => ({
        x: -44 + i * 12 + hash(i) * 6,
        z: -24 - hash(i + 3) * 13,
        w: 5 + hash(i + 5) * 7,
        h: 7 + hash(i + 9) * 10,
      })),
    []
  );
  const half = width / 2;
  return (
    <group>
      {/* falésia de partida */}
      <mesh position={[-15, -DEPTH / 2 - 3, -2]}>
        <boxGeometry args={[30, DEPTH + 6, 46]} />
        <meshStandardMaterial color={C.rock} roughness={0.95} />
      </mesh>
      <mesh position={[-15, 0.03, -2]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[30, 46]} />
        <meshStandardMaterial color={C.rockTop} roughness={1} />
      </mesh>
      {/* risca de partida */}
      <mesh position={[-0.12, 0.05, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[0.24, width]} />
        <meshBasicMaterial color={C.line} toneMapped={false} />
      </mesh>
      {/* pedregulhos em cima da falésia, atrás das equipas */}
      {[[-4.5, -half - 2.5, 1.5], [-7, 1.5, 2.2], [-5.5, half + 3, 1.3], [-10, -4, 3]].map(([x, z, size], i) => (
        <mesh key={i} position={[x, size * 0.42, z]} rotation={[0, i * 1.3, 0]}>
          <dodecahedronGeometry args={[size, 0]} />
          <meshStandardMaterial color={C.rockDark} roughness={1} flatShading />
        </mesh>
      ))}
      {/* falésia de chegada (nunca se lá chega) */}
      <mesh position={[FAR_X + 15, -DEPTH / 2 - 3, -2]}>
        <boxGeometry args={[30, DEPTH + 6, 46]} />
        <meshStandardMaterial color={C.rock} roughness={0.95} />
      </mesh>
      <mesh position={[FAR_X + 15, 0.03, -2]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[30, 46]} />
        <meshStandardMaterial color={C.rockTop} roughness={1} />
      </mesh>
      {/* parede do fundo do desfiladeiro */}
      <mesh position={[FAR_X / 2, -DEPTH / 2 - 4.5, -half - 13]}>
        <boxGeometry args={[FAR_X + 4, DEPTH + 6, 6]} />
        <meshStandardMaterial color={C.rockDark} roughness={1} />
      </mesh>
      {/* névoa do fundo: quem cai desaparece aqui */}
      <mesh position={[FAR_X / 2, -DEPTH, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[FAR_X + 2, 60]} />
        <meshBasicMaterial color={C.abyss} fog={false} toneMapped={false} />
      </mesh>
      {mesas.map((mesa, i) => (
        <mesh key={i} position={[mesa.x, mesa.h / 2 - 6, mesa.z]}>
          <boxGeometry args={[mesa.w, mesa.h, mesa.w * 0.8]} />
          <meshStandardMaterial color={C.mesa} roughness={1} />
        </mesh>
      ))}
    </group>
  );
}

// A plataforma: laje de pedra de x=0 até `length`, com riscas de pista e de
// distância. `edge` acende a borda (só no reveal, quando o comprimento é a resposta).
export function Runway({ length, width, lanes, edge }) {
  const draw = useCallback(
    (ctx, w, h) => {
      ctx.fillStyle = C.runway;
      ctx.fillRect(0, 0, w, h);
      // marcas de distância: de 5 em 5 %, mais fortes de 25 em 25 %
      for (let i = 1; i < 20; i++) {
        const strong = i % 5 === 0;
        ctx.fillStyle = strong ? C.line : C.runwayMark;
        const thick = strong ? 10 : 4;
        ctx.fillRect((i / 20) * w - thick / 2, 0, thick, h);
      }
      // separadores de pista
      ctx.fillStyle = C.runwayMark;
      for (let i = 1; i < lanes; i++) ctx.fillRect(0, (i / lanes) * h - 2, w, 4);
    },
    [lanes]
  );
  const texture = useCanvasTexture(2048, 256, draw);
  useEffect(() => {
    texture.repeat.set(Math.max(0.001, length / RUNWAY), 1);
  }, [texture, length]);

  if (length <= 0.01) return null;
  const pillars = [0, 1, 2, 3].map((i) => 2.6 + i * 5.6).filter((x) => x + 0.6 <= length);
  return (
    <group>
      <mesh position={[length / 2, -0.3, 0]}>
        <boxGeometry args={[length, 0.6, width]} />
        <meshStandardMaterial color={C.runwaySide} roughness={0.9} />
      </mesh>
      <mesh position={[length / 2, 0.012, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[length, width]} />
        <meshStandardMaterial map={texture} roughness={0.85} />
      </mesh>
      {pillars.map((x) => (
        <mesh key={x} position={[x, -0.6 - DEPTH / 2, 0]}>
          <boxGeometry args={[1, DEPTH, width * 0.55]} />
          <meshStandardMaterial color={C.runwaySide} roughness={1} />
        </mesh>
      ))}
      {edge && (
        <mesh position={[length - 0.11, 0.03, 0]}>
          <boxGeometry args={[0.22, 0.06, width]} />
          <meshBasicMaterial color={C.edge} toneMapped={false} />
        </mesh>
      )}
    </group>
  );
}

const spot = new Vector3();
const HUD_BOTTOM = 0.54; // por baixo da barra da pergunta, mesmo com três linhas (NDC)

// Placa com um valor da escala (ou a resposta), sempre virada para a câmara.
function ValueBoard({ text, tone = 'scale', width = SCALE_BOARD.width }) {
  const draw = useCallback(
    (ctx, w, h) => {
      ctx.fillStyle = tone === 'answer' ? C.edge : C.boardText;
      ctx.beginPath();
      ctx.roundRect(6, 6, w - 12, h - 12, 34);
      ctx.fill();
      ctx.lineWidth = 8;
      ctx.strokeStyle = tone === 'answer' ? C.boardText : C.line;
      ctx.stroke();
      ctx.fillStyle = C.board;
      fitText(ctx, text, { x: w / 2, y: h * 0.55, maxWidth: w - 56, size: 92 });
    },
    [text, tone]
  );
  const texture = useCanvasTexture(512, 160, draw);
  const board = useRef(null);
  useFrame(({ camera, size }) => {
    const { current: mesh } = board;
    if (!mesh) return;
    mesh.getWorldPosition(spot);
    const grow = boardGrow(camera.position.distanceTo(spot));
    mesh.scale.setScalar(grow);
    // some em vez de aparecer cortada na borda do ecrã ou por baixo da pergunta
    const halfY = (grow * width * 80 * camera.projectionMatrix.elements[5]) / (512 * camera.position.distanceTo(spot));
    const halfX = (halfY * 512 * size.height) / (160 * size.width);
    spot.project(camera);
    const room = Math.min(1 - halfX - Math.abs(spot.x), HUD_BOTTOM - halfY - spot.y);
    mesh.material.opacity = tone === 'answer' ? 1 : Math.min(1, Math.max(0, room * 25));
  });
  return (
    <Billboard>
      <mesh ref={board}>
        <planeGeometry args={[width, (width * 160) / 512]} />
        <meshBasicMaterial map={texture} transparent toneMapped={false} fog={false} />
      </mesh>
    </Billboard>
  );
}

// Postes da escala atrás da plataforma: min, 25 %, 50 %, 75 %, max.
export function ScalePosts({ min, max, step, unit, z }) {
  return scaleTicks(min, max, step).map(({ k, value }) => (
    <group key={k} position={[k * RUNWAY, 0, z]}>
      <mesh position={[0, -2.6, 0]}>
        <cylinderGeometry args={[0.07, 0.07, 12, 8]} />
        <meshStandardMaterial color={C.post} roughness={0.7} />
      </mesh>
      <group position={[0, SCALE_BOARD.y, 0]}>
        <ValueBoard text={formatSalto(value, unit)} />
      </group>
    </group>
  ));
}

// Placa com a resposta certa, espetada no abismo logo a seguir à borda.
export function EdgeFlag({ x, z, text }) {
  return (
    <group position={[x, 0, z]}>
      <mesh position={[0, EDGE_FLAG.y - 5.1, 0]}>
        <cylinderGeometry args={[0.06, 0.06, 9.6, 8]} />
        <meshStandardMaterial color={C.edge} roughness={0.5} />
      </mesh>
      <group position={[0, EDGE_FLAG.y, 0]}>
        <ValueBoard text={text} tone="answer" width={EDGE_FLAG.width} />
      </group>
    </group>
  );
}

// Mar de nevoeiro: um bloco opaco (esconde a plataforma e o abismo) com tufos
// por cima. `frontOf()` devolve o x da frente em cada frame.
const PUFFS = 54;
const EDGE_PUFFS = 14;

export function FogSea({ frontOf, width, reducedMotion }) {
  const block = useRef(null);
  const puffs = useRef(null);
  const dummy = useMemo(() => new Object3D(), []);
  const span = width + 16;

  useFrame(({ clock }) => {
    const front = Math.min(frontOf(), FAR_X - 0.5);
    const length = FAR_X - front;
    if (block.current) {
      block.current.position.x = front + length / 2;
      block.current.scale.x = length;
    }
    if (!puffs.current) return;
    const time = reducedMotion ? 0 : clock.elapsedTime;
    for (let i = 0; i < PUFFS; i++) {
      const onEdge = i < EDGE_PUFFS;
      const size = 1.1 + hash(i + 3) * 1.2;
      // os da frente acompanham-na; os outros têm lugar fixo e somem quando ela passa
      const x = onEdge ? front + 0.25 + hash(i + 17) * 0.9 : 1.2 + hash(i + 41) * (FAR_X - 2.4);
      const z = onEdge ? ((i + 0.5) / EDGE_PUFFS - 0.5) * span : (hash(i + 29) - 0.5) * span;
      const gone = !onEdge && x < front + 1.1;
      dummy.position.set(x, FOG_TOP - 0.28 + Math.sin(time * 0.5 + i * 1.7) * 0.07, z);
      dummy.scale.set(gone ? 0 : size * 1.5, gone ? 0 : size * 0.42, gone ? 0 : size * 1.25);
      dummy.updateMatrix();
      puffs.current.setMatrixAt(i, dummy.matrix);
    }
    puffs.current.instanceMatrix.needsUpdate = true;
  });

  return (
    <group>
      <mesh ref={block} position={[0, (FOG_TOP - DEPTH) / 2, 0]} scale={[1, FOG_TOP + DEPTH, span]}>
        <boxGeometry args={[1, 1, 1]} />
        <meshBasicMaterial color={C.fog} fog={false} toneMapped={false} />
      </mesh>
      <instancedMesh ref={puffs} args={[undefined, undefined, PUFFS]} frustumCulled={false}>
        <sphereGeometry args={[0.6, 12, 8]} />
        <meshStandardMaterial color={C.fogPuff} emissive={C.fog} emissiveIntensity={0.55} roughness={1} fog={false} />
      </instancedMesh>
    </group>
  );
}
