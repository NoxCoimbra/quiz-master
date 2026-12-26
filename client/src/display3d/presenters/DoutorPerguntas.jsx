import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import { useAnimations, useGLTF } from '@react-three/drei';
import {
  CanvasTexture, LoopOnce, LoopRepeat, MathUtils, MeshBasicMaterial, MeshToonMaterial, Quaternion, Vector3,
} from 'three';
import { clone as cloneRig } from 'three/addons/utils/SkeletonUtils.js';
import { useReducedMotion } from '../useReducedMotion';
import { DOUTOR_LOOKS, readDoutorLook } from './doutorLooks';

// Doutor Perguntas: modelo com esqueleto, clips e morphs, gerado por
// tools/presenter (ver README de lá). Aqui só se escolhe o clip por humor e se
// junta por cima o que depende do momento: boca, piscar de olhos e olhar.

const modelUrl = (look) => `${import.meta.env.BASE_URL}models/${DOUTOR_LOOKS[look].model}`;

// once = toca uma vez e depois passa a Talk/Idle; loop = fica nesse clip.
const MOODS = {
  idle: {},
  intro: { once: 'Intro' },
  asking: { once: 'Ask' },
  thinking: { loop: 'Think' },
  correct: { once: 'Correct', face: { smile: 0.8, browsUp: 0.3 } },
  wrong: { once: 'Wrong', face: { frown: 0.55, browsDown: 0.2 } },
  celebrate: { loop: 'Celebrate', gaze: 0.3 },
  taunt: { loop: 'Taunt', gaze: 0.6 },
};
const FADE = 0.28;

// ── Aspeto: toon com luz própria ─────────────────────────────────────────
// O estúdio muda de cor a cada cena; o apresentador leva a sua luz principal
// (degraus suaves), sombra fria e recorte quente, para as cores do fato e da pele
// serem sempre as escolhidas. Só uma fração da luz da cena entra na mistura.
const SHADING = `
  vec3 toKey = normalize((viewMatrix * vec4(-0.35, 0.55, 0.85, 0.0)).xyz);
  float lit = dot(normal, toKey);
  float mid = smoothstep(-0.12, 0.10, lit);
  float high = smoothstep(0.62, 0.80, lit);
  vec3 toon = diffuseColor.rgb * mix(vec3(0.44, 0.47, 0.60), mix(vec3(0.94), vec3(1.10, 1.07, 1.0), high), mid);
  float edge = 1.0 - abs(dot(normal, normalize(vViewPosition)));
  vec3 rim = vec3(1.0, 0.86, 0.60) * (diffuseColor.rgb * 0.65 + 0.10) * smoothstep(0.66, 0.90, edge) * smoothstep(-0.4, 0.7, normal.y);
  vec3 halfway = normalize(toKey + vec3(0.0, 0.25, 0.0) + normalize(vViewPosition));
  float shine = smoothstep(0.90, 0.97, dot(normal, halfway)) * GLOSS;
  toon += shine * (diffuseColor.rgb * 0.9 + 0.06);
  outgoingLight = mix(toon, min(outgoingLight, vec3(1.0)), 0.14) + rim * RIM;
  #include <opaque_fragment>
`;
const NO_RIM = new Set(['EyeWhite', 'Iris', 'Pupil', 'Teeth', 'Mouth', 'Tongue']);
const GLOSS = { Hair: 0.55, Brow: 0.55, Moustache: 0.35, Rim: 0.8, Gold: 0.8, Shoes: 0.2, Mic: 0.5, Button: 0.6, Skin: 0.08 };

function makeMaterial(name, source) {
  if (name === 'Lens') {
    // lentes claras (visual `silver`) vêm quase transparentes do modelo
    const opacity = Math.min(0.4, source.opacity);
    return new MeshBasicMaterial({ name, transparent: true, opacity, depthWrite: false, toneMapped: false });
  }
  const material = new MeshToonMaterial({ name, toneMapped: false });
  const shading = SHADING.replace('RIM', NO_RIM.has(name) ? '0.0' : '1.3').replace('GLOSS', (GLOSS[name] ?? 0).toFixed(2));
  material.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace('#include <opaque_fragment>', shading);
  };
  material.customProgramCacheKey = () => `doutor-${NO_RIM.has(name)}-${GLOSS[name] ?? 0}`;
  return material;
}

function makeShadowTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 128;
  const ctx = canvas.getContext('2d');
  const blob = ctx.createRadialGradient(64, 64, 6, 64, 64, 62);
  blob.addColorStop(0, 'rgba(0,0,0,0.85)');
  blob.addColorStop(0.45, 'rgba(0,0,0,0.5)');
  blob.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = blob;
  ctx.fillRect(0, 0, 128, 128);
  return new CanvasTexture(canvas);
}

const UP = new Vector3(0, 1, 0);
const SIDE = new Vector3(1, 0, 0);

// As cores vêm do próprio modelo, por nome de material (Suit, Lapel, Trousers, Shirt,
// Tie, Hair, Skin, Lens, Rim…); o visual e a prop `colors` substituem as que quiserem
// (ex.: colors={{ Suit: '#8e3b46', Tie: '#f6ecd4' }}) sem voltar a exportar.
export function DoutorPerguntas({ mood = 'idle', talking = false, lookAt = null, colors = null }) {
  const [look] = useState(readDoutorLook);
  const root = useRef(null);
  const shadow = useRef(null);
  const reducedMotion = useReducedMotion();
  const { scene, animations } = useGLTF(modelUrl(look), false, false);

  const rig = useMemo(() => {
    const model = cloneRig(scene);
    const materials = {};
    const source = {};
    const faces = [];
    model.traverse((node) => {
      if (!node.isMesh) return;
      const { name } = node.material;
      source[name] ??= node.material.color.clone();
      materials[name] ??= makeMaterial(name, node.material);
      node.material = materials[name];
      node.frustumCulled = false; // a pose sai da caixa de repouso
      if (node.morphTargetDictionary) faces.push(node);
    });
    const bone = (name) => model.getObjectByName(name);
    return {
      model, materials, source, faces,
      hips: bone('hips'),
      neck: bone('neck'),
      head: bone('head'),
      eyes: [bone('eye_L'), bone('eye_R')],
    };
  }, [scene]);
  const shadowMap = useMemo(makeShadowTexture, []);

  useLayoutEffect(() => {
    const chosen = { ...DOUTOR_LOOKS[look].colors, ...colors };
    for (const [name, material] of Object.entries(rig.materials)) {
      if (chosen[name]) material.color.set(chosen[name]);
      else material.color.copy(rig.source[name]);
    }
  }, [rig, look, colors]);
  useEffect(
    () => () => {
      Object.values(rig.materials).forEach((material) => material.dispose());
      shadowMap.dispose();
    },
    [rig, shadowMap]
  );

  // ── Camadas por cima do clip ──────────────────────────────────────────
  // O mixer só volta a escrever o que mudou no clip, por isso repõe-se a pose
  // "limpa" antes de ele correr e somam-se as camadas depois.
  const layered = useMemo(() => [rig.neck, rig.head, ...rig.eyes], [rig]);
  const clean = useRef(null);
  useFrame(() => {
    if (!clean.current) return;
    layered.forEach((bone, i) => bone.quaternion.copy(clean.current.bones[i]));
    rig.faces.forEach((face, i) => clean.current.faces[i].forEach((value, j) => (face.morphTargetInfluences[j] = value)));
  });

  const { actions, mixer } = useAnimations(animations, root);

  // ── Humor → clip ──────────────────────────────────────────────────────
  const current = useRef(null);
  const resting = talking ? 'Talk' : 'Idle';
  const restingRef = useRef(resting);

  const play = useCallback(
    (name, once = false) => {
      const next = actions[name];
      if (!next || (current.current === next && !once)) return;
      next.reset();
      next.setLoop(once ? LoopOnce : LoopRepeat, once ? 1 : Infinity);
      next.clampWhenFinished = true;
      next.setEffectiveTimeScale(reducedMotion ? 0.5 : 1).setEffectiveWeight(1).play();
      if (current.current && current.current !== next) next.crossFadeFrom(current.current, FADE, false);
      current.current = next;
    },
    [actions, reducedMotion]
  );

  useEffect(() => {
    const cue = MOODS[mood] || MOODS.idle;
    // movimento reduzido: só poses calmas, sem saltos nem danças
    if (cue.once && !reducedMotion) play(cue.once, true);
    else if (cue.loop && (!reducedMotion || mood === 'thinking')) play(cue.loop);
    else play(restingRef.current);
  }, [mood, play, reducedMotion]);

  // começar/acabar de falar só troca o clip se não houver outro a mandar
  useEffect(() => {
    restingRef.current = resting;
    const playing = current.current?.getClip().name;
    if (playing === 'Idle' || playing === 'Talk') play(resting);
  }, [resting, play]);

  useEffect(() => {
    const settle = ({ action }) => action === current.current && play(restingRef.current);
    mixer.addEventListener('finished', settle);
    return () => mixer.removeEventListener('finished', settle);
  }, [mixer, play]);

  const live = useRef({ yaw: 0, pitch: 0, eyeYaw: 0, blinkAt: 2, mouth: 0, smile: 0, frown: 0, browsUp: 0, browsDown: 0 });
  const scratch = useMemo(() => ({ target: new Vector3(), turn: new Quaternion() }), []);

  useFrame(({ clock }, rawDelta) => {
    if (!root.current) return;
    clean.current ??= { bones: layered.map(() => new Quaternion()), faces: rig.faces.map(() => []) };
    layered.forEach((bone, i) => clean.current.bones[i].copy(bone.quaternion));
    rig.faces.forEach((face, i) => (clean.current.faces[i] = [...face.morphTargetInfluences]));

    const now = live.current;
    const time = clock.elapsedTime;
    const delta = Math.min(rawDelta, 0.1);
    const ease = (key, goal, speed) => (now[key] = MathUtils.lerp(now[key], goal, 1 - Math.exp(-speed * delta)));
    const cue = MOODS[mood] || MOODS.idle;

    // olhar: os olhos chegam primeiro, a cabeça vai atrás
    let yaw = 0;
    let pitch = 0;
    if (lookAt) {
      const target = scratch.target.set(...lookAt);
      root.current.worldToLocal(target);
      yaw = Math.atan2(target.x, target.z);
      pitch = MathUtils.clamp(Math.atan2(1.85 - target.y - 1.2, Math.hypot(target.x, target.z)), -0.2, 0.25);
    }
    const share = cue.gaze ?? 1;
    ease('yaw', MathUtils.clamp(yaw, -0.95, 0.95) * share, 4.5);
    ease('pitch', pitch * share, 4.5);
    ease('eyeYaw', MathUtils.clamp(yaw * share - now.yaw, -0.3, 0.3), 14);
    const { turn } = scratch;
    // eixo Y dos ossos do pescoço e da cabeça = vertical
    rig.neck.quaternion.multiply(turn.setFromAxisAngle(UP, now.yaw * 0.35));
    rig.head.quaternion.multiply(turn.setFromAxisAngle(UP, now.yaw * 0.65)).multiply(turn.setFromAxisAngle(SIDE, now.pitch));
    rig.eyes.forEach((eye) => eye.quaternion.premultiply(turn.setFromAxisAngle(UP, now.eyeYaw)));

    // boca: sílabas de força e formato variáveis, com pausas entre frases
    const syllable = Math.abs(Math.sin(time * 9.7 + Math.sin(time * 3.1) * 1.4));
    const phrase = MathUtils.smoothstep(Math.sin(time * 1.35) + Math.sin(time * 2.9) * 0.45, -0.95, -0.5);
    const strength = 0.45 + 0.35 * Math.sin(time * 2.3) * Math.sin(time * 5.1);
    ease('mouth', talking ? syllable * phrase * strength : 0, 28);
    const round = talking ? Math.max(0, Math.sin(time * 4.4 + 1)) * now.mouth : 0;

    // piscar, às vezes duas vezes seguidas
    if (time > now.blinkAt + 0.16) now.blinkAt = time + (Math.random() < 0.18 ? 0.12 : 1.8 + Math.random() * 3.2);
    const blink = Math.max(0, 1 - Math.abs(time - now.blinkAt - 0.08) / 0.08);

    // depois do clip de reação fica a expressão
    const settled = ['Idle', 'Talk'].includes(current.current?.getClip().name);
    for (const key of ['smile', 'frown', 'browsUp', 'browsDown']) ease(key, (settled && cue.face?.[key]) || 0, 5);

    for (const { morphTargetDictionary: id, morphTargetInfluences: face } of rig.faces) {
      const raise = (key, value) => (face[id[key]] = Math.max(face[id[key]], value));
      raise('mouthOpen', now.mouth);
      raise('mouthNarrow', round * 0.8);
      raise('blink', blink);
      raise('smile', now.smile);
      raise('frown', now.frown);
      raise('browsUp', now.browsUp);
      raise('browsDown', now.browsDown);
      if (now.frown > 0.05) face[id.smile] *= 1 - now.frown;
    }

    // sombra de contacto: segue as ancas, encolhe e clareia nos saltos
    const air = MathUtils.clamp((rig.hips.position.y - 0.62) / 0.35, 0, 1);
    shadow.current.position.set(rig.hips.position.x, 0.012, rig.hips.position.z);
    shadow.current.scale.setScalar(1 - air * 0.35);
    shadow.current.material.opacity = 0.75 - air * 0.45;
  });

  return (
    <group ref={root} dispose={null}>
      <primitive object={rig.model} />
      <mesh ref={shadow} rotation={[-Math.PI / 2, 0, 0]} renderOrder={1}>
        <planeGeometry args={[1.5, 1.1]} />
        <meshBasicMaterial map={shadowMap} transparent depthWrite={false} toneMapped={false} />
      </mesh>
    </group>
  );
}

useGLTF.preload(modelUrl(readDoutorLook()), false, false);
