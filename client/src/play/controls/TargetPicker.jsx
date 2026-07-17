import { sendPick } from '../../net/socket';
import { haptics } from '../../lib/haptics';
import { useStore } from '../../state/store';
import { TeamAvatar } from '../../ui/TeamAvatar';
import { TimerRing } from '../../ui/TimerRing';

// Escolha de equipa-alvo: vítima do Ladrão (kind='victim') ou passe da
// Bomba (kind='pass'). Lista todas menos a própria.
export function TargetPicker({ kind, title, subtitle, deadline, totalMs, excludeTeamIds = [] }) {
  const teams = useStore((s) => s.teams);
  const identity = useStore((s) => s.identity);
  const candidates = teams.filter(
    (t) => t.teamId !== identity?.teamId && !excludeTeamIds.includes(t.teamId)
  );

  return (
    <div className="flex flex-1 flex-col justify-center gap-4 p-6 animate-scene-in">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="font-display text-xl text-accent">{title}</h2>
          {subtitle && <p className="text-sm text-white/60">{subtitle}</p>}
        </div>
        {deadline && <TimerRing deadline={deadline} totalMs={totalMs} size={56} />}
      </div>

      <div className="flex flex-col gap-3">
        {candidates.map((team) => (
          <button
            key={team.teamId}
            onClick={() => {
              haptics.lockIn();
              sendPick(kind, team.teamId);
            }}
            className="flex items-center gap-3 rounded-2xl border border-stage-line bg-stage-800 px-4 py-3 transition-all active:scale-95 hover:border-accent"
          >
            <TeamAvatar team={team} size="md" />
            <span className="min-w-0 flex-1 truncate text-left font-bold text-lg">{team.name}</span>
            <span className="font-display text-xl text-accent">{team.score}</span>
          </button>
        ))}
      </div>
    </div>
  );
}
