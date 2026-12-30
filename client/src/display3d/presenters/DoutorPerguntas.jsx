import { useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { useGLTF } from '@react-three/drei';
import {
  AnimationMixer, CanvasTexture, MathUtils, MeshBasicMaterial, MeshToonMaterial, Quaternion, Vector3,
} from 'three';
import { clone as cloneRig } from 'three/addons/utils/SkeletonUtils.js';
import { useReducedMotion } from '../useReducedMotion';
import { ACTS } from './acting';
import { soundManager } from '../../sound/SoundManager';
import { makeHostMotion } from './motion';
import { DOUTOR_LOOKS, currentPresenterLook, doutorModelUrl } from './doutorLooks';

// Doutor Perguntas: modelo com esqueleto, clips e morphs, gerado por
// tools/presenter (ver README de lá). O que faz e por onde anda vem do
// HostSpot (motion.js); aqui misturam-se os clips e junta-se por cima o que depende do
// momento: boca (só com voz), piscar de olhos e olhar.

// Expressão que fica depois da reação, por humor.
const FACES = {
  correct: { smile: 0.8, browsUp: 0.3 },
  wrong: { frown: 0.55, browsDown: 0.2 },
  celebrate: { smile: 0.8 },
  taunt: { smile: 0.6 },
};
const FADE = 0.28; // s entre clips
// metros por ciclo no modelo clássico (velocidade × duração, tools/presenter/animate.py)
const STRIDE = { walk: 0.7, run: 1.5527 };
const LEG = 0.4808; // perna do clássico (coxa + canela): os mais altos dão passos maiores
const RUN_FROM = 1.25; // m/s: abaixo anda, acima de RUN_AT corre
const RUN_AT = 2.0;
const CALM = new Set(['Idle', 'Talk', 'Talk2', 'Talk3', 'Think', 'Applaud', 'LookAround', 'Glasses', 'Card']);
const ease = (x) => MathUtils.smoothstep(x, 0, 1);

// Camadas desejadas: parado faz o que o guião diz; a andar, a fase do passo avança com a
// distância percorrida, para os pés não escorregarem a nenhuma velocidade.
function wantedLayers(rig, { speed, turning, act, time }, talking, delta, reducedMotion) {
  if (reducedMotion) return [{ name: act, weight: 1, rate: 0.5 }];
  const wanted = [];
  let rest = 1;
  const pace = Math.abs(speed);
  const going = ease((pace - 0.05) / 0.35);
  rig.chat = MathUtils.clamp(rig.chat + (talking ? delta : -delta) / 0.3, 0, 1);
  if (going > 0) {
    const run = ease((pace - RUN_FROM) / (RUN_AT - RUN_FROM));
    rig.stride += (speed * delta) / (MathUtils.lerp(STRIDE.walk, STRIDE.run, run) * rig.legs);
    // WalkTalk são dois passos completos: a fase conta-se em ciclos inteiros
    const phase = (laps) => MathUtils.euclideanModulo(rig.stride, laps) / laps;
    if (run < 1) {
      wanted.push({ name: 'Walk', weight: going * (1 - run) * (1 - rig.chat), phase: phase(1) });
      wanted.push({ name: 'WalkTalk', weight: going * (1 - run) * rig.chat, phase: phase(2) });
    }
    if (run > 0) wanted.push({ name: 'Run', weight: going * run, phase: phase(1) });
    rest -= going;
  } else rig.stride = 0;
  const shuffle = ease((turning - 0.7) / 1.2) * rest;
  if (shuffle > 0) wanted.push({ name: 'Turn', weight: shuffle, rate: 1 });
  rest -= shuffle;
  if (rest > 0) wanted.push({ name: act, weight: rest, time });
  return wanted.filter(({ weight }) => weight > 0);
}

function animate(rig, wanted, delta) {
  const { layers, mixer, clips } = rig;
  for (const layer of layers.values()) layer.goal = 0;
  const first = layers.size === 0;
  for (const { name, weight, time, phase, rate = 1 } of wanted) {
    const clip = clips[name] || clips.Idle;
    let layer = layers.get(clip.name);
    if (!layer) {
      const action = mixer.clipAction(clip);
      action.reset().play();
      layer = { action, clip, weight: 0, time: 0 };
      layers.set(clip.name, layer);
    }
    layer.goal = weight;
    const next = phase !== undefined ? phase * clip.duration : time ?? layer.time + delta * rate;
    layer.time = LOOPS.has(clip.name) ? next % clip.duration : Math.min(next, clip.duration - 1e-3);
  }
  const step = first ? 1 : delta / FADE;
  let total = 0;
  for (const layer of layers.values()) {
    layer.weight += MathUtils.clamp(layer.goal - layer.weight, -step, step);
    total += layer.weight;
  }
  for (const [name, layer] of layers) {
    if (layer.weight <= 0 && layer.goal === 0) {
      layer.action.stop();
      layers.delete(name);
      continue;
    }
    layer.action.time = layer.time;
    layer.action.setEffectiveWeight(layer.weight / (total || 1));
  }
  mixer.update(0); // os tempos são nossos: o misturador só avalia
}
const LOOPS = new Set([...Object.keys(ACTS).filter((name) => ACTS[name].loop), 'Walk', 'WalkTalk', 'Run', 'Turn']);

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
const STILL = makeHostMotion();

// As cores vêm do próprio modelo, por nome de material (Suit, Lapel, Trousers, Shirt,
// Tie, Hair, Skin, Lens, Rim…); o visual e a prop `colors` substituem as que quiserem
// (ex.: colors={{ Suit: '#8e3b46', Tie: '#f6ecd4' }}) sem voltar a exportar.
export function DoutorPerguntas({ look, mood = 'idle', talking = false, motion = null, colors = null }) {
  const root = useRef(null);
  const shadow = useRef(null);
  const reducedMotion = useReducedMotion();
  const { scene, animations } = useGLTF(doutorModelUrl(look), false, false);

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
      mixer: new AnimationMixer(model),
      clips: Object.fromEntries(animations.map((clip) => [clip.name, clip])),
      layers: new Map(), // nome do clip → { action, weight, time }
      stride: 0, // ciclos de passo já andados
      chat: 0, // 0–1: fala enquanto anda
      legs: (bone('shin_L').position.length() + bone('foot_L').position.length()) / LEG,
      hips: bone('hips'),
      neck: bone('neck'),
      head: bone('head'),
      eyes: [bone('eye_L'), bone('eye_R')],
    };
  }, [scene, animations]);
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
      rig.mixer.stopAllAction();
      rig.layers.clear();
    },
    [rig, shadowMap]
  );

  // ── Camadas por cima do clip ──────────────────────────────────────────
  // O mixer só volta a escrever o que mudou no clip, por isso repõe-se a pose
  // "limpa" antes de ele correr e somam-se as camadas depois.
  const layered = useMemo(() => [rig.neck, rig.head, ...rig.eyes], [rig]);
  const clean = useRef(null);
  const live = useRef({ yaw: 0, pitch: 0, eyeYaw: 0, blinkAt: 2, mouth: 0, smile: 0, frown: 0, browsUp: 0, browsDown: 0 });
  const scratch = useMemo(() => ({ target: new Vector3(), turn: new Quaternion() }), []);

  useFrame(({ clock }, rawDelta) => {
    if (!root.current) return;
    const delta = Math.min(rawDelta, 0.1);
    const channel = motion?.current || STILL;
    if (clean.current?.rig === rig) {
      layered.forEach((bone, i) => bone.quaternion.copy(clean.current.bones[i]));
      rig.faces.forEach((face, i) => clean.current.faces[i].forEach((value, j) => (face.morphTargetInfluences[j] = value)));
    } else clean.current = null;
    const wanted = wantedLayers(rig, channel, talking, delta, reducedMotion);
    animate(rig, wanted, delta);
    clean.current ??= { rig, bones: layered.map(() => new Quaternion()), faces: rig.faces.map(() => []) };
    layered.forEach((bone, i) => clean.current.bones[i].copy(bone.quaternion));
    rig.faces.forEach((face, i) => (clean.current.faces[i] = [...face.morphTargetInfluences]));

    const now = live.current;
    const time = clock.elapsedTime;
    const chase = (key, goal, speed) => (now[key] = MathUtils.lerp(now[key], goal, 1 - Math.exp(-speed * delta)));
    const { look: lookAt, act } = channel;

    // olhar: os olhos chegam primeiro, a cabeça vai atrás
    let yaw = 0;
    let pitch = 0;
    if (lookAt) {
      const target = scratch.target.set(...lookAt);
      root.current.worldToLocal(target);
      yaw = Math.atan2(target.x, target.z);
      pitch = MathUtils.clamp(Math.atan2(1.85 - target.y - 1.2, Math.hypot(target.x, target.z)), -0.2, 0.25);
    }
    // com um gesto grande a cabeça segue sobretudo o clip
    const share = CALM.has(act) || channel.speed ? 1 : 0.5;
    chase('yaw', MathUtils.clamp(yaw, -0.95, 0.95) * share, 4.5);
    chase('pitch', pitch * share, 4.5);
    chase('eyeYaw', MathUtils.clamp(yaw * share - now.yaw, -0.3, 0.3), 14);
    const { turn } = scratch;
    // eixo Y dos ossos do pescoço e da cabeça = vertical
    rig.neck.quaternion.multiply(turn.setFromAxisAngle(UP, now.yaw * 0.35));
    rig.head.quaternion.multiply(turn.setFromAxisAngle(UP, now.yaw * 0.65)).multiply(turn.setFromAxisAngle(SIDE, now.pitch));
    rig.eyes.forEach((eye) => eye.quaternion.premultiply(turn.setFromAxisAngle(UP, now.eyeYaw)));

    // boca: sílabas de força e formato variáveis, com pausas entre frases
    const syllable = Math.abs(Math.sin(time * 9.7 + Math.sin(time * 3.1) * 1.4));
    const phrase = MathUtils.smoothstep(Math.sin(time * 1.35) + Math.sin(time * 2.9) * 0.45, -0.95, -0.5);
    const strength = 0.45 + 0.35 * Math.sin(time * 2.3) * Math.sin(time * 5.1);
    // com voz gravada a boca segue o volume que sai mesmo: fecha nas pausas e abre nos gritos.
    // Sem medida (o browser a dizer um nome, ou outro apresentador), fica o movimento inventado.
    const heard = talking ? soundManager.voiceLevel() : null;
    const open = heard === null ? syllable * phrase * strength : Math.min(0.85, heard * 1.25) * (0.75 + 0.25 * syllable);
    chase('mouth', talking ? open : 0, 28);
    const round = talking ? Math.max(0, Math.sin(time * 4.4 + 1)) * now.mouth : 0;

    // piscar, às vezes duas vezes seguidas
    if (time > now.blinkAt + 0.16) now.blinkAt = time + (Math.random() < 0.18 ? 0.12 : 1.8 + Math.random() * 3.2);
    const blink = Math.max(0, 1 - Math.abs(time - now.blinkAt - 0.08) / 0.08);

    // depois do clip de reação fica a expressão
    const settled = CALM.has(act);
    const feeling = FACES[mood];
    for (const key of ['smile', 'frown', 'browsUp', 'browsDown']) chase(key, (settled && feeling?.[key]) || 0, 5);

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

const firstLook = currentPresenterLook();
if (firstLook) useGLTF.preload(doutorModelUrl(firstLook), false, false);
