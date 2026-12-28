import { useCallback, useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import { Billboard } from '@react-three/drei';
import { MathUtils } from 'three';
import { Presenter } from './Presenter';
import { createActing, freeSpace } from './presenters/acting';
import { makeHostMotion } from './presenters/motion';
import { planTravel, turnTo } from './rounds/travel';
import { smooth } from './rounds/shared';
import { THEME } from './theme';
import { useCanvasTexture } from './useCanvasTexture';
import { fitBlock } from './sets/wrapText';

// O apresentador, a pé: vai de marca em marca, passeia por ali enquanto fala ou espera
// (presenters/acting.js decide o quê) e comenta num balão. O balão é 3D para o
// acompanhar na viagem.

const BEHIND = 1.7; // m
const BUBBLE = { width: 3, height: 0.94 };

function Bubble({ text, shift }) {
  const group = useRef(null);
  const age = useRef(0);
  const draw = useCallback(
    (ctx, w, h) => {
      const body = h * 0.8;
      // frase curta, balão estreito: não tapa o que está ao lado do apresentador
      ctx.font = '900 78px "Nunito", system-ui, sans-serif';
      const wide = Math.min(w - 20, Math.max(420, ctx.measureText(text).width + 110));
      ctx.fillStyle = THEME.bubble.fill;
      ctx.strokeStyle = THEME.bubble.line;
      ctx.lineWidth = 12;
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.roundRect((w - wide) / 2, 10, wide, body - 10, 54);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(w * 0.44, body - 7);
      ctx.lineTo(w * 0.5, h - 10);
      ctx.lineTo(w * 0.57, body - 7);
      ctx.fill();
      ctx.stroke();
      ctx.fillRect(w * 0.435, body - 20, w * 0.145, 16);
      ctx.fillStyle = THEME.bubble.ink;
      fitBlock(ctx, text, { x: w / 2, y: body / 2 + 6, maxWidth: w - 90, size: 78, font: '"Nunito"', weight: '900' });
    },
    [text]
  );
  const texture = useCanvasTexture(1024, 320, draw);
  useFrame((_, delta) => {
    if (!group.current) return;
    age.current += Math.min(delta, 0.2);
    const u = smooth(age.current / 0.3);
    group.current.scale.setScalar(Math.max(0.01, u * (1 + 0.12 * Math.sin(u * Math.PI))));
  });
  return (
    <group ref={group} position={[shift, 2.62, 0.5]}>
      <Billboard>
        <mesh position={[0, BUBBLE.height / 2, 0]} renderOrder={8}>
          <planeGeometry args={[BUBBLE.width, BUBBLE.height]} />
          <meshBasicMaterial map={texture} transparent toneMapped={false} depthTest={false} fog={false} />
        </mesh>
      </Billboard>
    </group>
  );
}

const HOME_TURN = 0.9; // rad: até onde roda o corpo para apontar a alguém
const STROLL = 0.78; // m/s a passear; de uma marca para outra vai a correr
const HURRY = { pace: 3.2, within: 2.6 };

export function HostSpot({ mark, mood, talking, lookAt, focusId = null, slots = {}, line, reducedMotion }) {
  const group = useRef(null);
  const body = useRef(null);
  const live = useRef(null);
  const motion = useRef(null);
  motion.current ??= makeHostMotion();
  const [act] = useState(() => createActing());

  useFrame((_, rawDelta) => {
    if (!group.current) return;
    const delta = Math.min(rawDelta, 0.1);
    const [x, , z] = mark.position;
    const markKey = `${x},${z}`;
    // 1.º frame: já está na marca
    live.current ??= { x, z, turn: mark.rotationY, markKey, key: `${x},${z}`, trip: null, spent: 0, turn0: 0, offset: 0 };
    const now = live.current;
    const channel = motion.current;
    const places = Object.values(slots).filter((slot) => slot.position[1] > -1);

    if (now.markKey !== markKey) now.offset = null; // mudou de cena: vai direto à marca nova
    const moving = !!now.trip;
    const cue = act(delta, {
      mood, talking, moving: moving || now.markKey !== markKey, focus: focusId, teams: places.length, reducedMotion,
      roam: freeSpace(mark, slots),
    });
    if (now.offset === null) cue.offset = 0;
    now.offset = cue.offset;
    const goal = [x + cue.offset, 0, z];
    const key = `${goal[0]},${goal[2]}`;
    if (key !== now.key) {
      const far = Math.abs(goal[0] - now.x) > 2;
      const from = [now.x, 0, now.z];
      // atravessar o palco faz-se por trás das equipas, nunca pelo meio delas
      const side = Math.sign(goal[0] - now.x);
      const via = far ? [[now.x + side * 0.7, 0, Math.min(now.z, z) - BEHIND], [goal[0] - side * 0.7, 0, Math.min(now.z, z) - BEHIND]] : [];
      const plan = planTravel([from, ...via, goal], far ? HURRY : { pace: now.markKey === markKey ? STROLL : 1.3 });
      Object.assign(now, { key, markKey, spent: 0, turn0: now.turn, trip: reducedMotion ? null : plan });
      if (reducedMotion) Object.assign(now, { x: goal[0], z: goal[2] });
    }

    let face = mark.rotationY;
    if (cue.act === 'Point' && lookAt && !now.trip) face = MathUtils.clamp(Math.atan2(lookAt[0] - now.x, lookAt[2] - now.z), -HOME_TURN, HOME_TURN);
    let speed = 0;
    let lean = 0;
    let turn = face;
    if (now.trip) {
      now.spent += delta;
      const pose = now.trip.at(now.spent, now.turn0, face);
      Object.assign(now, { x: pose.x, z: pose.z });
      if (pose.moving) ({ speed, lean, turn } = pose);
      else now.trip = null;
    }
    const before = now.turn;
    now.turn = reducedMotion ? face : turnTo(before, turn, 1 - Math.exp(-(speed ? 14 : 5) * delta));
    group.current.position.set(now.x, 0, now.z);
    body.current.rotation.set(lean, now.turn, 0, 'YXZ');

    const team = typeof cue.gaze === 'number' ? places[cue.gaze]?.position : null;
    Object.assign(channel, {
      speed,
      turning: speed || delta <= 0 ? 0 : Math.abs(turnTo(0, now.turn - before, 1)) / delta,
      act: cue.act,
      time: cue.time,
      look: (team && [team[0], team[1] + 1.6, team[2]]) || (cue.gaze !== 'audience' && lookAt) || [now.x * 0.6, 2, 14],
    });
  });

  return (
    <group ref={group} position={[mark.position[0], 0, mark.position[2]]}>
      <group ref={body} rotation={[0, mark.rotationY, 0]}>
        <Presenter mood={mood} talking={talking} motion={motion} />
      </group>
      {/* nas pontas do palco o balão chega-se para dentro, para não sair do plano */}
      {line && <Bubble key={line} text={line} shift={Math.abs(mark.position[0]) > 5.8 ? -0.3 * Math.sign(mark.position[0]) : 0} />}
    </group>
  );
}
