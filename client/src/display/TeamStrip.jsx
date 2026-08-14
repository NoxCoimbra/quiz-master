import { useStore } from '../state/store';
import { TeamAvatar } from '../ui/TeamAvatar';
import { ScoreNumber } from '../ui/ScoreNumber';

// Faixa de equipas na TV — escala de 2 a 8 (cartões encolhem com o número).
// Durante uma pergunta mostra o "respondeu" ao vivo; num reveal mostra o delta.
export function TeamStrip({ reveal = null }) {
  const teams = useStore((s) => s.teams);
  const answeredTeamIds = useStore((s) => s.answeredTeamIds);

  const size = teams.length <= 4 ? 'lg' : teams.length <= 6 ? 'md' : 'sm';
  const perTeamReveal = reveal ? Object.fromEntries(reveal.map((p) => [p.teamId, p])) : null;

  return (
    <div className="flex w-full items-end justify-center gap-3 px-6">
      {teams.map((team, i) => {
        const answered = answeredTeamIds.includes(team.teamId);
        const mine = perTeamReveal?.[team.teamId];
        return (
          <div
            key={team.teamId}
            className={`relative flex flex-col items-center gap-1 rounded-2xl border px-3 py-2 transition-all animate-pop-in ${
              mine
                ? mine.correct
                  ? 'border-success bg-success/15'
                  : mine.answered
                    ? 'border-danger bg-danger/15'
                    : 'border-stage-line bg-stage-900/70 opacity-60'
                : answered
                  ? 'border-accent bg-accent/10'
                  : 'border-stage-line bg-stage-900/70'
            }`}
            style={{ animationDelay: `${i * 60}ms` }}
          >
            {answered && !perTeamReveal && (
              <span className="absolute -top-2 rounded-full bg-accent px-2 text-xs font-black text-stage-950">✓</span>
            )}
            {mine && mine.delta !== 0 && (
              <span
                className={`absolute -top-4 font-display text-xl animate-score-pop ${
                  mine.delta > 0 ? 'text-success' : 'text-danger'
                }`}
                style={{ animationDelay: `${i * 60}ms` }}
              >
                {mine.delta > 0 ? '+' : ''}
                {mine.delta}
              </span>
            )}
            <TeamAvatar team={team} size={size} showConnection />
            <div className={`max-w-24 truncate font-bold ${size === 'sm' ? 'text-xs' : 'text-sm'}`}>
              {team.name}
            </div>
            <ScoreNumber value={team.score} className="font-display text-accent" />
          </div>
        );
      })}
    </div>
  );
}
