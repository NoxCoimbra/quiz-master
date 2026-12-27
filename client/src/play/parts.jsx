import { Check } from 'lucide-react';
import { useStore } from '../state/store';
import { TeamAvatar } from '../ui/TeamAvatar';
import { TimerRing } from '../ui/TimerRing';
import { t } from '../i18n';

// Peças visuais partilhadas pelos comandos das rondas.

// 1.ª linha de um comando: o que se pede à esquerda, o relógio à direita.
export function ControlHeader({ title, hint, round, deadline = round?.deadline, totalMs = round?.durationMs }) {
  return (
    <div className="flex min-h-14 items-center justify-between gap-3">
      <div className="min-w-0">
        <h2 className="break-words font-display text-xl leading-tight text-accent">{title}</h2>
        {hint && <p className="mt-0.5 text-sm font-bold text-cream/80">{hint}</p>}
      </div>
      {deadline && <TimerRing deadline={deadline} totalMs={totalMs} size={60} />}
    </div>
  );
}

// Faixa "é a tua vez": entra de cima, com ícone além da cor.
export function TurnBanner({ icon, danger = false, children }) {
  return (
    <div role="status" className={`your-turn px-4 py-[clamp(0.5rem,1.8dvh,0.75rem)] text-center font-display text-xl leading-tight shadow-lg short:py-1.5 short:text-base ${danger ? 'bg-danger text-white' : ''}`}>
      <span>
        {icon && <span aria-hidden="true" className="mr-2 inline-block align-[-0.15em]">{icon}</span>}
        {children}
      </span>
    </div>
  );
}

// Pontos ganhos ou perdidos, em grande.
export function Points({ value }) {
  if (!value) return null;
  return (
    <div className={`screen badge-stamp rounded-2xl px-6 py-2 font-display text-5xl tabular-nums ${value > 0 ? 'text-success' : 'text-danger'}`}>
      {value > 0 ? `+${value}` : `−${Math.abs(value)}`}
    </div>
  );
}

// Enquanto se espera: quem já respondeu (✓) e quem ainda está a pensar.
export function OthersAnswering({ exclude = [] }) {
  const teams = useStore((s) => s.teams);
  const answered = useStore((s) => s.answeredTeamIds);
  const myId = useStore((s) => s.identity?.teamId);
  const others = teams.filter((team) => team.teamId !== myId && team.connected && !exclude.includes(team.teamId));
  if (others.length === 0) return null;
  return (
    <ul className="stagger flex max-w-sm flex-wrap justify-center gap-3">
      {others.map((team) => {
        const done = answered.includes(team.teamId);
        return (
          <li key={team.teamId} className="relative">
            <div className={done ? '' : 'opacity-60'}>
              <TeamAvatar team={team} size="md" />
            </div>
            {done ? (
              <span className="badge-stamp absolute -bottom-1.5 -right-1.5 flex size-6 items-center justify-center rounded-full border-2 border-cream bg-success text-white">
                <Check className="size-4" strokeWidth={4} aria-hidden="true" />
              </span>
            ) : (
              <span className="dots absolute -bottom-1.5 left-1/2 -translate-x-1/2 rounded-full bg-ink px-1 text-[8px] leading-[14px]" aria-hidden="true"><i /><i /><i /></span>
            )}
            <span className="sr-only">{done ? t('já respondeu', 'has answered') : t('ainda a pensar', 'still thinking')}</span>
          </li>
        );
      })}
    </ul>
  );
}
