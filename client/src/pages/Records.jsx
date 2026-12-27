import { Link } from 'react-router-dom';
import { useApi } from '../profiles/api';
import { ProfileAvatar } from '../profiles/ProfileAvatar';
import { RANKINGS } from '../profiles/rankings';
import { GameList, Loading, RecordsPage, Section } from '../profiles/parts';
import { count, games as gamesText, percent, roundIcon, roundName, wins } from '../profiles/format';
import { Card } from '../ui/primitives';
import { t } from '../i18n';

const TITLE = t('Quadro de honra', 'Hall of fame');

function Ranking({ ranking, entries, profileOf, minimums }) {
  const { id, icon, title, hint, format } = ranking;
  const [first, ...rest] = entries.slice(0, 3);
  const missing = {
    fastest: t(`Precisa de ${minimums.timed} respostas certas`, `Needs ${minimums.timed} correct answers`),
    accuracy: t(`Precisa de ${minimums.answers} respostas`, `Needs ${minimums.answers} answers`),
  };
  return (
    <Card className="flex min-w-0 flex-col gap-4">
      <div>
        <h3 className="font-bold"><span aria-hidden="true">{icon}</span> {title}</h3>
        {hint && <p className="text-sm text-cream/85">{hint}</p>}
      </div>
      {first ? (
        <ol className="flex flex-col gap-2">
          <li className="min-w-0">
            <Link to={`/records/${first.profileId}`} className="flex min-w-0 items-center gap-4 rounded-2xl hover:bg-white/5">
              <ProfileAvatar profile={profileOf(first.profileId)} size="lg" />
              <span className="min-w-0">
                <span className="block truncate font-display text-xl">{profileOf(first.profileId).name}</span>
                <span className="block font-bold text-accent">{format(first.value)}</span>
              </span>
            </Link>
          </li>
          {rest.map((entry, i) => (
            <li key={entry.profileId} className="flex gap-3 text-cream/85">
              <span className="w-5 text-cream/85">{i + 2}.</span>
              <span className="min-w-0 flex-1 truncate">{profileOf(entry.profileId).name}</span>
              <span className="tabular-nums">{format(entry.value)}</span>
            </li>
          ))}
        </ol>
      ) : (
        <p className="text-cream/85">{missing[id] || t('Ainda ninguém', 'Nobody yet')}</p>
      )}
    </Card>
  );
}

function Kings({ entries }) {
  return (
    <ul className="grid gap-x-8 sm:grid-cols-2">
      {entries.map(({ key, icon, label, profile, detail }) => (
        <li key={key} className="flex items-center gap-3 border-b border-stage-line/60 py-2.5">
          <ProfileAvatar profile={profile} size="sm" />
          <span className="min-w-0 flex-1">
            <span className="block truncate font-bold">{icon} {label}</span>
            <span className="block truncate text-sm text-cream/85">{profile.name}</span>
          </span>
          <span className="shrink-0 text-sm text-cream/85">{detail}</span>
        </li>
      ))}
    </ul>
  );
}

// Quem é o melhor em quê, entre todos os perfis guardados.
export default function Records() {
  const { data, error } = useApi('records');
  if (!data) return <RecordsPage title={TITLE}><Loading error={error} /></RecordsPage>;

  const { rankings, minimums, roundKings, categoryKings, players, profiles, games, roundNames } = data;
  const profileOf = (id) => profiles.find((p) => p.id === id);

  if (profiles.length === 0) {
    return (
      <RecordsPage title={TITLE}>
        <p className="max-w-prose text-lg text-cream/85">
          {t(
            'Ainda não há perfis. Ao entrar no jogo, deixa ligado “Guardar o meu perfil” e os recordes começam a contar.',
            'No profiles yet. When joining the game, leave “Save my profile” on and records start counting.'
          )}
        </p>
      </RecordsPage>
    );
  }

  const byWins = [...players].sort((a, b) => b.wins - a.wins || b.games - a.games);
  return (
    <RecordsPage title={TITLE}>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {RANKINGS.map((ranking) => (
          <Ranking key={ranking.id} ranking={ranking} entries={rankings[ranking.id]} profileOf={profileOf} minimums={minimums} />
        ))}
      </div>

      <Section title={t('Jogadores', 'Players')}>
        <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {byWins.map((p) => (
            <li key={p.profileId} className="min-w-0">
              <Link to={`/records/${p.profileId}`} className="flex h-full items-center gap-4 key key-thin rounded-2xl p-3 text-cream hover:brightness-110">
                <ProfileAvatar profile={profileOf(p.profileId)} size="lg" />
                <span className="min-w-0 text-sm text-cream/85">
                  <span className="block truncate font-display text-lg text-cream">{profileOf(p.profileId).name}</span>
                  <span className="block">{gamesText(p.games)}, {wins(p.wins)}</span>
                  {p.bestRound && <span className="block truncate">{roundIcon(p.bestRound)} {roundName(roundNames, p.bestRound)}</span>}
                  {p.bestCategory && <span className="block truncate">🎓 {p.bestCategory}</span>}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </Section>

      {roundKings.length > 0 && (
        <Section title={t('O melhor em cada ronda', 'Best at each round')} hint={t('Percentagem de adversários batidos', 'Share of opponents beaten')}>
          <Kings
            entries={roundKings.map((k) => ({
              key: k.type,
              icon: roundIcon(k.type),
              label: roundName(roundNames, k.type),
              profile: profileOf(k.profileId),
              detail: percent(k.beat),
            }))}
          />
        </Section>
      )}

      {categoryKings.length > 0 && (
        <Section title={t('O melhor em cada categoria', 'Best at each category')}>
          <Kings
            entries={categoryKings.map((k) => ({
              key: k.category,
              label: k.category,
              profile: profileOf(k.profileId),
              detail: t(`${k.correct} de ${k.answers} certas`, `${k.correct} of ${k.answers} right`),
            }))}
          />
        </Section>
      )}

      {games.length > 0 && (
        <Section title={t('Últimos jogos', 'Latest games')} hint={count(games.length, ['jogo', 'jogos'], ['game', 'games'])}>
          <GameList games={games} roundNames={roundNames} />
        </Section>
      )}
    </RecordsPage>
  );
}
