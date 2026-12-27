import {
  BufferAttribute, BufferGeometry, Color, SRGBColorSpace, Vector3,
} from 'three';
import CATALOG from '../../../../shared/players/catalog.json';

// Receita → geometria. Junta as peças escolhidas em duas malhas (cabeça com
// morphs, corpo sem) e pinta-as por vértice: 2 draw calls por concorrente, seja
// qual for a mistura. tools/players/assemble.py faz as mesmas contas para as
// folhas de arte — mudar um implica mudar o outro.

export const MORPHS = ['mouthOpen', 'smile', 'frown', 'blink', 'browsUp', 'browsDown'];
const PART_SLOTS = ['hair', 'face', 'facialHair', 'eyewear', 'top', 'bottom', 'shoes', 'accessory'];
const NOSE = [0, 1.785, 0.37];
const NOSED = new Set(['base/base', 'hair/wrestling-mask', 'hair/mohawk']);

export const partMeta = (slot, id) => CATALOG.parts[slot]?.[id] || {};
export const bodyShape = (recipe) => CATALOG.shapes.body[recipe.body];
export const restFace = (recipe) => MORPHS.map((name) => partMeta('face', recipe.face).rest?.[name] || 0);

const WARP_GROUPS = {
  head: ['head', 'hair', 'eye'],
  trunk: ['hips', 'spine', 'chest', 'clav', 'neck'],
  arm: ['uarm', 'fore'],
  leg: ['thigh', 'shin'],
};

// GLB → { peças, ossos, clips }, uma vez por ficheiro
export function readLibrary({ scene, animations, parser }) {
  const parts = {};
  let skeleton = null;
  scene.updateMatrixWorld(true);
  scene.traverse((node) => {
    if (!node.isSkinnedMesh) return;
    const { slot, part } = node.userData.slot ? node.userData : node.parent.userData;
    (parts[`${slot}/${part}`] ??= []).push({ material: node.material.name, geometry: node.geometry });
    skeleton ??= node.skeleton;
  });
  const groups = skeleton.bones.map((bone) =>
    Object.keys(WARP_GROUPS).find((group) => WARP_GROUPS[group].some((prefix) => bone.name.startsWith(prefix)))
  );
  const joint = (name) => new Vector3().setFromMatrixPosition(skeleton.bones.find((bone) => bone.name === name).matrixWorld);
  const shoulder = joint('uarm_L');
  const clips = {};
  animations.forEach((source, i) => {
    const clip = source.clone();
    // os pesos do rosto vêm uma vez por material: basta um, dirigido ao nó "Face"
    const face = clip.tracks.find((track) => track.name.endsWith('.morphTargetInfluences'));
    clip.tracks = clip.tracks.filter((track) => !track.name.endsWith('.morphTargetInfluences'));
    if (face) {
      face.name = 'Face.morphTargetInfluences';
      clip.tracks.push(face);
    }
    // loop, speed (andar/correr), beat, exit: ver tools/players/moves.py
    clips[clip.name] = { clip, duration: clip.duration, exit: clip.duration, ...parser.json.animations[i].extras };
  });
  return {
    parts, groups, clips, shoulder,
    armAxis: joint('hand_L').sub(shoulder).normalize(),
    root: skeleton.bones[0],
    boneNames: skeleton.bones.map((bone) => bone.name),
    unit: scene.userData.unit,
    cache: new Map(),
  };
}

// [[altura, escala x, escala z, desvio], …] com transições suaves entre nós
function profile(knots, y, out) {
  let i = 0;
  while (i < knots.length - 2 && y > knots[i + 1][0]) i++;
  const a = knots[i];
  const b = knots[Math.min(i + 1, knots.length - 1)];
  const s = a === b ? 0 : Math.min(1, Math.max(0, (y - a[0]) / (b[0] - a[0])));
  const k = s * s * (3 - 2 * s);
  for (let j = 0; j < 3; j++) out[j] = a[j + 1] + (b[j + 1] - a[j + 1]) * k;
  return out;
}

function makeWarp(library, recipe) {
  const head = CATALOG.shapes.head[recipe.head];
  const body = bodyShape(recipe);
  const { shoulder, armAxis: axis } = library;
  const nose = partMeta('face', recipe.face).nose;
  const k = [1, 1, 0];
  return (p, w, withNose) => {
    if (withNose && nose) {
      const d = [p.x - NOSE[0], p.y - NOSE[1], p.z - NOSE[2]];
      const q = (d[0] / 0.1) ** 2 + (d[1] / 0.125) ** 2 + (d[2] / 0.15) ** 2;
      const near = Math.exp(-q * q);
      p.x += d[0] * (nose[0] - 1) * near;
      p.z += d[2] * (nose[1] - 1) * near;
      p.y += d[1] * (nose[2] - 1) * near;
    }
    if (w.head) {
      profile(head, p.y, k);
      p.set(p.x * (1 + (k[0] - 1) * w.head), p.y + k[2] * w.head, p.z * (1 + (k[1] - 1) * w.head));
    }
    const { x, y, z } = p;
    if (w.trunk) {
      profile(body.profile, y, k);
      p.x += w.trunk * x * (k[0] - 1);
      p.z += w.trunk * (z * (k[1] - 1) - k[2]);
    }
    const side = x < 0 ? -1 : 1;
    if (w.arm) {
      const d = [x - shoulder.x * side, y - shoulder.y, z - shoulder.z];
      const along = d[0] * axis.x * side + d[1] * axis.y + d[2] * axis.z;
      const grow = w.arm * (body.arm - 1);
      p.x += grow * (d[0] - along * axis.x * side);
      p.y += grow * (d[1] - along * axis.y);
      p.z += grow * (d[2] - along * axis.z);
    }
    if (w.leg) {
      p.x += w.leg * (body.leg - 1) * (x - 0.163 * side);
      p.z += w.leg * (body.leg - 1) * z;
    }
  };
}

const parse = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);

// cor final de um material + brilho/recorte guardados no alfa (lidos no shader)
function paint(name, recipe) {
  const def = CATALOG.materials[name];
  let rgb = parse(def.hex ?? recipe.colors[def.color]).map((c) => c * (def.shade ?? 1));
  if (def.mix) {
    const other = parse(def.mix[0][0] === '#' ? def.mix[0] : recipe.colors[def.mix[0]]);
    rgb = rgb.map((c, i) => c + (other[i] - c) * def.mix[1]);
  }
  const color = new Color().setRGB(...rgb.map((c) => Math.min(1, c)), SRGBColorSpace);
  return [color.r, color.g, color.b, (def.rim === false ? 0 : 0.5) + 0.5 * Math.min(0.9, def.gloss ?? 0)];
}

function mergePieces(library, recipe, pieces, morphing) {
  const count = pieces.reduce((n, p) => n + p.geometry.attributes.position.count, 0);
  const position = new Float32Array(count * 3);
  const normal = new Float32Array(count * 3);
  const color = new Float32Array(count * 4);
  const skinIndex = new Uint8Array(count * 4);
  const skinWeight = new Float32Array(count * 4);
  const morphs = morphing ? MORPHS.map(() => new Float32Array(count * 3)) : [];
  const index = new Uint32Array(pieces.reduce((n, p) => n + p.geometry.index.count, 0));
  const warp = makeWarp(library, recipe);
  const { unit, groups } = library;
  const p = new Vector3();
  let base = 0;
  let cursor = 0;
  for (const { geometry, material, nosed } of pieces) {
    const { position: P, normal: N, skinIndex: J, skinWeight: W } = geometry.attributes;
    const rgba = paint(material, recipe);
    for (let i = 0; i < P.count; i++) {
      const at = base + i;
      const w = { head: 0, trunk: 0, arm: 0, leg: 0 };
      for (let j = 0; j < 4; j++) {
        const bone = J.getComponent(i, j);
        const weight = W.getComponent(i, j);
        skinIndex[at * 4 + j] = bone;
        skinWeight[at * 4 + j] = weight;
        if (groups[bone]) w[groups[bone]] += weight;
      }
      p.fromBufferAttribute(P, i).multiplyScalar(unit);
      warp(p, w, nosed);
      p.toArray(position, at * 3);
      p.fromBufferAttribute(N, i).normalize().toArray(normal, at * 3);
      color.set(rgba, at * 4);
    }
    geometry.morphAttributes.position?.forEach((M, m) => {
      for (let i = 0; i < M.count; i++) p.fromBufferAttribute(M, i).multiplyScalar(unit).toArray(morphs[m], (base + i) * 3);
    });
    for (let i = 0; i < geometry.index.count; i++) index[cursor++] = geometry.index.getX(i) + base;
    base += P.count;
  }
  const out = new BufferGeometry();
  out.setAttribute('position', new BufferAttribute(position, 3));
  out.setAttribute('normal', new BufferAttribute(normal, 3));
  out.setAttribute('color', new BufferAttribute(color, 4));
  out.setAttribute('skinIndex', new BufferAttribute(skinIndex, 4));
  out.setAttribute('skinWeight', new BufferAttribute(skinWeight, 4));
  out.setIndex(new BufferAttribute(index, 1));
  if (morphing) {
    out.morphAttributes.position = morphs.map((data) => new BufferAttribute(data, 3));
    out.morphTargetsRelative = true;
  }
  return out;
}

function buildGeometry(library, recipe) {
  const metas = PART_SLOTS.map((slot) => partMeta(slot, recipe[slot]));
  const swap = Object.assign({}, ...metas.map((meta) => meta.materials));
  const hidden = new Set(metas.flatMap((meta) => meta.hides || []));
  const pieces = ['base/base', ...PART_SLOTS.map((slot) => `${slot}/${recipe[slot]}`)].flatMap((key) =>
    (library.parts[key] || []) // "none" e "bald" não têm malha
      .filter(({ material }) => !(key.startsWith('face/') && hidden.has(material)))
      .map(({ geometry, material }) => ({
        geometry,
        material: swap[material] || material,
        nosed: NOSED.has(key) || key.startsWith('face/'),
      }))
  );
  const moving = ({ geometry }) => !!geometry.morphAttributes.position;
  return {
    head: mergePieces(library, recipe, pieces.filter(moving), true),
    body: mergePieces(library, recipe, pieces.filter((piece) => !moving(piece)), false),
  };
}

const CACHE_SIZE = 12;

// Receitas iguais partilham geometria. Deitar fora uma que ainda esteja em uso
// não faz mal: o three volta a enviá-la para a GPU no frame seguinte.
export function characterGeometry(library, recipe) {
  const key = JSON.stringify(recipe);
  const { cache } = library;
  const geometry = cache.get(key) || buildGeometry(library, recipe);
  cache.delete(key);
  cache.set(key, geometry);
  if (cache.size > CACHE_SIZE) {
    const [oldest, unused] = cache.entries().next().value;
    cache.delete(oldest);
    unused.head.dispose();
    unused.body.dispose();
  }
  return geometry;
}
