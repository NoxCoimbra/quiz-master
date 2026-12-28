import { useEffect } from 'react';
import { sendPick } from '../../net/socket';
import { haptics } from '../../lib/haptics';
import { useStore } from '../../state/store';
import { TeamAvatar } from '../../ui/TeamAvatar';
import { ControlHeader } from '../parts';

// Escolha de equipa-alvo: vítima do Ladrão (kind='victim') ou passe da
// Bomba (kind='pass'), rival ou aposta da Roleta (kind='challenge'). Lista todas menos a própria.
export function TargetPicker({ kind, title, subtitle, deadline, totalMs, excludeTeamIds = [], onPicked }) {
  const teams = useStore((s) => s.teams);
  const identity = useStore((s) => s.identity);
  const candidates = teams.filter(
    (t) => t.teamId !== identity?.teamId && !excludeTeamIds.includes(t.teamId)
  );

  useEffect(() => {
    haptics.yourTurn();
  }, []);

  return (
    <div className="flex flex-1 flex-col justify-center gap-5 p-5">
      <ControlHeader title={title} hint={subtitle} deadline={deadline} totalMs={totalMs} />

      <div className="stagger flex flex-col gap-3.5 short:grid short:grid-cols-2">
        {candidates.map((team) => (
          <button
            key={team.teamId}
            onClick={() => {
              haptics.lockIn();
              sendPick(kind, team.teamId);
              onPicked?.(team.teamId);
            }}
            className="key flex min-w-0 items-center gap-3 rounded-2xl px-3 py-2.5 text-cream"
          >
            <TeamAvatar team={team} size="md" />
            <span className="line-clamp-2 min-w-0 flex-1 text-left text-lg font-bold leading-tight [overflow-wrap:anywhere]">{team.name}</span>
            <span className="screen rounded-lg px-2.5 py-0.5 font-display text-xl tabular-nums text-accent">{team.score}</span>
          </button>
        ))}
      </div>
    </div>
  );
}
