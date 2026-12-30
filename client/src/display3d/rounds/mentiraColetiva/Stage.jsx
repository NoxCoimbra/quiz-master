import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { MathUtils, Quaternion, Vector3 } from 'three';
import { Phase } from '../../../net/protocol';
import { useStore } from '../../../state/store';
import { Confetti } from '../../Confetti';
import { THEME } from '../../theme';
import { Actor, useBeats } from '../acting';
import { DeltaTag, Mover } from '../motion';
import { FIGURE, STEP, rowWidth, slotX } from './layout';
import { flatMarks, revealState } from './timeline';

// A Mentira Coletiva: todos em fila num estrado. Quem já escreveu mostra um papel
// dobrado; quando se sabe que uma mentira enganou alguém, cresce o nariz ao autor.

const COLORS = THEME.rounds.mentiraColetiva;
const FORWARD = new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), Math.PI / 2);

function Riser({ count }) {
  const width = rowWidth(count) + 0.6;
  return (
    <group>
      <mesh position={[0, STEP / 2, 0]}>
        <boxGeometry args={[width, STEP, 2.2]} />
        <meshStandardMaterial color={COLORS.floor} roughness={0.6} />
      </mesh>
      <mesh position={[0, STEP, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[width - 0.1, 2.1]} />
        <meshStandardMaterial color={COLORS.top} roughness={0.7} />
      </mesh>
      <mesh position={[0, STEP - 0.03, 1.12]}>
        <boxGeometry args={[width, 0.07, 0.05]} />
        <meshBasicMaterial color={COLORS.edge} toneMapped={false} />
      </mesh>
    </group>
  );
}

// Nariz preso à cara (segue os olhos do esqueleto), a apontar para o lado para se ver
// da plateia. `length` em metros; 0 = nariz normal, não se desenha.
function Nose({ length, side, reducedMotion }) {
  const holder = useRef(null);
  const stick = useRef(null);
  const tip = useRef(null);
  const now = useRef(0);
  const eyes = useRef(null);
  const scratch = useMemo(() => ({ a: new Vector3(), b: new Vector3(), q: new Quaternion(), p: new Quaternion() }), []);
  useFrame((_, rawDelta) => {
    const group = holder.current;
    if (!group) return;
    now.current = reducedMotion ? length : MathUtils.lerp(now.current, length, 1 - Math.exp(-3.2 * Math.min(rawDelta, 0.1)));
    group.visible = now.current > 0.02;
    if (!group.visible) return;
    const actor = group.parent;
    if (!eyes.current?.[0]?.parent) {
      const found = ['eye_L', 'eye_R'].map((name) => actor.getObjectByName(name));
      eyes.current = found[0] && found[1] ? found : null;
    }
    if (eyes.current) {
      const [left, right] = eyes.current;
      left.getWorldPosition(scratch.a);
      right.getWorldPosition(scratch.b);
      scratch.a.add(scratch.b).multiplyScalar(0.5);
      actor.worldToLocal(scratch.a);
      group.position.copy(scratch.a);
      left.parent.getWorldQuaternion(scratch.q);
      group.quaternion.copy(actor.getWorldQuaternion(scratch.p).invert().multiply(scratch.q));
    } else {
      group.position.set(0, 1.7 * FIGURE, 0.2);
    }
    stick.current.scale.y = now.current;
    stick.current.position.y = now.current / 2;
    tip.current.position.y = now.current;
  });
  return (
    <group ref={holder} visible={false}>
      <group position={[0, -0.09, 0.08]} rotation={[0, side * 0.95, 0]}>
        <group quaternion={FORWARD}>
          <mesh ref={stick}>
            <cylinderGeometry args={[0.042, 0.06, 1, 14]} />
            <meshStandardMaterial color={COLORS.nose} roughness={0.6} />
          </mesh>
          <mesh ref={tip}>
            <sphereGeometry args={[0.06, 14, 10]} />
            <meshStandardMaterial color={COLORS.tip} roughness={0.5} />
          </mesh>
        </group>
      </group>
    </group>
  );
}

// Papel dobrado à frente do peito: já escreveu (ou já votou).
function Note() {
  return (
    <group position={[0, 0.62, 0.55]} rotation={[-0.15, 0, 0.06]}>
      <mesh>
        <boxGeometry args={[0.5, 0.36, 0.02]} />
        <meshBasicMaterial color={COLORS.paper} toneMapped={false} />
      </mesh>
      {[0.08, 0, -0.08].map((y, i) => (
        <mesh key={y} position={[i === 2 ? -0.06 : 0, y, 0.012]}>
          <planeGeometry args={[i === 2 ? 0.24 : 0.36, 0.025]} />
          <meshBasicMaterial color={COLORS.ink} toneMapped={false} />
        </mesh>
      ))}
    </group>
  );
}

export function MentiraStage({ round, teams, reducedMotion }) {
  const answeredTeamIds = useStore((s) => s.answeredTeamIds);
  const data = round.phaseData || {};
  const isReveal = round.phase === Phase.REVEAL;
  const beat = useBeats(isReveal ? data.revealAt : null, flatMarks(data));
  const { shown, authored } = isReveal ? revealState(data, beat) : { shown: [], authored: [] };
  const paid = isReveal && data.paid;
  const count = teams.length;

  const stateOf = (id) => {
    if (!isReveal) return { mood: answeredTeamIds.includes(id) ? 'answered' : 'idle', nose: 0 };
    const mine = data.perTeam?.find((p) => p.teamId === id);
    const voted = data.options.find((o) => o.voterIds.includes(id));
    const wrote = data.options.find((o) => o.authorIds.includes(id));
    const fooled = wrote && authored.includes(wrote.id) ? wrote.voterIds.length : 0;
    const known = voted && shown.includes(voted.id);
    const mood = fooled ? 'win' : known ? (voted.truth ? 'correct' : 'wrong') : 'idle';
    return { mood, nose: fooled ? 0.35 + 0.14 * fooled : 0, delta: paid ? mine?.delta : 0 };
  };

  return (
    <group>
      <Riser count={count} />
      {teams.map((team, i) => {
        const { mood, nose, delta } = stateOf(team.teamId);
        const x = slotX(i, count);
        return (
          <Mover key={team.teamId} target={[x, STEP, 0]} reducedMotion={reducedMotion}>
            <Actor team={team} mood={mood} dimmed={!team.connected} scale={FIGURE} />
            <Nose length={nose} side={x > 0 ? -1 : 1} reducedMotion={reducedMotion} />
            {!isReveal && answeredTeamIds.includes(team.teamId) && <Note />}
            {delta > 0 && (
              <group position={[0, 0, 0.8]}>
                <DeltaTag text={`+${delta}`} y={0.4} reducedMotion={reducedMotion} />
              </group>
            )}
          </Mover>
        );
      })}
      {paid && data.perTeam?.some((p) => p.delta > 0) && !reducedMotion && <Confetti count={80} />}
    </group>
  );
}
