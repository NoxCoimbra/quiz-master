import { useCallback, useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Color, MathUtils, Object3D } from 'three';
import { displayEvent } from '../../../net/socket';
import { THEME } from '../../theme';
import { useCanvasTexture } from '../../useCanvasTexture';
import { stageElapsedMs } from '../motion';
import { LEVER_X, SPIN_DONE_MS, TOWER, WHEEL, restAngle, spinAngle } from './layout';

const COLORS = THEME.rounds.wheel;
const BULBS = 30;
const ICONS = {
  x2: '×2', stealFromLeader: '👑', lightning: '⚡', swapRandom: '🔄', rain: '💰',
  chooseCategory: '🎯', secondChance: '✌️', tax: '🧾', allLoseUnlessCorrect: '💥', giftToLast: '🎁',
};

function paintFace(ctx, size, effects, winner) {
  const c = size / 2;
  const seg = (Math.PI * 2) / effects.length;
  const tints = { roxo: 0, amarelo: 0 };
  effects.forEach((effect, i) => {
    const family = effect.color === 'roxo' ? 'roxo' : 'amarelo';
    const start = i * seg - Math.PI / 2;
    ctx.fillStyle = COLORS[tints[family]++ % 2 ? `${family}Alt` : family];
    ctx.beginPath();
    ctx.moveTo(c, c);
    ctx.arc(c, c, c - 6, start, start + seg);
    ctx.closePath();
    ctx.fill();
    ctx.lineWidth = 7;
    ctx.strokeStyle = COLORS.line;
    ctx.stroke();

    ctx.save();
    ctx.translate(c, c);
    ctx.rotate((i + 0.5) * seg);
    ctx.fillStyle = COLORS[`${family}Text`];
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    // rótulo em 1–3 linhas, a mais larga junto ao aro
    const lines = [''];
    for (const word of effect.label.split(' ')) {
      const joined = `${lines[lines.length - 1]} ${word}`.trim();
      if (joined.length <= 9 || !lines[lines.length - 1]) lines[lines.length - 1] = joined;
      else lines.push(word);
    }
    lines.forEach((line, k) => {
      const radius = c * 0.86 - k * 58;
      const maxWidth = 2 * (radius - 26) * Math.tan(seg / 2) - 26;
      let px = 60;
      do {
        ctx.font = `900 ${px}px "Nunito", system-ui, sans-serif`;
        px -= 2;
      } while (ctx.measureText(line).width > maxWidth && px > 22);
      ctx.fillText(line, 0, -radius);
    });
    ctx.font = '76px "Titan One", system-ui, sans-serif';
    ctx.fillText(ICONS[effect.id] || '★', 0, -c * 0.4);
    ctx.restore();
  });
  if (winner >= 0) {
    // fatia vencedora: o resto escurece
    ctx.fillStyle = 'rgba(8,28,40,0.62)';
    ctx.beginPath();
    ctx.moveTo(c, c);
    ctx.arc(c, c, c - 3, (winner + 1) * seg - Math.PI / 2, winner * seg - Math.PI / 2 + Math.PI * 2);
    ctx.closePath();
    ctx.fill();
  }
}

// A roda. O resultado vem do servidor (resultEffectId); a posição é função do
// tempo da fase, por isso uma TV que religa a meio apanha o giro onde ele vai.
function Face({ round, effects, effectId, mode, highlight, reducedMotion }) {
  const disc = useRef(null);
  const flapper = useRef(null);
  const angle = useRef(null);
  const reported = useRef(null);
  const furthest = useRef({ phaseId: null, ms: 0 });
  const index = Math.max(0, effects.findIndex((effect) => effect.id === effectId));
  const facesKey = JSON.stringify(effects);
  const winner = highlight ? index : -1;
  const draw = useCallback((ctx, size) => paintFace(ctx, size, JSON.parse(facesKey), winner), [facesKey, winner]);
  const texture = useCanvasTexture(1024, 1024, draw);

  useFrame(({ clock }, rawDelta) => {
    if (!disc.current || !effects.length) return;
    const count = effects.length;
    const rest = restAngle(index, count);
    let goal = Math.sin(clock.elapsedTime * 0.9) * (reducedMotion ? 0 : 0.05);
    if (mode === 'spinning') {
      const seen = furthest.current;
      if (seen.phaseId !== round.phaseId) Object.assign(seen, { phaseId: round.phaseId, ms: 0 });
      seen.ms = Math.max(seen.ms, stageElapsedMs(round)); // depois de uma pausa o prazo anda para trás, a roda não
      goal = reducedMotion ? (seen.ms >= SPIN_DONE_MS - 400 ? rest : 0) : spinAngle(index, count, seen.ms);
      angle.current = goal;
      if (seen.ms >= SPIN_DONE_MS && reported.current !== round.phaseId) {
        reported.current = round.phaseId;
        displayEvent('wheelDone');
      }
    } else {
      if (mode === 'landed') goal = rest;
      // só anda pelo caminho mais curto entre a posição atual e a de repouso
      const from = angle.current ?? goal;
      const gap = MathUtils.euclideanModulo(goal - from + Math.PI, Math.PI * 2) - Math.PI;
      angle.current = from + gap * (reducedMotion ? 1 : 1 - Math.exp(-3 * Math.min(rawDelta, 0.1)));
    }
    disc.current.rotation.z = -angle.current;
    // a lingueta bate em cada separador, cada vez mais devagar
    const notch = MathUtils.euclideanModulo((angle.current / (Math.PI * 2)) * count, 1);
    if (flapper.current) flapper.current.rotation.z = mode === 'spinning' && !reducedMotion ? 0.45 * (1 - notch) ** 3 : 0;
  });

  return (
    <group>
      <mesh rotation={[Math.PI / 2, 0, 0]} position={[0, 0, -0.14]}>
        <cylinderGeometry args={[WHEEL.radius + 0.22, WHEEL.radius + 0.22, 0.2, 64]} />
        <meshStandardMaterial color={COLORS.hub} roughness={0.45} />
      </mesh>
      <group ref={disc}>
        <mesh>
          <circleGeometry args={[WHEEL.radius, 72]} />
          <meshBasicMaterial map={texture} toneMapped={false} />
        </mesh>
        <mesh rotation={[Math.PI / 2, 0, 0]} position={[0, 0, 0.1]}>
          <cylinderGeometry args={[0.36, 0.44, 0.24, 24]} />
          <meshStandardMaterial color={COLORS.hub} roughness={0.35} metalness={0.2} />
        </mesh>
        <mesh position={[0, 0, 0.23]}>
          <boxGeometry args={[0.5, 0.1, 0.06]} />
          <meshStandardMaterial color={COLORS.line} roughness={0.4} />
        </mesh>
      </group>
      <group ref={flapper} position={[0, WHEEL.radius + 0.36, 0.22]}>
        <mesh position={[0, -0.2, 0]} rotation={[Math.PI, 0, 0]}>
          <coneGeometry args={[0.24, 0.62, 4]} />
          <meshBasicMaterial color={COLORS.line} toneMapped={false} />
        </mesh>
        <mesh position={[0, 0.06, 0.06]}>
          <sphereGeometry args={[0.18, 16, 12]} />
          <meshStandardMaterial color={COLORS.pointer} roughness={0.4} />
        </mesh>
      </group>
    </group>
  );
}

// Lâmpadas do aro: correm enquanto gira, piscam todas quando pára.
function Bulbs({ mode, reducedMotion }) {
  const mesh = useRef(null);
  const colors = useMemo(() => ({ on: new Color(COLORS.bulbOn), off: new Color(COLORS.bulbOff) }), []);
  useEffect(() => {
    const dummy = new Object3D();
    for (let i = 0; i < BULBS; i++) {
      const a = (i / BULBS) * Math.PI * 2;
      dummy.position.set(Math.cos(a) * (WHEEL.radius + 0.11), Math.sin(a) * (WHEEL.radius + 0.11), 0);
      dummy.updateMatrix();
      mesh.current.setMatrixAt(i, dummy.matrix);
    }
    mesh.current.instanceMatrix.needsUpdate = true;
  }, []);
  useFrame(({ clock }) => {
    const step = reducedMotion ? 0 : Math.floor(clock.elapsedTime * (mode === 'spinning' ? 14 : 4));
    for (let i = 0; i < BULBS; i++) {
      const on = mode === 'landed' ? reducedMotion || step % 2 === 0 : (i + step) % 3 === 0;
      mesh.current.setColorAt(i, on ? colors.on : colors.off);
    }
    mesh.current.instanceColor.needsUpdate = true;
  });
  return (
    <instancedMesh ref={mesh} args={[undefined, undefined, BULBS]} frustumCulled={false}>
      <sphereGeometry args={[0.085, 10, 8]} />
      <meshBasicMaterial toneMapped={false} />
    </instancedMesh>
  );
}

function Lever({ pulled, reducedMotion }) {
  const arm = useRef(null);
  useFrame((_, rawDelta) => {
    if (!arm.current) return;
    // tomba para o lado de quem a puxa, com os braços dele (PullLever: 0,5 s de esforço)
    const goal = pulled ? -1.5 : -0.2;
    const { rotation } = arm.current;
    const step = Math.min(rawDelta, 0.1) * (pulled ? 3.2 : 1.6);
    rotation.z = reducedMotion ? goal : rotation.z + MathUtils.clamp(goal - rotation.z, -step, step);
  });
  return (
    <group position={[LEVER_X, TOWER.y + 0.28, WHEEL.z + 0.35]}>
      <mesh rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[0.26, 0.26, 0.3, 20]} />
        <meshStandardMaterial color={COLORS.metal} roughness={0.4} metalness={0.3} />
      </mesh>
      <group ref={arm} rotation={[0, 0, -0.2]}>
        <mesh position={[0, 0.6, 0]}>
          <cylinderGeometry args={[0.07, 0.07, 1.2, 10]} />
          <meshStandardMaterial color={COLORS.metal} roughness={0.35} metalness={0.4} />
        </mesh>
        <mesh position={[0, 1.28, 0]}>
          <sphereGeometry args={[0.22, 20, 16]} />
          <meshStandardMaterial color={COLORS.pointer} roughness={0.3} emissive={COLORS.pointer} emissiveIntensity={0.25} />
        </mesh>
      </group>
    </group>
  );
}

// O móvel: a roda está montada numa consola de madeira, com a torre de quem
// gira ao lado (à altura da alavanca).
// `active`: estamos na fase da roda (alavanca em baixo, fatia vencedora acesa).
export function Machine({ round, effects, effectId, mode, active, reducedMotion }) {
  const box = { width: 5.9, height: 5.9 };
  return (
    <group>
      <group position={[0, WHEEL.y, WHEEL.z]}>
        <mesh position={[0, -0.2, -0.75]}>
          <boxGeometry args={[box.width, box.height, 0.9]} />
          <meshStandardMaterial color={COLORS.cabinet} roughness={0.6} />
        </mesh>
        <mesh position={[0, -0.2, -0.29]}>
          <planeGeometry args={[box.width - 0.4, box.height - 0.4]} />
          <meshStandardMaterial color={COLORS.inset} roughness={0.7} />
        </mesh>
        <Face round={round} effects={effects} effectId={effectId} mode={mode} highlight={active && mode === 'landed'} reducedMotion={reducedMotion} />
        <Bulbs mode={mode} reducedMotion={reducedMotion} />
      </group>
      {[-2.3, 2.3].map((x) => (
        <mesh key={x} position={[x, 0.45, WHEEL.z - 0.75]}>
          <cylinderGeometry args={[0.16, 0.08, 0.95, 12]} />
          <meshStandardMaterial color={COLORS.trim} roughness={0.5} />
        </mesh>
      ))}
      <Lever pulled={active && mode !== 'idle'} reducedMotion={reducedMotion} />
      <mesh position={[TOWER.x - 0.35, TOWER.y / 2, TOWER.z]}>
        <boxGeometry args={[2.1, TOWER.y, 1.3]} />
        <meshStandardMaterial color={COLORS.tower} roughness={0.6} />
      </mesh>
      {[0.35, 1.03, 1.71].map((y) => (
        <mesh key={y} position={[TOWER.x - 0.35, y, TOWER.z + 0.66]}>
          <planeGeometry args={[2.1, 0.22]} />
          <meshBasicMaterial color={COLORS.trim} toneMapped={false} />
        </mesh>
      ))}
    </group>
  );
}
