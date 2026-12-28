import { useState } from 'react';
import { teamColor } from '../config';
import { useStore } from '../state/store';
import { TeamAvatar } from '../ui/TeamAvatar';
import { t } from '../i18n';

// Torres da Contagem Final: até 8 torres cujo enchimento = pontuação viva.
// A pontuação escoa por drain:tick (interpolado pela transição CSS).
// Quem responde congela (✔ + anel); certa = flash verde + delta, errada = vermelho.
// Chegar a 0 = torre desmorona + caveira.

// guarda o último cue de pontos relevante por equipa (certa/errada da contagem)
function useFinaleCues() {
  const cue = useStore((s) => s.lastScoreCue);
  const [byTeam, setByTeam] = useState({});
  const [seen, setSeen] = useState(null);
  if (cue !== seen) {
    setSeen(cue);
    if (cue?.reason === 'contagem:certa' || cue?.reason === 'contagem:errada') setByTeam((prev) => ({ ...prev, [cue.teamId]: cue }));
  }
  return byTeam;
}

export function Towers() {
  const teams = useStore((s) => s.teams);
  const drain = useStore((s) => s.drain);
  const eliminated = new Set(drain?.eliminatedAll || []);
  const frozen = new Set(drain?.frozen || []);
  const cues = useFinaleCues();

  const max = Math.max(1, ...teams.map((t) => t.score));

  return (
    <div className="flex flex-1 items-end justify-center gap-4 px-6 pb-4">
      {teams.map((team) => {
        const dead = eliminated.has(team.teamId) || team.score <= 0;
        const isFrozen = !dead && frozen.has(team.teamId);
        const heightPct = dead ? 0 : Math.max(4, (team.score / max) * 100);
        const color = teamColor(team.colorId);
        const cue = cues[team.teamId];
        const cueCorrect = cue?.reason === 'contagem:certa';
        return (
          <div key={team.teamId} className="flex h-full flex-col items-center justify-end gap-2" style={{ width: `${Math.min(12, 80 / teams.length)}%` }}>
            <div className="relative font-display text-2xl" style={{ color: dead ? '#6b7280' : color }}>
              {dead ? '💀' : Math.round(team.score)}
              {/* delta +25/−15 a voar quando a equipa acerta/erra */}
              {cue && !dead && (
                <div
                  key={cue.seq}
                  className={`absolute -top-2 left-1/2 -translate-x-1/2 animate-score-pop font-display text-3xl ${cueCorrect ? 'text-success' : 'text-danger'}`}
                >
                  {cue.delta > 0 ? `+${cue.delta}` : cue.delta}
                </div>
              )}
            </div>
            <div
              className={`relative flex min-h-0 w-full flex-1 items-end justify-center overflow-hidden rounded-t-2xl bg-stage-800 transition-all duration-300 ${
                isFrozen ? 'ring-4 ring-white/80 shadow-[0_0_28px_rgba(255,255,255,0.35)]' : ''
              }`}
            >
              <div
                className={`w-full rounded-t-2xl transition-all duration-1000 ease-linear ${dead ? 'animate-collapse' : ''}`}
                style={{
                  height: `${heightPct}%`,
                  background: dead
                    ? '#374151'
                    : `linear-gradient(to top, ${color}, color-mix(in srgb, ${color} 80%, transparent))`,
                  // bloqueada = a descer parou: esbate a torre (opacity) para se ler "trancada"
                  opacity: isFrozen ? 0.45 : 1,
                  filter: isFrozen ? 'grayscale(0.4)' : undefined,
                }}
              />
              {/* flash verde/vermelho ao acertar/errar (desvanece sozinho) */}
              {cue && !dead && (
                <div
                  key={`flash-${cue.seq}`}
                  className="pointer-events-none absolute inset-0 animate-tower-flash rounded-t-2xl"
                  style={{ background: cueCorrect ? 'rgba(46,213,115,0.75)' : 'rgba(255,71,87,0.75)' }}
                />
              )}
              {/* bloqueada: já respondeu, o dreno parou até à próxima pergunta */}
              {isFrozen && (
                <div className="absolute top-3 left-1/2 flex -translate-x-1/2 items-center gap-1 rounded-full bg-white/90 px-3 py-1 text-sm font-bold text-stage-950 animate-pop-in">
                  🔒 {t('Bloqueada', 'Locked')}
                </div>
              )}
              {dead && (
                <div className="absolute inset-0 flex items-center justify-center text-5xl">💀</div>
              )}
            </div>
            <TeamAvatar team={{ ...team }} size="sm" />
            <div className={`max-w-full truncate text-xs font-bold ${dead ? 'text-white/30 line-through' : 'text-white'}`}>
              {team.name}
            </div>
          </div>
        );
      })}
    </div>
  );
}
