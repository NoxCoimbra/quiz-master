import { useContext, useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { useGLTF } from '@react-three/drei';
import {
  AnimationMixer, Euler, Group, MathUtils, Matrix4, MeshToonMaterial, Object3D, Quaternion, Skeleton, SkinnedMesh, Vector3,
} from 'three';
import { useReducedMotion } from '../useReducedMotion';
import { CASTS, MotionContext } from './cast';
import { MORPHS, bodyShape, characterGeometry, readLibrary, restFace } from './assemble';
import { armBones, boneInModel, clapHands, findArms, holdBall } from './arms';

// Um concorrente montado a partir de uma receita (shared/players/catalog.json).
//   recipe  { body, head, hair, …, colors }
//   mood    'idle' | 'answered' | 'buzz' | 'correct' | 'wrong' | 'win' | 'lose' | 'clap'
//           'dance' (só para quem vai em primeiro: ver standingsMoods em moods.js)
//           e, de pé num palco: 'nervous' | 'cower' | 'dizzy' | 'talk'
//   stance  'desk' (mãos no tampo do pódio) | 'free' (de pé, braços soltos)
//   motion  ref de makeMotion() (cast.js): velocidade no chão, ação, olhar. Por
//           omissão vem do <Mover> que a leva.
//   dimmed  apagado (equipa desligada ou fora de jogo)
// Pés em y=0, virado para +Z, ~2,5 unidades de altura.
//
// Prioridades em cada frame: ação > andar/correr > humor. Cada clip é uma camada
// com o seu peso; os pesos perseguem os desejados, e daí saem as transições.

const MODEL = `${import.meta.env.BASE_URL}models/players/parts.glb`;
const FADE = 0.2; // s entre humores
const SNAP = 0.09; // s ao entrar e sair de uma ação (o contacto não pode chegar tarde)
const RUN_FROM = 1.35; // unidades/s do modelo: abaixo anda, acima de RUN_AT corre
const RUN_AT = 2.1;
const STILL = { speed: 0, turning: 0, action: null, look: null };
const ease = (x) => MathUtils.smoothstep(x, 0, 1);

// Mesmo aspeto toon do apresentador; brilho e recorte vêm no alfa da cor do vértice.
const SHADING = `
  float rimOn = step(0.48, vColor.a);
  float gloss = clamp((vColor.a - 0.5 * rimOn) * 2.0, 0.0, 1.0);
  vec3 toKey = normalize((viewMatrix * vec4(-0.35, 0.55, 0.85, 0.0)).xyz);
  float lit = dot(normal, toKey);
  float mid = smoothstep(-0.12, 0.10, lit);
  float high = smoothstep(0.62, 0.80, lit);
  vec3 toon = diffuseColor.rgb * mix(vec3(0.44, 0.47, 0.60), mix(vec3(0.94), vec3(1.10, 1.07, 1.0), high), mid);
  float edge = 1.0 - abs(dot(normal, normalize(vViewPosition)));
  vec3 rim = vec3(1.0, 0.86, 0.60) * (diffuseColor.rgb * 0.65 + 0.10) * smoothstep(0.66, 0.90, edge) * smoothstep(-0.4, 0.7, normal.y);
  vec3 halfway = normalize(toKey + vec3(0.0, 0.25, 0.0) + normalize(vViewPosition));
  toon += smoothstep(0.90, 0.97, dot(normal, halfway)) * gloss * (diffuseColor.rgb * 0.9 + 0.06);
  outgoingLight = mix(toon, min(outgoingLight, vec3(1.0)), 0.14) + rim * rimOn * 1.1;
  #include <opaque_fragment>
`;

function makeMaterial() {
  const material = new MeshToonMaterial({ name: 'Player', vertexColors: true, toneMapped: false });
  material.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace('#include <opaque_fragment>', SHADING);
  };
  material.customProgramCacheKey = () => 'player-toon'; // um só programa para todos
  return material;
}

const libraries = new WeakMap();
function useLibrary() {
  const gltf = useGLTF(MODEL, false, false);
  return useMemo(() => {
    if (!libraries.has(gltf)) libraries.set(gltf, readLibrary(gltf));
    return libraries.get(gltf);
  }, [gltf]);
}

function makeRig(library) {
  const model = new Group();
  const root = library.root.clone(true);
  root.updateMatrixWorld(true);
  const skeleton = new Skeleton(library.boneNames.map((name) => root.getObjectByName(name)));
  // os clips escrevem o rosto aqui; a malha recebe-o já somado à expressão base
  const face = new Object3D();
  face.name = 'Face';
  face.morphTargetInfluences = MORPHS.map(() => 0);
  model.add(root, face);
  const arms = findArms(root);
  const overlaid = [...['neck', 'head'].map((name) => root.getObjectByName(name)), ...armBones(arms)];
  return {
    model, skeleton, face,
    mixer: new AnimationMixer(model),
    meshes: null,
    material: makeMaterial(),
    layers: new Map(), // nome do clip → { action, weight, time }
    // cada um com o seu ritmo, a sua fase e as suas preferências
    traits: { pace: 0.93 + Math.random() * 0.14, phase: Math.random(), pick: Math.floor(Math.random() * 6) },
    stride: 0, // fração do ciclo de andar/correr, contada em metros andados
    cue: null, // humor em cena: { mood, clip, once, exit, face, time }
    fidget: { at: 2 + Math.random() * 7, name: null, time: 0 },
    head: ['neck', 'head'].map((name) => root.getObjectByName(name)),
    chest: root.getObjectByName('chest'),
    arms,
    // ossos com camadas por cima do clip, e a pose limpa deles
    overlaid: overlaid.map((bone) => ({ bone, clean: new Quaternion() })),
    clap: 0,
    gaze: { yaw: 0, pitch: 0 },
  };
}

// Camadas desejadas neste frame: [{ name, weight, time?, rate? }], com pesos a somar 1.
function wantedLayers(rig, library, { mood, cast, motion, delta, reducedMotion }) {
  const { clips } = library;
  const wanted = [];
  let rest = 1;

  rig.busy = true;
  const { action } = motion;
  const acting = action && clips[action.name];
  if (acting && action.time >= 0 && !(reducedMotion && !action.hold)) {
    const loops = acting.loop;
    if (loops || action.hold || action.time < acting.exit) {
      wanted.push({ name: action.name, weight: 1, fade: SNAP, time: loops ? action.time % acting.duration : Math.min(action.time, acting.duration - 1e-3) });
      return wanted;
    }
  }

  // andar ↔ correr: os dois ciclos partilham a fase, que avança com a distância
  // percorrida: os pés não escorregam a nenhuma velocidade
  const scale = Math.hypot(...rig.model.matrixWorld.elements.slice(0, 3)) || 1;
  const speed = reducedMotion ? 0 : motion.speed / scale;
  const pace = Math.abs(speed); // negativa = às arrecuas
  const going = ease((pace - 0.12) / 0.5);
  if (going > 0) {
    const run = ease((pace - RUN_FROM) / (RUN_AT - RUN_FROM));
    const { Walk, Run } = clips;
    const stride = MathUtils.lerp(Walk.speed * Walk.duration, Run.speed * Run.duration, run);
    rig.stride = (rig.stride + (speed * delta) / stride + 1) % 1;
    if (run < 1) wanted.push({ name: 'Walk', weight: going * (1 - run), time: rig.stride * Walk.duration });
    if (run > 0) wanted.push({ name: 'Run', weight: going * run, time: rig.stride * Run.duration });
    rest -= going;
  }
  const shuffle = reducedMotion ? 0 : ease((motion.turning - 1) / 1.5) * rest;
  if (shuffle > 0) wanted.push({ name: 'Turn', weight: shuffle });
  rest -= shuffle;

  // humor
  if (rig.cue?.mood !== mood || rig.cue.cast !== cast) {
    const options = cast.moods[mood] || cast.moods.idle;
    const { loop, once, exit, face, again, hands } = options[rig.traits.pick % options.length];
    rig.cue = { mood, cast, loop, once, face, again, hands, exit: exit ?? clips[once || loop].exit, time: 0 };
    rig.fidget.name = null;
  }
  const { cue, fidget } = rig;
  cue.time += delta;
  if (cue.again && cue.time > cue.exit + cue.again * (0.8 + rig.traits.phase * 0.5)) cue.time = 0;
  // movimento reduzido: só poses calmas, a reação fica na expressão
  const busy = cue.once && cue.time < cue.exit && !reducedMotion;
  rig.busy = busy || rest < 0.9;
  const calm = cast.rest;
  let name = busy ? cue.once : (cue.once || (reducedMotion && mood === 'dance') ? calm : cue.loop);
  cue.settled = name === calm;
  if (name === calm && rest > 0.95 && !reducedMotion && cast.fidgets.length) {
    fidget.at -= delta;
    if (fidget.at < 0) {
      const choice = cast.fidgets[Math.floor(Math.random() * cast.fidgets.length)];
      Object.assign(fidget, { name: choice, time: 0, at: 5 + Math.random() * 9 });
    }
    if (fidget.name) {
      fidget.time += delta;
      if (fidget.time < clips[fidget.name].exit) name = fidget.name;
      else fidget.name = null;
    }
  } else fidget.name = null;
  if (rest > 0) {
    const timed = busy ? cue.time : name === fidget.name ? fidget.time : undefined;
    wanted.push({ name, weight: rest, time: timed, rate: reducedMotion ? 0.5 : rig.traits.pace });
  }
  return wanted;
}

function animate(rig, library, wanted, delta) {
  const { layers, mixer } = rig;
  for (const layer of layers.values()) layer.goal = 0;
  let fade = FADE;
  for (const { name, weight, time, rate = 1, fade: quick } of wanted) {
    let layer = layers.get(name);
    const { clip, duration } = library.clips[name];
    if (!layer) {
      const action = mixer.clipAction(clip);
      action.reset().play();
      // os ciclos soltos começam cada um no seu ponto
      layer = { action, weight: 0, time: time === undefined ? rig.traits.phase * duration : 0 };
      layers.set(name, layer);
    }
    layer.goal = weight;
    layer.time = time ?? (layer.time + delta * rate) % duration;
    if (quick) fade = quick;
  }
  const first = ![...layers.values()].some((layer) => layer.weight > 0);
  const step = first ? 1 : delta / fade;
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

// Vira pescoço e cabeça para um ponto do mundo, por cima do clip.
// Até onde chega a barriga (com roupa), à altura a que se segura uma coisa.
const girths = new WeakMap();
function girthOf(geometry) {
  if (!girths.has(geometry)) {
    const { array } = geometry.attributes.position;
    let front = 0.2;
    for (let i = 0; i < array.length; i += 3) {
      if (Math.abs(array[i]) < 0.16 && array[i + 1] > 0.8 && array[i + 1] < 1.15) front = Math.max(front, array[i + 2]);
    }
    girths.set(geometry, front);
  }
  return girths.get(geometry);
}

const target = new Vector3();
const twist = new Quaternion();
const angles = new Euler(0, 0, 0, 'YXZ');
function turnHead(rig, look, delta) {
  let yaw = 0;
  let pitch = 0;
  if (look) {
    rig.model.worldToLocal(target.set(...look));
    yaw = Math.atan2(target.x, target.z);
    if (Math.abs(yaw) > 1.9) yaw = 0; // está atrás: não parte o pescoço
    else pitch = -Math.atan2(target.y - 1.75, Math.hypot(target.x, target.z));
  }
  const k = 1 - Math.exp(-7 * delta);
  rig.gaze.yaw = MathUtils.lerp(rig.gaze.yaw, MathUtils.clamp(yaw, -0.95, 0.95), k);
  rig.gaze.pitch = MathUtils.lerp(rig.gaze.pitch, MathUtils.clamp(pitch, -0.4, 0.5), k);
  if (Math.abs(rig.gaze.yaw) + Math.abs(rig.gaze.pitch) < 0.002) return;
  rig.head.forEach((bone, i) => {
    const share = i ? 0.65 : 0.35;
    bone.quaternion.premultiply(twist.setFromEuler(angles.set(rig.gaze.pitch * share, rig.gaze.yaw * share, 0)));
  });
}

// Segura (ou espera de mãos abertas) uma bola à frente do peito: segue o tronco, e as
// mãos seguem-na a ela. Escreve em motion.grip onde a bola fica no mundo.
const CHEST_Y = 0.98; // altura do osso do peito em repouso
const radii = new Vector3();
const ball = new Vector3();
const chestFrame = new Matrix4();
function carryBall(rig, motion) {
  const { carry } = motion;
  if (!carry) return;
  const { model } = rig;
  boneInModel(model, rig.chest, chestFrame);
  const { elements } = model.matrixWorld;
  const wide = Math.hypot(elements[0], elements[1], elements[2]) || 1;
  const tall = Math.hypot(elements[4], elements[5], elements[6]) || 1;
  radii.set(carry.radius / wide, carry.radius / tall, carry.radius / wide);
  const [x, y, out] = carry.at;
  // encostada à barriga de cada um: `out` conta-se a partir dela
  ball.set(x, y - CHEST_Y, rig.girth + radii.z + out).applyMatrix4(chestFrame);
  const turn = new Quaternion().setFromRotationMatrix(chestFrame);
  holdBall(model, rig.arms, { ball, radii, gap: carry.gap, turn }, carry.weight);
  motion.grip.copy(ball).applyMatrix4(model.matrixWorld);
  motion.onGrip?.(motion.grip);
}

const CLAP = 0.44; // s entre palmas
function clapAlong(rig, delta, time, reducedMotion) {
  const goal = rig.cue?.hands === 'clap' && !rig.busy && !reducedMotion ? 1 : 0;
  rig.clap += MathUtils.clamp(goal - rig.clap, -delta / 0.3, delta / 0.3);
  if (rig.clap <= 0) return;
  // cada um bate ao seu ritmo e descansa de vez em quando
  const { pace, phase } = rig.traits;
  const beats = (time * pace) / CLAP + phase * 7;
  const u = beats % 1;
  const beat = u < 0.42 ? (u / 0.42) ** 2 : 1 - ease((u - 0.5) / 0.5);
  const lull = ease((Math.sin(beats * 0.22 + phase * 6) + 0.72) / 0.3);
  clapHands(rig.model, rig.arms, { y: 1.22, z: rig.girth + 0.27, beat: beat * lull + (1 - lull) * 0.98 }, ease(rig.clap));
}

export function PlayerCharacter({ recipe, mood = 'idle', stance = 'desk', motion = null, dimmed = false }) {
  const library = useLibrary();
  const reducedMotion = useReducedMotion();
  // o servidor reenvia a mesma receita em cada sync: só interessa se mudar mesmo
  const recipeKey = JSON.stringify(recipe);
  const look = useMemo(() => JSON.parse(recipeKey), [recipeKey]);
  const carriedRef = useContext(MotionContext);
  const channelRef = motion || carriedRef;
  const rigRef = useRef(null);
  const holder = useRef(null);
  const live = useRef({ blinkAt: 1, bias: MORPHS.map(() => 0) });

  useEffect(() => {
    const rig = makeRig(library);
    rigRef.current = rig;
    holder.current.add(rig.model);
    const parent = holder.current;
    live.current.blinkAt = 0;
    return () => {
      rigRef.current = null;
      rig.mixer.stopAllAction();
      rig.mixer.uncacheRoot(rig.model);
      parent.remove(rig.model);
      rig.material.dispose();
      rig.skeleton.dispose();
    };
  }, [library]);

  useEffect(() => {
    const rig = rigRef.current;
    const geometry = characterGeometry(library, look);
    const meshes = ['head', 'body'].map((part) => {
      const mesh = new SkinnedMesh(geometry[part], rig.material);
      mesh.frustumCulled = false; // a pose sai da caixa de repouso
      mesh.bind(rig.skeleton, rig.model.matrix.clone().identity());
      rig.model.add(mesh);
      return mesh;
    });
    rig.meshes = meshes;
    geometry.head.boundingBox ?? geometry.head.computeBoundingBox();
    rig.tall = geometry.head.boundingBox.max.y * bodyShape(look).scale[1];
    rig.girth = girthOf(geometry.body);
    return () => rig.model.remove(...meshes);
  }, [library, look]);

  useEffect(() => {
    rigRef.current.material.color.set(dimmed ? '#5f7178' : '#ffffff');
  }, [library, dimmed]);

  useFrame(({ clock }, rawDelta) => {
    const rig = rigRef.current;
    if (!rig?.meshes) return;
    const delta = Math.min(rawDelta, 0.1);
    const now = live.current;
    const time = clock.elapsedTime;
    const moving = channelRef?.current || STILL;
    if (channelRef) channelRef.current.tall = rig.tall;
    // o misturador só escreve quando o valor muda: desfazem-se primeiro as camadas do frame anterior
    if (rig.posed) for (const { bone, clean } of rig.overlaid) bone.quaternion.copy(clean);
    animate(rig, library, wantedLayers(rig, library, { mood, cast: CASTS[stance], motion: moving, delta, reducedMotion }), delta);
    for (const { bone, clean } of rig.overlaid) clean.copy(bone.quaternion);
    rig.posed = true;
    turnHead(rig, reducedMotion ? null : moving.look, delta);
    clapAlong(rig, delta, time, reducedMotion);
    carryBall(rig, moving);

    if (time > now.blinkAt + 0.16) now.blinkAt = time + 1.5 + Math.random() * 3.5;
    const blink = Math.max(0, 1 - Math.abs(time - now.blinkAt - 0.08) / 0.08);
    const feeling = rig.cue?.settled ? rig.cue.face : null;
    const rest = restFace(look);
    const out = rig.meshes[0].morphTargetInfluences;
    const k = 1 - Math.exp(-6 * delta);
    MORPHS.forEach((name, i) => {
      now.bias[i] = MathUtils.lerp(now.bias[i], feeling?.[name] ?? 0, k);
      out[i] = Math.max(rig.face.morphTargetInfluences[i], now.bias[i], rest[i]);
    });
    const [smile, frown, lids] = ['smile', 'frown', 'blink'].map((name) => MORPHS.indexOf(name));
    out[lids] = Math.max(out[lids], blink);
    out[smile] *= 1 - Math.min(1, Math.max(rig.face.morphTargetInfluences[frown], now.bias[frown])); // carranca ganha ao sorriso
  });

  const [wide, tall] = bodyShape(look).scale;
  return <group ref={holder} scale={[wide, tall, wide]} dispose={null} />;
}

useGLTF.preload(MODEL, false, false);
