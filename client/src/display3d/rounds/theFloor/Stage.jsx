import { useCallback, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Color, MathUtils } from 'three';
import { Phase } from '../../../net/protocol';
import { Confetti } from '../../Confetti';
import { THEME } from '../../theme';
import { fitText, useCanvasTexture } from '../../useCanvasTexture';
import { Mover } from '../motion';
import { Figure, TagLayer, clamp01, phaseElapsedMs, smooth, teamHex } from '../shared';
import { BOARD_Z, GAP, PLINTH, TILE, TOP, anchorTiles, gridBefore, labelTiles, tileXZ } from './layout';

// O Território: o tabuleiro deitado no chão do estúdio, cada casa um bloco na
// cor do dono, com a personagem de cada equipa em cima do seu território.
// Escolha: o território do desafiador pulsa e os vizinhos ganham moldura.
// Duelo: os dois territórios sobem como plintos e o resto escurece.
// Resultado: o derrotado cai do tabuleiro e as casas dele viram, uma a uma,
// para a cor do vencedor. Tudo função do estado do servidor + tempo da fase.

const COLORS = THEME.rounds.theFloor;
const BLOCK = 1.0; // altura do bloco (quase todo abaixo do chão até subir)
const SINK_AT = 500; // ms depois do resultado: o derrotado cai
const FLIP_AT = 1300; // ms: vira a 1.ª casa conquistada
const FLIP_EVERY = 320;
const FLIP_MS = 650;
const STAND_Z = -TILE * 0.2; // a personagem fica na metade de trás da casa

function Tile({ position, color, fromColor, flipAtMs, rise, dim, pulse, ring, label, labelZ, round, reducedMotion, seed }) {
  const group = useRef(null);
  const block = useRef(null);
  const material = useRef(null);
  const frame = useRef(null);
  const now = useRef(null);
  const colors = useMemo(
    () => ({ to: new Color(color), from: new Color(fromColor || color), dark: new Color(COLORS.dim), out: new Color() }),
    [color, fromColor]
  );

  useFrame(({ clock }, rawDelta) => {
    if (!group.current) return;
    const delta = Math.min(rawDelta, 0.1);
    const k = reducedMotion ? 1 : 1 - Math.exp(-5 * delta);
    now.current ??= { rise, dim };
    now.current.rise = MathUtils.lerp(now.current.rise, rise, k);
    now.current.dim = MathUtils.lerp(now.current.dim, dim, k);

    let flip = 1;
    if (flipAtMs !== null) {
      flip = clamp01((phaseElapsedMs(round) - flipAtMs) / FLIP_MS);
      if (reducedMotion) flip = flip >= 0.5 ? 1 : 0;
    }
    const turning = flip > 0 && flip < 1;
    block.current.rotation.x = turning ? smooth(flip) * Math.PI : 0;
    group.current.position.y = now.current.rise + (turning ? Math.sin(flip * Math.PI) * 0.75 : 0);

    const time = clock.elapsedTime;
    colors.out.copy(flip < 0.5 ? colors.from : colors.to).lerp(colors.dark, now.current.dim);
    material.current.color.copy(colors.out);
    material.current.emissive.copy(colors.out);
    const glow = pulse && !reducedMotion ? 0.5 + Math.sin(time * 5 + seed) * 0.3 : pulse ? 0.6 : 0.3;
    material.current.emissiveIntensity = glow * (1 - now.current.dim * 0.7);
    frame.current.visible = ring;
    frame.current.material.opacity = reducedMotion ? 1 : 0.7 + Math.sin(time * 5) * 0.3;
  });

  return (
    <group ref={group} position={position}>
      <mesh ref={block} position={[0, TOP - BLOCK / 2, 0]}>
        <boxGeometry args={[TILE - GAP, BLOCK, TILE - GAP]} />
        <meshStandardMaterial ref={material} color={color} emissive={color} emissiveIntensity={0.3} roughness={0.45} metalness={0.1} />
      </mesh>
      {/* moldura quadrada (anel de 4 lados) por cima da casa */}
      <mesh ref={frame} position={[0, TOP + 0.02, 0]} rotation={[-Math.PI / 2, 0, 0]} visible={false}>
        <ringGeometry args={[(TILE - GAP) * 0.57, (TILE - GAP) * 0.7, 4, 1, Math.PI / 4]} />
        <meshBasicMaterial color={COLORS.frame} transparent toneMapped={false} depthWrite={false} />
      </mesh>
      {label && <TopicLabel topic={label} z={labelZ} />}
    </group>
  );
}

// "Álbuns & Artistas" → duas linhas, para as letras caberem grandes na casa.
function topicLines(topic) {
  const text = topic || '';
  const amp = text.indexOf(' & ');
  if (amp > 0) return [text.slice(0, amp + 2), text.slice(amp + 3)];
  if (text.length <= 12 || !text.includes(' ')) return [text];
  const spaces = [...text].map((char, i) => (char === ' ' ? i : -1)).filter((i) => i >= 0);
  const cut = spaces.sort((p, q) => Math.abs(p - text.length / 2) - Math.abs(q - text.length / 2))[0];
  return [text.slice(0, cut), text.slice(cut + 1)];
}

// Tema do território, escrito no chão: numa casa livre do território, ou à
// frente da personagem quando só há uma casa.
function TopicLabel({ topic, z }) {
  const draw = useCallback(
    (ctx, w, h) => {
      const lines = topicLines(topic);
      ctx.fillStyle = COLORS.labelBg;
      ctx.beginPath();
      ctx.roundRect(4, 4, w - 8, h - 8, 34);
      ctx.fill();
      ctx.fillStyle = COLORS.labelText;
      lines.forEach((line, i) => {
        const y = lines.length === 1 ? h * 0.53 : h * (i === 0 ? 0.31 : 0.73);
        fitText(ctx, line, { x: w / 2, y, maxWidth: w - 44, size: lines.length === 1 ? 120 : 100, font: '"Nunito"', weight: '900' });
      });
    },
    [topic]
  );
  const texture = useCanvasTexture(512, 256, draw);
  const width = TILE - GAP - 0.1;
  return (
    <mesh position={[0, TOP + 0.03, z]} rotation={[-Math.PI / 2, 0, 0]}>
      <planeGeometry args={[width, width / 2]} />
      <meshBasicMaterial map={texture} transparent toneMapped={false} depthWrite={false} />
    </mesh>
  );
}

// Uma equipa em cima do seu território. `sinkAtMs` = cai do tabuleiro (derrotada).
function Piece({ team, target, delay, mood, sinkAtMs, round, reducedMotion, spotsRef }) {
  const group = useRef(null);
  const level = useRef(null); // sobe e desce com a casa, à mesma cadência
  const spot = useRef({ x: target[0], z: target[2] });
  const [x, y, z] = target;

  useFrame((_, rawDelta) => {
    if (!group.current) return;
    const delta = Math.min(rawDelta, 0.1);
    level.current = MathUtils.lerp(level.current ?? y, y, reducedMotion ? 1 : 1 - Math.exp(-5 * delta));
    let drop = 0;
    if (sinkAtMs !== null) {
      const seconds = Math.max(0, phaseElapsedMs(round) - sinkAtMs) / 1000;
      drop = reducedMotion ? (seconds > 0 ? 9 : 0) : 6 * seconds * seconds;
    }
    group.current.visible = drop < 3.2;
    group.current.position.y = level.current - drop;
    // a etiqueta não cai com a personagem: fica no tabuleiro até ela desaparecer
    spotsRef.current[team.teamId] = { x: spot.current.x, y: level.current, z: spot.current.z + STAND_Z, visible: group.current.visible };
  });

  return (
    <group ref={group} visible={false}>
      <group position={[0, 0, STAND_Z]}>
        <Mover
          target={[x, 0, z]}
          delay={delay}
          pace="walk"
          within={2}
          action={sinkAtMs === null ? null : () => ({ name: 'Fall', time: (phaseElapsedMs(round) - sinkAtMs) / 1000 })}
          onPose={(pose) => Object.assign(spot.current, { x: pose.x, z: pose.z })}
          reducedMotion={reducedMotion}
        >
          <Figure team={team} mood={mood} dimmed={!team.connected} scale={0.72} tag={false} />
        </Mover>
      </group>
    </group>
  );
}

export function TheFloorStage({ round, teams, reducedMotion }) {
  const data = round.phaseData;

  const scene = useMemo(() => {
    if (!data?.grid) return null;
    const isPick = round.phase === Phase.DUEL_PICK;
    const isDuel = round.phase === Phase.DUEL && !!data.duel;
    const isReveal = round.phase === Phase.REVEAL;
    const result = isReveal && !data.final ? data.result : null;
    const final = isReveal && data.final;
    // no resultado desenha-se o mapa de ANTES; as casas conquistadas viram depois
    const grid = result ? gridBefore(data.grid, result) : data.grid;
    const teamOf = (id) => teams.find((team) => team.teamId === id);
    const hexOf = (id) => (id && teamOf(id) ? teamHex(teamOf(id)) : COLORS.empty);

    const duelists = isDuel
      ? [data.duel.challengerTeamId, data.duel.defenderTeamId]
      : isPick && data.state === 'matchup'
        ? [data.challengerTeamId, data.defenderTeamId]
        : [];
    const choosing = isPick && data.state === 'choose';
    const neighbours = choosing ? (data.neighbours || []).map((n) => n.teamId) : [];
    const activeId = isDuel ? data.duel.activeTeamId : null;
    const biggest = final ? (data.territory || []).filter((row) => row.biggest).map((row) => row.teamId) : [];

    const riseOf = (owner) => {
      if (!owner) return 0;
      if (duelists.includes(owner)) return PLINTH;
      if (choosing && owner === data.challengerTeamId) return 0.2;
      if (biggest.includes(owner)) return 0.3;
      return 0;
    };

    const anchors = anchorTiles(grid);
    const labels = labelTiles(grid, anchors);

    const tiles = grid.tiles.map((owner, i) => {
      const [x, z] = tileXZ(i, grid);
      const order = result ? result.tiles.indexOf(i) : -1;
      let dim = 0;
      if (!owner) dim = 0;
      else if (duelists.length) dim = duelists.includes(owner) ? 0 : 0.82;
      else if (choosing) dim = owner === data.challengerTeamId || neighbours.includes(owner) ? 0 : 0.6;
      return {
        key: i,
        position: [x, 0, z],
        color: hexOf(order >= 0 ? result.winnerTeamId : owner),
        fromColor: order >= 0 ? hexOf(result.loserTeamId) : null,
        flipAtMs: order >= 0 ? FLIP_AT + order * FLIP_EVERY : null,
        rise: riseOf(owner),
        dim,
        pulse: !!owner && ((choosing && owner === data.challengerTeamId) || owner === activeId || final || (result && owner === result.winnerTeamId)),
        ring: neighbours.includes(owner),
        label: owner && labels[owner] === i ? data.topics?.[owner] || null : null,
        labelZ: owner && anchors[owner] === i ? TILE * 0.24 : 0,
        seed: final ? teams.findIndex((team) => team.teamId === owner) * 1.7 : 0,
      };
    });

    // o vencedor muda-se para o meio do território novo quando as casas acabam de virar
    const anchorsAfter = result ? anchorTiles(data.grid) : anchors;
    const pieces = teams
      .filter((team) => anchors[team.teamId] !== undefined)
      .map((team) => {
        const id = team.teamId;
        const lost = !!result && id === result.loserTeamId;
        const [x, z] = tileXZ(lost ? anchors[id] : anchorsAfter[id] ?? anchors[id], grid);
        let mood = 'idle';
        if (result) mood = lost ? 'cower' : id === result.winnerTeamId ? 'win' : 'idle';
        else if (final) mood = biggest.includes(id) ? 'win' : 'idle';
        else if (isDuel) mood = id === activeId ? 'buzz' : duelists.includes(id) ? 'nervous' : 'idle';
        else if (duelists.includes(id)) mood = 'answered';
        else if (choosing && id === data.challengerTeamId) mood = 'buzz';
        return {
          team,
          target: [x, TOP + riseOf(id), z],
          mood,
          sinkAtMs: lost ? SINK_AT : null,
          // só se muda depois de as casas virarem
          delay: result ? (FLIP_AT + Math.min(3, result.tiles.length) * FLIP_EVERY) / 1000 : 0,
          duelist: duelists.includes(id),
        };
      });

    return { tiles, pieces, confetti: (final && biggest.length > 0) || !!result };
  }, [data, round.phase, teams]);

  // onde está cada personagem neste momento (escrito pelas Piece, lido pelas etiquetas)
  const spots = useRef({});
  const tags = useMemo(
    () =>
      (scene?.pieces || []).map(({ team, duelist }) => ({
        id: team.teamId,
        team,
        dimmed: !team.connected,
        prefer: 'side',
        tall: 1.6,
        size: duelist ? 1.25 : 1,
        read: (out) => {
          const spot = spots.current[team.teamId];
          if (!spot?.visible) return false;
          out.set(spot.x, spot.y, spot.z + BOARD_Z);
          return true;
        },
      })),
    [scene, spots]
  );
  // os temas escritos nas casas também não se tapam
  const solids = useCallback(
    (project) =>
      (scene?.tiles || []).filter((tile) => tile.label).map(({ position: [x, , z], rise, labelZ }) => {
        const at = project(x, TOP + rise, z + labelZ + BOARD_Z);
        const w = TILE * 0.42 * at.scale;
        const h = TILE * 0.18 * at.scale;
        return { box: { x0: at.x - w, x1: at.x + w, y0: at.y - h, y1: at.y + h }, weight: 420 };
      }),
    [scene]
  );

  if (!scene) return null;
  return (
    <>
    <group position={[0, 0, BOARD_Z]}>
      {/* base escura: o tabuleiro lê-se como uma peça só, pousada no chão do estúdio */}
      <mesh position={[0, 0.012, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[data.grid.cols * TILE + 0.5, data.grid.rows * TILE + 0.5]} />
        <meshBasicMaterial color={COLORS.base} toneMapped={false} />
      </mesh>
      {scene.tiles.map(({ key, ...tile }) => (
        <Tile key={key} {...tile} round={round} reducedMotion={reducedMotion} />
      ))}
      {scene.pieces.map(({ team, target, mood, sinkAtMs, delay }) => (
        <Piece key={team.teamId} team={team} target={target} delay={delay} mood={mood} sinkAtMs={sinkAtMs} spotsRef={spots} round={round} reducedMotion={reducedMotion} />
      ))}
      {scene.confetti && !reducedMotion && <Confetti count={data.final ? 140 : 70} />}
    </group>
    <TagLayer tags={tags} solids={solids} reducedMotion={reducedMotion} />
    </>
  );
}
