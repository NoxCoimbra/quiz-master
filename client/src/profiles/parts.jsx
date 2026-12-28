import { Link } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { useStore } from '../state/store';
import { winnerIdsOf } from '../state/winners';
import { date, roundIcon, roundName } from './format';
import { t } from '../i18n';

// Peças partilhadas pelas páginas de recordes e de perfil.

export function RecordsPage({ title, back = null, children }) {
  const identity = useStore((s) => s.identity);
  const home = identity
    ? { to: '/play', label: t('Voltar ao jogo', 'Back to the game') }
    : { to: '/', label: t('Entrar no jogo', 'Join the game') };
  const { to, label } = back || home;
  return (
    <div className="app mx-auto flex min-h-dvh w-full max-w-6xl flex-col gap-8 p-5 pt-[max(1.25rem,env(safe-area-inset-top))] pb-[max(2rem,env(safe-area-inset-bottom))] md:p-8">
      <header className="flex flex-col gap-4">
        <Link to={to} className="flex min-h-11 items-center gap-2 self-start font-bold text-cream/90 hover:text-accent">
          <ArrowLeft className="size-5" /> {label}
        </Link>
        {title && <h1 className="font-display text-hero text-cream [text-shadow:0_0.06em_0_var(--color-accent-deep)]">{title}</h1>}
      </header>
      {children}
    </div>
  );
}

export function Section({ title, hint, children }) {
  return (
    <section className="flex flex-col gap-4">
      <div>
        <h2 className="font-display text-2xl text-accent">{title}</h2>
        {hint && <p className="mt-1 text-sm text-cream/80">{hint}</p>}
      </div>
      {children}
    </section>
  );
}

export function Loading({ error }) {
  return (
    <p className="text-cream/80" role="status">
      {error ? t('Não foi possível carregar os recordes.', "Couldn't load the records.") : t('A carregar…', 'Loading…')}
    </p>
  );
}

// Barra de 0 a 100%, com o valor e a amostra sempre escritos ao lado.
export function MeterRow({ icon, label, value, valueText, detail }) {
  return (
    <li className="flex flex-col gap-1.5">
      <div className="flex items-baseline gap-2">
        {icon && <span aria-hidden="true">{icon}</span>}
        <span className="min-w-0 flex-1 truncate font-bold">{label}</span>
        <span className="font-bold tabular-nums">{valueText}</span>
      </div>
      <div aria-hidden="true" className="screen h-3 overflow-hidden rounded-full">
        <div className="h-full rounded-full bg-accent" style={{ width: `${value * 100}%` }} />
      </div>
      <span className="text-sm text-cream/80">{detail}</span>
    </li>
  );
}

export function GameList({ games, roundNames }) {
  return (
    <ul className="flex flex-col divide-y divide-stage-line/60">
      {games.map((game) => (
        <li key={game.id} className="flex flex-col gap-1 py-3 sm:flex-row sm:items-center sm:gap-4">
          <span className="w-32 shrink-0 text-sm text-cream/80">{date(game.startedAt)}</span>
          <span className="min-w-0 flex-1 [overflow-wrap:anywhere]">
            {game.teams.map((team, i) => (
              <span key={team.teamId} className={winnerIdsOf(game).includes(team.teamId) ? 'font-bold' : 'text-cream/85'}>
                {i > 0 && ' · '}
                {winnerIdsOf(game).includes(team.teamId) && '🏆 '}
                {team.name} {team.score}
              </span>
            ))}
            {game.status !== 'finished' && (
              <span className="text-sm text-cream/80"> ({t('sem Contagem Final', 'no Final Countdown')})</span>
            )}
          </span>
          <span className="shrink-0 tracking-wide" aria-label={game.rounds.map((r) => roundName(roundNames, r)).join(', ')} role="img">
            {game.rounds.map(roundIcon).join('')}
          </span>
        </li>
      ))}
    </ul>
  );
}
