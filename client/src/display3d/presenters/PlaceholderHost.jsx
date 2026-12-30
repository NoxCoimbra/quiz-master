import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { MathUtils, Vector3 } from 'three';
import { soundManager } from '../../sound/SoundManager';

// Apresentador provisório, só com primitivas: cabeça em ovo, casaco coral e
// laço. Uma pose por humor (ângulos em radianos) e tudo é interpolado até ela.
// arm = [abrir para fora, levantar para a frente, dobrar o cotovelo]
const POSES = {
  idle: { left: [0.18, 0.1, 0.5], right: [0.18, 0.1, 0.5], brow: 0, tilt: 0, nod: 0, bob: 0.02, smile: 0.7 },
  intro: { left: [1.1, 0.5, 0.7], right: [1.1, 0.5, 0.7], brow: 0.05, tilt: 0.05, nod: -0.05, bob: 0.05, smile: 1 },
  asking: { left: [0.15, 0.2, 1.5], right: [0.5, 1.1, 0.6], brow: 0.04, tilt: 0.08, nod: 0, bob: 0.03, smile: 0.6 },
  thinking: { left: [0.1, 0.55, 1.5], right: [0.1, 0.9, 2.1], brow: -0.02, tilt: 0.2, nod: -0.08, bob: 0.015, smile: 0.3 },
  correct: { left: [0.4, 0.6, 1.2], right: [0.5, 2.6, 0.2], brow: 0.07, tilt: -0.08, nod: -0.1, bob: 0.09, smile: 1.1 },
  wrong: { left: [0.6, 0.3, 1.5], right: [0.6, 0.3, 1.5], brow: -0.05, tilt: -0.2, nod: 0.2, bob: 0.01, smile: -0.7 },
  celebrate: { left: [0.1, 0.9, 1.1], right: [0.1, 0.9, 1.1], brow: 0.08, tilt: 0, nod: -0.05, bob: 0.03, smile: 1.2 },
  taunt: { left: [0.75, 0, 1.7], right: [0.3, 1.2, 0.9], brow: 0.05, tilt: 0.16, nod: 0.04, bob: 0.03, smile: 0.9 },
};
// humores em que os braços gesticulam ao falar / abanam
const WAVING = { intro: 0.12, asking: 0.1, correct: 0.25, celebrate: 0.35, taunt: 0.12 };

const SKIN = '#7fd6c2';
const JACKET = '#ff7a45';
const TROUSERS = '#2a1a57';
const SHIRT = '#fff4e6';
const TIE = '#f9ca24';

function Arm({ side, armRef, elbowRef }) {
  return (
    <group ref={armRef} position={[0.4 * side, 1.28, 0]}>
      <mesh position={[0, -0.17, 0]}>
        <capsuleGeometry args={[0.095, 0.26, 4, 10]} />
        <meshStandardMaterial color={JACKET} roughness={0.6} />
      </mesh>
      <group ref={elbowRef} position={[0, -0.36, 0]}>
        <mesh position={[0, -0.13, 0]}>
          <capsuleGeometry args={[0.085, 0.2, 4, 10]} />
          <meshStandardMaterial color={JACKET} roughness={0.6} />
        </mesh>
        <mesh position={[0, -0.33, 0]}>
          <sphereGeometry args={[0.115, 14, 12]} />
          <meshStandardMaterial color={SKIN} roughness={0.5} />
        </mesh>
      </group>
    </group>
  );
}

export function PlaceholderHost({ mood = 'idle', talking = false, motion = null }) {
  const root = useRef(null);
  const body = useRef(null);
  const head = useRef(null);
  const mouth = useRef(null);
  const smile = useRef(null);
  const lids = useRef(null);
  const brows = useRef(null);
  const leftArm = useRef(null);
  const leftElbow = useRef(null);
  const rightArm = useRef(null);
  const rightElbow = useRef(null);
  const scratch = useMemo(() => ({ target: new Vector3() }), []);

  useFrame(({ clock }, rawDelta) => {
    if (!root.current || !head.current) return;
    const time = clock.elapsedTime;
    const { look: lookAt = null, speed = 0 } = motion?.current || {};
    const pose = POSES[mood] || POSES.idle;
    const k = 1 - Math.exp(-7 * Math.min(rawDelta, 0.1));
    const to = (object, key, value) => {
      object[key] = MathUtils.lerp(object[key], value, k);
    };

    // respiração + saltinhos
    const lively = mood === 'correct';
    const beat = lively ? Math.abs(Math.sin(time * 6)) : (Math.sin(time * 1.9) + 1) / 2;
    // sem pernas articuladas: a andar, dá só o balanço dos passos
    to(body.current.position, 'y', speed ? Math.abs(Math.sin(time * 7)) * 0.05 : beat * pose.bob);
    const breath = 1 + Math.sin(time * 1.9) * 0.012;
    body.current.scale.set(breath, 1, breath);

    // cabeça: segue lookAt (limitada) ou vagueia pelo público
    let yaw = Math.sin(time * 0.5) * 0.18;
    if (lookAt) {
      scratch.target.set(...lookAt);
      root.current.worldToLocal(scratch.target);
      yaw = MathUtils.clamp(Math.atan2(scratch.target.x, scratch.target.z), -1, 1);
    }
    to(head.current.rotation, 'y', yaw);
    to(head.current.rotation, 'z', pose.tilt + Math.sin(time * 0.8) * 0.03);
    to(head.current.rotation, 'x', pose.nod + (talking ? Math.sin(time * 7) * 0.035 : 0));
    to(body.current.rotation, 'y', yaw * 0.35);

    // braços
    const wave = Math.sin(time * (lively ? 9 : 3.2)) * (talking || lively ? WAVING[mood] || 0.04 : 0.02);
    const arms = [
      [leftArm.current, leftElbow.current, pose.left, -1],
      [rightArm.current, rightElbow.current, pose.right, 1],
    ];
    for (const [arm, elbow, [out, raise, bend], side] of arms) {
      to(arm.rotation, 'z', (out + wave * side * 0.6) * side);
      to(arm.rotation, 'x', -raise + wave);
      to(elbow.rotation, 'x', -bend + wave * 0.6);
    }

    // cara
    const heard = talking ? soundManager.voiceLevel() : null;
    const flap = !talking ? 0 : heard === null ? 0.25 + Math.abs(Math.sin(time * 11) * Math.sin(time * 4.3)) : Math.min(1.2, heard * 1.6);
    mouth.current.visible = talking;
    smile.current.visible = !talking;
    mouth.current.scale.y = 0.25 + flap;
    to(smile.current.scale, 'y', pose.smile);
    to(brows.current.position, 'y', 0.36 + pose.brow);
    lids.current.scale.y = time % 3.7 < 0.13 ? 0.08 : 1; // piscar
  });

  return (
    <group ref={root}>
      {[-1, 1].map((side) => (
        <group key={side} position={[0.17 * side, 0, 0]}>
          <mesh position={[0, 0.36, 0]}>
            <capsuleGeometry args={[0.12, 0.42, 4, 10]} />
            <meshStandardMaterial color={TROUSERS} roughness={0.8} />
          </mesh>
          <mesh position={[0, 0.07, 0.07]} scale={[1, 0.6, 1.5]}>
            <sphereGeometry args={[0.13, 14, 10]} />
            <meshStandardMaterial color={SHIRT} roughness={0.35} />
          </mesh>
        </group>
      ))}

      <group ref={body}>
        <mesh position={[0, 1.02, 0]} scale={[1, 1, 0.78]}>
          <capsuleGeometry args={[0.36, 0.34, 6, 20]} />
          <meshStandardMaterial color={JACKET} roughness={0.6} />
        </mesh>
        <mesh position={[0, 1.1, 0.13]} scale={[0.5, 1, 0.55]}>
          <capsuleGeometry args={[0.3, 0.26, 6, 16]} />
          <meshStandardMaterial color={SHIRT} roughness={0.7} />
        </mesh>
        {[-1, 1].map((side) => (
          <mesh key={side} position={[0.075 * side, 1.4, 0.29]} rotation={[0, 0, (Math.PI / 2) * side]}>
            <coneGeometry args={[0.075, 0.14, 12]} />
            <meshStandardMaterial color={TIE} roughness={0.5} />
          </mesh>
        ))}

        <Arm side={-1} armRef={leftArm} elbowRef={leftElbow} />
        <Arm side={1} armRef={rightArm} elbowRef={rightElbow} />

        <group ref={head} position={[0, 1.55, 0]}>
          <mesh position={[0, 0.36, 0]} scale={[1, 1.16, 0.95]}>
            <sphereGeometry args={[0.37, 28, 22]} />
            <meshStandardMaterial color={SKIN} roughness={0.5} />
          </mesh>
          {/* poupa */}
          {[-0.12, 0, 0.12].map((x, i) => (
            <mesh key={x} position={[x, 0.82 - Math.abs(x) * 0.35, 0.04]} rotation={[0.3, 0, -x * 4]}>
              <coneGeometry args={[0.07, 0.24 + (i === 1 ? 0.08 : 0), 10]} />
              <meshStandardMaterial color={TIE} roughness={0.6} />
            </mesh>
          ))}
          <group ref={lids} position={[0, 0.42, 0]}>
            {[-0.135, 0.135].map((x) => (
              <group key={x} position={[x, 0, 0.3]}>
                <mesh scale={[1, 1.25, 0.6]}>
                  <sphereGeometry args={[0.095, 16, 14]} />
                  <meshStandardMaterial color="#ffffff" roughness={0.25} />
                </mesh>
                <mesh position={[-x * 0.12, 0, 0.05]}>
                  <sphereGeometry args={[0.045, 12, 10]} />
                  <meshStandardMaterial color="#1a0f3d" roughness={0.2} />
                </mesh>
              </group>
            ))}
          </group>
          <group ref={brows} position={[0, 0.36, 0.34]}>
            {[-1, 1].map((side) => (
              <mesh key={side} position={[0.14 * side, 0.22, 0]} rotation={[0, 0, Math.PI / 2 - 0.12 * side]}>
                <capsuleGeometry args={[0.02, 0.1, 4, 8]} />
                <meshStandardMaterial color="#1f6f62" roughness={0.7} />
              </mesh>
            ))}
          </group>
          <group ref={smile} position={[0, 0.2, 0.34]}>
            <mesh rotation={[0, 0, Math.PI]}>
              <torusGeometry args={[0.1, 0.018, 8, 18, Math.PI]} />
              <meshStandardMaterial color="#5a1836" />
            </mesh>
          </group>
          <mesh ref={mouth} position={[0, 0.17, 0.33]} scale={[1, 0.3, 0.4]} visible={false}>
            <sphereGeometry args={[0.095, 16, 12]} />
            <meshStandardMaterial color="#5a1836" roughness={0.5} />
          </mesh>
        </group>
      </group>
    </group>
  );
}
