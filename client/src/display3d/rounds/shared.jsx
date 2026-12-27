/* eslint-disable react-refresh/only-export-components */
import { Component, Suspense, useCallback, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { Billboard } from '@react-three/drei';
import { Vector3 } from 'three';
import { stageNow } from '../../state/stageClock';
import { PlayerCharacter } from '../players/PlayerCharacter';
import { fitText, themeColor, useCanvasTexture } from '../useCanvasTexture';

// Peças partilhadas pelos palcos 3D das rondas (display3d/rounds/<ronda>/).

export const teamHex = (team) => themeColor(`--color-team-${Math.abs(team.colorId ?? 0) % 8}`);

// Milissegundos desde que a fase atual começou, pelo relógio do servidor. Com
// prazo usa-se o prazo; sem prazo, o startedAt da fase (igual depois de religar).
// Em pausa o tempo não anda. As animações dos palcos são função deste valor — a TV
// nunca decide nada, só desenha.
export function phaseElapsedMs(round) {
  if (!round) return 0;
  const now = stageNow();
  if (round.deadline && round.durationMs) return Math.max(0, round.durationMs - (round.deadline - now));
  return Math.max(0, now - (round.startedAt || round.serverTime || now));
}

export const clamp01 = (value) => Math.min(1, Math.max(0, value));
export const smooth = (value) => {
  const x = clamp01(value);
  return x * x * (3 - 2 * x);
};

class FigureBoundary extends Component {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch(error) {
    console.error('Personagem indisponível:', error);
  }

  render() {
    return this.state.failed ? this.props.fallback : this.props.children;
  }
}

// Boneco simples na cor da equipa: enquanto o modelo carrega, se falhar, ou
// para equipas sem personagem.
function StandIn({ color, dimmed }) {
  const tint = dimmed ? '#5f7178' : color;
  return (
    <group>
      <mesh position={[0, 0.72, 0]}>
        <capsuleGeometry args={[0.32, 0.72, 6, 16]} />
        <meshStandardMaterial color={tint} roughness={0.6} />
      </mesh>
      <mesh position={[0, 1.66, 0]}>
        <sphereGeometry args={[0.3, 20, 16]} />
        <meshStandardMaterial color={tint} roughness={0.5} />
      </mesh>
    </group>
  );
}

// Etiqueta com o nome da equipa, sempre virada para a câmara.
export function NameTag({ team, y = 2.3, width = 1.2, dimmed = false }) {
  const color = teamHex(team);
  const draw = useCallback(
    (ctx, w, h) => {
      const r = h / 2;
      ctx.fillStyle = dimmed ? '#4a5a60' : color;
      ctx.beginPath();
      ctx.roundRect(4, 4, w - 8, h - 8, r);
      ctx.fill();
      ctx.lineWidth = 6;
      ctx.strokeStyle = 'rgba(255,255,255,0.9)';
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.shadowColor = 'rgba(0,0,0,0.55)';
      ctx.shadowBlur = 6;
      fitText(ctx, team.name || '?', { x: w / 2, y: h * 0.54, maxWidth: w - 44, size: 58, font: '"Nunito"', weight: '900' });
    },
    [team.name, color, dimmed]
  );
  const texture = useCanvasTexture(384, 96, draw);
  return (
    <Billboard position={[0, y, 0]}>
      <mesh>
        <planeGeometry args={[width, width / 4]} />
        <meshBasicMaterial map={texture} transparent toneMapped={false} depthWrite={false} />
      </mesh>
    </Billboard>
  );
}

// Uma equipa em cena: personagem (ou boneco) + etiqueta. Pés em y=0, virada
// para +Z, ~2 unidades de altura. Quem a move é o palco (grupo pai).
//   mood    ver PlayerCharacter
//   stance  'free' (de pé, braços soltos) | 'desk' (há um tampo à frente)
//   motion  ref de makeMotion(); por omissão, o do <Mover>/<Puppet> que a envolve
export function Figure({ team, mood = 'idle', stance = 'free', motion = null, dimmed = false, tag = true, scale = 0.8 }) {
  const standIn = <StandIn color={teamHex(team)} dimmed={dimmed} />;
  return (
    <group>
      <group scale={scale}>
        {team.character ? (
          <FigureBoundary fallback={standIn}>
            <Suspense fallback={standIn}>
              <PlayerCharacter recipe={team.character} mood={mood} stance={stance} motion={motion} dimmed={dimmed} />
            </Suspense>
          </FigureBoundary>
        ) : (
          standIn
        )}
      </group>
      {tag && <NameTag team={team} y={2.75 * scale} dimmed={dimmed} />}
    </group>
  );
}

// ── Etiquetas sem sobreposições ───────────────────────────────────────
// Camada de etiquetas em píxeis de ecrã (tamanho constante, sempre por cima da
// cena). Cada etiqueta quer ficar junto à sua personagem; quando isso taparia
// outra etiqueta, uma cara ou o HUD, vai para o lugar livre mais próximo e fica
// ligada à dona por uma linha. Elementos do HUD com `data-tag-keepout` contam
// como obstáculos ("top" = barra a toda a largura: baixa o topo da zona livre).

const REF_HEIGHT = 900; // as medidas abaixo são para uma TV de 900 px de altura

// Nome comprido → duas linhas equilibradas.
function nameLines(name) {
  const text = (name || '?').trim();
  if (text.length <= 13 || !text.includes(' ')) return [text];
  const words = text.split(/\s+/);
  let best = [text];
  let widest = text.length;
  for (let i = 1; i < words.length; i++) {
    const lines = [words.slice(0, i).join(' '), words.slice(i).join(' ')];
    const size = Math.max(lines[0].length, lines[1].length);
    if (size < widest) [best, widest] = [lines, size];
  }
  return best;
}

function tagLayout(tag) {
  const lines = nameLines(tag.team.name);
  const nameW = Math.min(224, Math.max(76, Math.max(...lines.map((line) => line.length)) * 11.2 + 26));
  const nameH = lines.length * 20 + 9;
  const valueW = tag.value ? Math.min(170, Math.max(76, tag.value.text.length * 15.5 + 24)) : 0;
  const valueH = tag.value ? 36 : 0;
  return { lines, nameW, nameH, valueW, valueH, w: Math.ceil(Math.max(nameW, valueW)), h: nameH + valueH };
}

const clampTo = (value, lo, hi) => Math.max(lo, Math.min(Math.max(lo, hi), value));
const overlap = (a, b) =>
  Math.max(0, Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0)) * Math.max(0, Math.min(a.y1, b.y1) - Math.max(a.y0, b.y0));
const boxAt = (x, y, w, h) => ({ x0: x - w / 2, x1: x + w / 2, y0: y - h / 2, y1: y + h / 2 });
const lineHits = (x0, y0, x1, y1, box) => {
  for (let i = 1; i < 10; i++) {
    const x = x0 + ((x1 - x0) * i) / 10;
    const y = y0 + ((y1 - y0) * i) / 10;
    if (x > box.x0 && x < box.x1 && y > box.y0 && y < box.y1) return true;
  }
  return false;
};

// Lugares possíveis: por cima da cabeça, por baixo dos pés (várias filas e
// colunas) e ao lado do corpo.
const COLUMNS = [0, -0.5, 0.5, -1.02, 1.02, -1.6, 1.6, -2.2, 2.2, -3, 3];
const SLOTS = [
  ...['above', 'below'].flatMap((place) => Array.from({ length: 9 }, (_, row) => COLUMNS.map((column) => ({ place, row, column }))).flat()),
  ...[0.5, 0.2, 0.8, 1].flatMap((level) => [0, 0.5, 1.05].flatMap((away) => [-1, 1].map((side) => ({ place: 'side', level, away, side })))),
];

function slotCenter(item, slot) {
  const { top, foot, w, h, body } = item;
  if (slot.place === 'side') {
    return { x: top.x + slot.side * ((body.x1 - body.x0) / 2 + 5 + w * (0.5 + slot.away)), y: top.y + (foot.y - top.y) * slot.level };
  }
  const shift = slot.row * Math.min(h, 40) * 0.6;
  return { x: top.x + slot.column * w, y: slot.place === 'below' ? foot.y + h / 2 + 3 + shift : top.y - h / 2 - 3 - shift };
}

// Ponto do corpo mais próximo da etiqueta (de onde parte a linha).
const lineStart = (item, x, y) => ({
  x: item.top.x + clampTo(x - item.top.x, -item.top.scale * 0.2, item.top.scale * 0.2),
  y: clampTo(y, item.top.y + (item.foot.y - item.top.y) * 0.08, item.foot.y),
});

const SOLVE_EVERY = 0.1; // segundos entre arranjos; entretanto as etiquetas seguem as donas

// Um arranjo novo só substitui o anterior se for claramente melhor.
const RESHUFFLE = 80;

// Escolhe o lugar de cada etiqueta. `items`: { w, h, top, foot, head, body,
// prefer, strict, slot } em píxeis; `solids`: [{ box, weight }]. Escreve
// item.x/item.y/item.slot. Função pura da geometria (mais `slot`, o lugar
// anterior, que dá inércia: não salta entre lugares equivalentes).
export function placeTags(items, solids, safe) {
  const fresh = items.every((item) => item.slot === -1);
  const keep = arrange(items, solids, safe);
  if (fresh) return;
  const kept = items.map(({ slot, x, y }) => ({ slot, x, y }));
  for (const item of items) item.slot = -1;
  if (arrange(items, solids, safe) + RESHUFFLE < keep) return;
  items.forEach((item, i) => Object.assign(item, kept[i]));
}

// Melhora uma etiqueta de cada vez, três voltas; devolve o custo total.
function arrange(items, solids, safe) {
  for (const item of items) item.box = null;
  for (let pass = 0; pass < 3; pass++) {
    for (const item of items) {
      const { w, h, body } = item;
      const area = w * h;
      let best = Infinity;
      let chosen = null;
      SLOTS.forEach((slot, index) => {
        const wanted = slotCenter(item, slot);
        const x = clampTo(wanted.x, safe.x0 + w / 2, safe.x1 - w / 2);
        const y = clampTo(wanted.y, safe.y0 + h / 2, safe.y1 - h / 2);
        const gapX = Math.max(0, body.x0 - (x + w / 2), x - w / 2 - body.x1);
        const gapY = Math.max(0, body.y0 - (y + h / 2), y - h / 2 - body.y1);
        const offX = slot.place === 'side' ? 0 : Math.abs(x - item.top.x);
        let cost = Math.hypot(gapX, gapY) + offX * 0.5;
        if (slot.place !== (item.prefer || 'above')) cost += item.strict ? 500 : 45;
        if (index === item.slot) cost -= 30;
        if (cost >= best) return;
        const box = boxAt(x, y, w + 6, h + 6);
        const from = lineStart(item, x, y);
        const crosses = (target) => lineHits(from.x, from.y, x, y, target);
        for (const other of items) {
          if (other !== item && other.box) {
            const hit = overlap(box, other.box);
            if (hit) cost += 500 + (hit / area) * 3000;
            if (crosses(other.box)) cost += 140;
          }
          const face = overlap(box, other.head);
          if (face) cost += 260 + (face / area) * 2500;
          if (cost >= best) return;
          cost += (overlap(box, other.body) / area) * (other === item ? 60 : 260);
          if (other !== item && crosses(other.head)) cost += 90;
        }
        for (const solid of solids) {
          const hit = overlap(box, solid.box);
          if (hit) cost += solid.weight * (0.25 + hit / area);
          if (solid.weight > 1000 && crosses(solid.box)) cost += 300;
        }
        if (cost < best) {
          best = cost;
          chosen = { slot: index, x, y, box, cost: index === item.slot ? cost + 30 : cost };
        }
      });
      Object.assign(item, chosen);
    }
  }
  return items.reduce((sum, item) => sum + item.cost, 0);
}

// Todas as etiquetas usam uma textura do mesmo tamanho (o texto muda sem piscar).
const PLATE_W = 228;
const PLATE_H = 88;
const PLATE_DPR = 3;

function TagPlate({ tag, layout }) {
  const { lines, nameW, nameH, valueW, valueH, w, h } = layout;
  const color = teamHex(tag.team);
  const { dimmed } = tag;
  const { text, bg, fg, border } = tag.value || {};
  const nameKey = lines.join('\n');
  const draw = useCallback(
    (ctx) => {
      ctx.scale(PLATE_DPR, PLATE_DPR);
      ctx.translate((PLATE_W - w) / 2, (PLATE_H - h) / 2);
      ctx.lineWidth = 2.5;
      ctx.fillStyle = dimmed ? '#4a5a60' : color;
      ctx.strokeStyle = 'rgba(255,255,255,0.95)';
      ctx.beginPath();
      ctx.roundRect((w - nameW) / 2 + 1.5, valueH + 1.5, nameW - 3, nameH - 3, 13);
      ctx.fill();
      ctx.stroke();
      ctx.save();
      ctx.fillStyle = '#ffffff';
      ctx.shadowColor = 'rgba(0,0,0,0.6)';
      ctx.shadowBlur = 4;
      nameKey.split('\n').forEach((line, i) => {
        fitText(ctx, line, { x: w / 2, y: valueH + 15.5 + i * 20, maxWidth: nameW - 16, size: 19, font: '"Nunito"', weight: '900' });
      });
      ctx.restore();
      if (!text) return;
      ctx.fillStyle = bg;
      ctx.strokeStyle = border;
      ctx.beginPath();
      ctx.roundRect((w - valueW) / 2 + 1.5, 1.5, valueW - 3, valueH - 2, 9);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = fg;
      fitText(ctx, text, { x: w / 2, y: valueH * 0.55, maxWidth: valueW - 14, size: 25 });
    },
    [nameKey, color, dimmed, text, bg, fg, border, w, h, nameW, nameH, valueW, valueH]
  );
  const texture = useCanvasTexture(PLATE_W * PLATE_DPR, PLATE_H * PLATE_DPR, draw);
  return (
    <mesh renderOrder={21} frustumCulled={false}>
      <planeGeometry args={[PLATE_W, PLATE_H]} />
      <meshBasicMaterial map={texture} transparent toneMapped={false} fog={false} depthTest={false} depthWrite={false} />
    </mesh>
  );
}

const probe = new Vector3();

// `tags`: [{ id, team, read, value?, prefer?, strict?, size?, tall?, dimmed? }] —
//   read(out)  escreve em `out` os pés da personagem (mundo); false = não mostrar
//   value      { text, bg, fg, border }: placa com um valor por cima do nome
//   prefer     'above' (por omissão) | 'below' | 'side'; strict = só sai daí em último caso
//   size       fator de tamanho; tall = altura da personagem (m)
// `solids(project)` devolve obstáculos extra [{ box, weight }] em píxeis, com
// project(x, y, z) → { x, y, scale, depth } (scale = píxeis por metro nesse ponto).
export function TagLayer({ tags, solids, reducedMotion }) {
  const layer = useRef(null);
  const nodes = useRef({});
  const state = useRef({});
  const keepouts = useRef({ at: 0, top: 0, boxes: [] });
  const solved = useRef({ at: -1, tags: null });
  const gl = useThree((three) => three.gl);
  const plates = useMemo(() => tags.map((tag) => ({ tag, layout: tagLayout(tag) })), [tags]);

  useFrame(({ camera, size, clock }, rawDelta) => {
    if (!layer.current) return;
    const { width: W, height: H } = size;
    const unit = H / REF_HEIGHT;
    camera.updateMatrixWorld();
    camera.updateProjectionMatrix();
    const P = camera.projectionMatrix.elements;

    // a camada anda colada à câmara, em píxeis (origem no canto superior esquerdo, y para cima)
    const sx = 2 / (P[0] * W);
    const sy = 2 / (P[5] * H);
    layer.current.matrix.makeScale(sx, sy, 1).setPosition((-1 + P[8]) / P[0], (1 + P[9]) / P[5], -1);
    layer.current.matrix.premultiply(camera.matrixWorld);
    layer.current.matrixWorldNeedsUpdate = true;

    const project = (x, y, z) => {
      probe.set(x, y, z).applyMatrix4(camera.matrixWorldInverse);
      const depth = Math.max(0.01, -probe.z);
      const scale = (P[5] * H) / (2 * depth);
      probe.applyMatrix4(camera.projectionMatrix);
      return { x: ((probe.x + 1) / 2) * W, y: ((1 - probe.y) / 2) * H, scale, depth };
    };

    // o HUD mede-se de vez em quando (as animações dele duram pouco)
    const zones = keepouts.current;
    if (!zones.at || clock.elapsedTime - zones.at > 0.25) {
      zones.at = clock.elapsedTime || 0.001;
      const canvas = gl.domElement.getBoundingClientRect();
      zones.top = 0;
      zones.boxes = [];
      for (const element of document.querySelectorAll('[data-tag-keepout]')) {
        const rect = element.getBoundingClientRect();
        if (!rect.width) continue;
        const box = { x0: rect.left - canvas.left, x1: rect.right - canvas.left, y0: rect.top - canvas.top, y1: rect.bottom - canvas.top };
        if (element.dataset.tagKeepout === 'top') zones.top = Math.max(zones.top, box.y1);
        else zones.boxes.push({ box, weight: 6000 });
      }
    }
    const pad = 10 * unit;
    const safe = { x0: pad, x1: W - pad, y0: zones.top + pad, y1: H - pad };

    const items = [];
    for (const { tag, layout } of plates) {
      const node = nodes.current[tag.id];
      if (!node) continue;
      const seen = tag.read(probe);
      const { x, y, z } = probe;
      const tall = tag.tall || 1.75;
      const foot = seen && project(x, y, z);
      const top = seen && project(x, y + tall, z);
      const hidden = !seen || top.x < 0 || top.x > W || top.y < 0 || foot.y > H + 40 * unit
        || zones.boxes.some(({ box }) => top.x > box.x0 && top.x < box.x1 && top.y > box.y0 && top.y < box.y1);
      node.group.visible = !hidden;
      if (hidden) {
        delete state.current[tag.id];
        continue;
      }
      const scale = unit * (tag.size || 1);
      const px = top.scale;
      const memory = (state.current[tag.id] ||= { slot: -1, dx: null, dy: null });
      items.push({
        tag, node, memory, scale, foot, top,
        slot: memory.slot,
        prefer: tag.prefer,
        strict: tag.strict,
        w: layout.w * scale,
        h: layout.h * scale,
        head: boxAt(top.x, top.y + tall * 0.24 * px, 0.62 * px, tall * 0.42 * px),
        body: { x0: top.x - 0.34 * px, x1: top.x + 0.34 * px, y0: top.y, y1: foot.y },
      });
    }
    const last = solved.current;
    if (last.tags !== tags || clock.elapsedTime - last.at > SOLVE_EVERY || items.some((item) => item.slot === -1)) {
      solved.current = { at: clock.elapsedTime, tags };
      placeTags(items, [...zones.boxes, ...(solids?.(project) || [])], safe);
      for (const { memory, slot, x, y, top } of items) Object.assign(memory, { slot, goalX: x - top.x, goalY: y - top.y });
    }

    const k = reducedMotion ? 1 : 1 - Math.exp(-12 * Math.min(rawDelta, 0.25));
    for (const { node, memory, scale, top, ...item } of items) {
      const { w, h } = item;
      const { goalX, goalY } = memory;
      if (memory.dx === null) Object.assign(memory, { dx: goalX, dy: goalY });
      memory.dx += (goalX - memory.dx) * k;
      memory.dy += (goalY - memory.dy) * k;
      const px = clampTo(top.x + memory.dx, safe.x0 + w / 2, safe.x1 - w / 2);
      const py = clampTo(top.y + memory.dy, safe.y0 + h / 2, safe.y1 - h / 2);
      node.plate.position.set(px, -py, 0);
      node.plate.scale.set(scale, scale, 1);
      // linha até à dona, só quando a etiqueta teve de se afastar
      const from = lineStart({ top, foot: item.foot }, px, py);
      const endX = clampTo(from.x, px - w * 0.4, px + w * 0.4);
      const endY = clampTo(from.y, py - h / 2, py + h / 2);
      const length = Math.hypot(endX - from.x, endY - from.y);
      node.line.visible = length > 14 * unit;
      node.line.position.set((endX + from.x) / 2, -(endY + from.y) / 2, 0);
      node.line.rotation.z = Math.atan2(from.y - endY, endX - from.x);
      node.line.scale.set(length, 1, 1);
      node.line.children[0].scale.y = 5 * unit;
      node.line.children[1].scale.y = 2.4 * unit;
    }
  });

  return (
    <group ref={layer} matrixAutoUpdate={false}>
      {plates.map(({ tag, layout }) => (
        <group
          key={tag.id}
          visible={false}
          ref={(group) => {
            if (group) nodes.current[tag.id] = { group, line: group.children[0], plate: group.children[1] };
            else delete nodes.current[tag.id];
          }}
        >
          <group>
            {['#04121a', teamHex(tag.team)].map((color, i) => (
              <mesh key={i} renderOrder={19 + i} frustumCulled={false}>
                <planeGeometry args={[1, 1]} />
                <meshBasicMaterial color={color} transparent toneMapped={false} fog={false} depthTest={false} depthWrite={false} />
              </mesh>
            ))}
          </group>
          <group>
            <TagPlate tag={tag} layout={layout} />
          </group>
        </group>
      ))}
    </group>
  );
}
