import { Beam } from './rounds/effects';
import { Confetti } from './Confetti';
import { CHOOSER, formation } from './formation';
import { HostSpot } from './HostSpot';
import { Podiums } from './Podiums';
import { SetPiece } from './SetPiece';
import { CategoryBoard } from './sets/CategoryBoard';
import { Heist } from './sets/Heist';
import { RecapBoard } from './sets/RecapBoard';
import { Safes } from './sets/Safes';
import { Drum, Spotlight } from './sets/Spotlight';
import { THEME } from './theme';

const LOTTERY_MS = 1500;

// Tudo o que se passa no estúdio: sempre os mesmos atores, e as peças de cada
// fase a entrar e a sair à volta deles.
export function StudioShow({ show, teams, round, lockedIds, reducedMotion }) {
  const { scene, slots, standings } = show;
  const chooserId = round?.phaseData?.chooserTeamId;
  const stops = scene === 'category' && !show.landed ? Object.values(formation('category', { teams }).slots).map((slot) => slot.position) : [];
  const chooser = teams.findIndex((team) => team.teamId === chooserId);
  const focus = slots[show.focusTeamId]?.position;
  const lookAt = focus ? [focus[0], focus[1] + 1.4, focus[2]] : show.gaze;
  const leaders = (standings?.leaderIds || []).map((id) => slots[id]).filter(Boolean);

  return (
    <>
      <Podiums
        teams={teams}
        slots={slots}
        states={show.podiums}
        standings={standings}
        clockRound={show.clockRound}
        finale={show.finale}
        quiet={show.safes}
        entrance={scene === 'lobby'}
        reducedMotion={reducedMotion}
      />
      <HostSpot
        mark={show.host}
        mood={show.mood}
        talking={show.talking}
        lookAt={lookAt}
        line={show.line}
        glow={(THEME.lighting[show.lighting] || THEME.lighting.lobby).spotA}
        reducedMotion={reducedMotion}
      />

      <SetPiece open={scene === 'category'} from={[0, 6.5, 0]} reducedMotion={reducedMotion}>
        {scene === 'category' && <CategoryBoard round={round} reducedMotion={reducedMotion} />}
      </SetPiece>
      <SetPiece open={scene === 'category' && show.landed} from={[0, -0.6, 0]} seconds={0.35} reducedMotion={reducedMotion}>
        <Drum position={[CHOOSER.x, 0, CHOOSER.z]} top={CHOOSER.top} />
      </SetPiece>
      {scene === 'category' && chooser >= 0 && (
        <Spotlight stops={stops} target={show.landed ? slots[chooserId]?.position : null} round={round} slowMs={LOTTERY_MS} reducedMotion={reducedMotion} />
      )}

      <SetPiece open={show.safes} from={[0, 5, 0]} reducedMotion={reducedMotion}>
        <Safes teams={teams} slots={slots} round={round} lockedIds={lockedIds} reducedMotion={reducedMotion} />
      </SetPiece>
      {scene === 'steal' && <Heist round={round} slots={slots} reducedMotion={reducedMotion} />}
      <SetPiece open={scene === 'recap'} from={[0, 7.5, 0]} reducedMotion={reducedMotion}>
        {scene === 'recap' && <RecapBoard round={round} teams={teams} reducedMotion={reducedMotion} />}
      </SetPiece>

      {leaders.map(({ position }) => (
        <group key={position[0]} position={[position[0], 0, position[2]]}>
          <Beam color={THEME.lighting.celebrate.spotA} radius={1.15} height={13} opacity={0.3} />
        </group>
      ))}
      {scene === 'victory' && !reducedMotion && <Confetti />}
    </>
  );
}
