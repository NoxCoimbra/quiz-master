import { useStore } from '../state/store';
import { TeamAvatar } from '../ui/TeamAvatar';
import { ScoreNumber } from '../ui/ScoreNumber';
import { t } from '../i18n';

// Faixa de equipas na TV — escala de 2 a 8 (cartões encolhem com o número).
// Durante uma pergunta mostra o "respondeu" ao vivo; num reveal mostra o delta.
// layout="auto": faixa em baixo em ecrãs estreitos, rail vertical à direita em
// lg+ (dentro do StageShell). layout="bottom": fica sempre em faixa (ex: lobby).
// hidePoints: não mostra pontos nem deltas (no Batoteiro denunciavam quem é).
export function TeamStrip({ reveal = null, layout = 'auto', hidePoints = false }) {
  const teams = useStore((s) => s.teams);
  const answeredTeamIds = useStore((s) => s.answeredTeamIds);
  const hostTeamId = useStore((s) => s.hostTeamId);

  const auto = layout === 'auto';
  const size = teams.length <= 4 ? 'lg' : teams.length <= 6 ? 'md' : 'sm';
  const perTeamReveal = reveal ? Object.fromEntries(reveal.map((p) => [p.teamId, p])) : null;

  return (
    <div
      className={`flex w-full items-end justify-center gap-3 px-6 ${
        auto ? 'lg:h-full lg:min-h-0 lg:w-56 lg:flex-col lg:items-stretch lg:justify-center lg:gap-2 lg:px-0' : ''
      }`}
    >
      {teams.map((team, i) => {
        const answered = answeredTeamIds.includes(team.teamId);
        const mine = perTeamReveal?.[team.teamId];
        return (
          <div
            key={team.teamId}
            className={`relative flex flex-col items-center gap-1 rounded-2xl border px-3 py-2 transition-all animate-pop-in ${
              auto ? 'lg:flex-row lg:items-center lg:gap-3' : ''
            } ${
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
            {team.teamId === hostTeamId && (
              <span className="absolute -left-1.5 -top-2 text-sm" title={t('anfitrião', 'host')}>👑</span>
            )}
            {mine && mine.delta !== 0 && !hidePoints && (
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
            <div className={`flex min-w-0 flex-col items-center ${auto ? 'lg:flex-1 lg:items-start' : ''}`}>
              <div
                className={`max-w-24 truncate font-bold ${size === 'sm' ? 'text-xs' : 'text-sm'} ${
                  auto ? 'lg:max-w-full' : ''
                }`}
              >
                {team.name}
              </div>
              {!hidePoints && <ScoreNumber value={team.score} className="font-display text-accent" />}
            </div>
          </div>
        );
      })}
    </div>
  );
}
