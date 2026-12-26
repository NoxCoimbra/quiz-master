import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { useGLTF } from '@react-three/drei';
import {
  AnimationMixer, Group, LoopOnce, LoopRepeat, MathUtils, MeshToonMaterial, Object3D, Skeleton, SkinnedMesh,
} from 'three';
import { useReducedMotion } from '../useReducedMotion';
import { MORPHS, bodyShape, characterGeometry, readLibrary, restFace } from './assemble';

// Um concorrente montado a partir de uma receita (shared/players/catalog.json).
//   recipe  { body, head, hair, …, colors }
//   mood    'idle' | 'answered' | 'buzz' | 'correct' | 'wrong' | 'win' | 'lose'
//   dimmed  apagado (equipa desligada ou fora de jogo)
// Pés em y=0, virado para +Z, ~2,5 unidades de altura.

const MODEL = `${import.meta.env.BASE_URL}models/players/parts.glb`;
const FADE = 0.22;

// once = toca uma vez e volta a Idle com a expressão `face`
const MOODS = {
  idle: { loop: 'Idle' },
  answered: { loop: 'Answered' },
  buzz: { once: 'Buzz', face: { smile: 0.3, browsDown: 0.4 } },
  correct: { once: 'Correct', face: { smile: 0.9, browsUp: 0.4 } },
  wrong: { once: 'Wrong', face: { frown: 0.8, browsUp: 0.3 } },
  win: { loop: 'Win' },
  lose: { loop: 'Lose' },
};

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
  return { model, skeleton, face, mixer: new AnimationMixer(model), meshes: null, material: makeMaterial(), current: null };
}

export function PlayerCharacter({ recipe, mood = 'idle', dimmed = false }) {
  const library = useLibrary();
  const reducedMotion = useReducedMotion();
  // o servidor reenvia a mesma receita em cada sync: só interessa se mudar mesmo
  const recipeKey = JSON.stringify(recipe);
  const look = useMemo(() => JSON.parse(recipeKey), [recipeKey]);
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
    return () => rig.model.remove(...meshes);
  }, [library, look]);

  useEffect(() => {
    rigRef.current.material.color.set(dimmed ? '#5f7178' : '#ffffff');
  }, [library, dimmed]);

  useEffect(() => {
    const rig = rigRef.current;
    const play = (name, once) => {
      const clip = library.clips.find((c) => c.name === name);
      const next = rig.mixer.clipAction(clip);
      if (rig.current === next && !once) return;
      next.reset().setLoop(once ? LoopOnce : LoopRepeat, once ? 1 : Infinity);
      next.clampWhenFinished = true;
      // cada um respira ao seu ritmo
      if (!once) next.time = name === 'Win' ? 0 : Math.random() * clip.duration;
      next.setEffectiveTimeScale(reducedMotion ? 0.5 : 1).setEffectiveWeight(1).play();
      if (rig.current && rig.current !== next) next.crossFadeFrom(rig.current, FADE, false);
      rig.current = next;
    };
    const cue = MOODS[mood] || MOODS.idle;
    // movimento reduzido: só poses calmas, a reação fica na expressão
    if (reducedMotion && (cue.once || mood === 'win')) play('Idle');
    else play(cue.once || cue.loop, !!cue.once);
    const settle = ({ action }) => action === rig.current && play('Idle');
    rig.mixer.addEventListener('finished', settle);
    return () => rig.mixer.removeEventListener('finished', settle);
  }, [library, mood, reducedMotion]);

  useFrame(({ clock }, rawDelta) => {
    const rig = rigRef.current;
    if (!rig?.meshes) return;
    const delta = Math.min(rawDelta, 0.1);
    const now = live.current;
    const time = clock.elapsedTime;
    rig.mixer.update(delta);

    if (time > now.blinkAt + 0.16) now.blinkAt = time + 1.5 + Math.random() * 3.5;
    const blink = Math.max(0, 1 - Math.abs(time - now.blinkAt - 0.08) / 0.08);
    const settled = rig.current?.getClip().name === 'Idle';
    const feeling = settled ? MOODS[mood]?.face : null;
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
