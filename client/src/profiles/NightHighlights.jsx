import { useStore } from '../state/store';
import { AWARDS } from './awards';

// Fim do jogo na TV: prémios da noite e conquistas acabadas de desbloquear.
export function NightHighlights({ gameResult }) {
  const teams = useStore((s) => s.teams);
  const { awards = [], unlocks = [] } = gameResult?.highlights || {};
  const nameOf = (teamId) => teams.find((team) => team.teamId === teamId)?.name;
  const shownAwards = awards.filter((a) => AWARDS[a.id] && nameOf(a.teamId));
  const shownUnlocks = unlocks.filter((u) => nameOf(u.teamId)).slice(0, 6);
  if (shownAwards.length + shownUnlocks.length === 0) return null;

  return (
    <div className="flex w-72 shrink-0 flex-col gap-4 animate-slide-up">
      <ul className="flex flex-col gap-3">
        {shownAwards.map(({ id, teamId, value }) => (
          <li key={id} className="flex items-center gap-3 rounded-2xl bg-stage-800 px-5 py-3">
            <span className="text-3xl" aria-hidden="true">{AWARDS[id].icon}</span>
            <span>
              <span className="block text-sm text-white/70">{AWARDS[id].title}</span>
              <span className="block font-bold">{nameOf(teamId)} · {AWARDS[id].format(value)}</span>
            </span>
          </li>
        ))}
      </ul>
      <ul className="flex flex-col gap-1.5 text-white/85">
        {shownUnlocks.map((u) => (
          <li key={`${u.teamId}-${u.id}`}>
            <span aria-hidden="true">{u.icon}</span> <b>{nameOf(u.teamId)}</b> {u.name}
          </li>
        ))}
      </ul>
    </div>
  );
}
