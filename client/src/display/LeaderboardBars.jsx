import { TEAM_COLORS } from '../config';
import { TeamAvatar } from '../ui/TeamAvatar';
import { ScoreNumber } from '../ui/ScoreNumber';

// Barras horizontais de classificação (fim de ronda / intervalos).
// staggered: revela de baixo para cima (último primeiro, 1.º por fim) — suspense BUZZ.
export function LeaderboardBars({ teams, staggered = false }) {
  const sorted = [...teams].sort((a, b) => b.score - a.score);
  const max = Math.max(1, ...sorted.map((t) => t.score));
  const n = sorted.length;
  const delayFor = (i) => (staggered ? (n - 1 - i) * 700 + (i === 0 ? 600 : 0) : i * 90);

  return (
    <div className="flex w-full max-w-3xl flex-col gap-3">
      {sorted.map((team, i) => (
        <div
          key={team.teamId}
          className={`flex items-center gap-4 animate-slide-up ${staggered && i === 0 ? 'animate-pulse-glow rounded-xl' : ''}`}
          style={{ animationDelay: `${delayFor(i)}ms`, ...(staggered && i === 0 ? { animation: `slide-up 0.6s var(--ease-scene) both ${delayFor(i)}ms, pulse-glow 1.2s ease-in-out ${delayFor(i) + 600}ms 3` } : {}) }}
        >
          <div className="w-8 text-right font-display text-2xl text-white/50">{i + 1}</div>
          <TeamAvatar team={team} size="md" />
          <div className="relative h-12 flex-1 overflow-hidden rounded-xl bg-stage-800">
            <div
              className="h-full rounded-xl transition-all duration-1000"
              style={{
                width: `${Math.max(8, (team.score / max) * 100)}%`,
                backgroundColor: TEAM_COLORS[team.colorId % TEAM_COLORS.length],
              }}
            />
            <div className="absolute inset-y-0 left-4 flex items-center font-bold text-white drop-shadow">
              {team.name}
            </div>
            <div className="absolute inset-y-0 right-4 flex items-center">
              <ScoreNumber value={team.score} className="font-display text-2xl text-white drop-shadow" />
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}
