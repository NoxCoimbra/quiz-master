import { useParams } from 'react-router-dom';
import { useApi } from '../profiles/api';
import { ProfileAvatar } from '../profiles/ProfileAvatar';
import { GameList, Loading, MeterRow, RecordsPage, Section } from '../profiles/parts';
import { count, games as gamesText, number, percent, roundIcon, roundName, seconds, wins } from '../profiles/format';
import { Card } from '../ui/primitives';
import { t } from '../i18n';

const BACK = { to: '/records', label: t('Quadro de honra', 'Hall of fame') };
const TOP_CATEGORIES = 8;

function Fact({ label, value, detail }) {
  return (
    <div className="flex flex-col">
      <dt className="text-sm text-cream/85">{label}</dt>
      <dd className="font-display text-3xl">{value}</dd>
      {detail && <dd className="text-sm text-cream/85">{detail}</dd>}
    </div>
  );
}

function Best({ icon, title, name, detail, empty }) {
  return (
    <Card className="flex items-center gap-4">
      <span className="text-5xl" aria-hidden="true">{icon}</span>
      <div className="min-w-0">
        <h2 className="text-sm text-cream/85">{title}</h2>
        <p className="font-display text-2xl">{name || '–'}</p>
        <p className="text-sm text-cream/85">{name ? detail : empty}</p>
      </div>
    </Card>
  );
}

function Achievement({ icon, name, text, value, goal, unlocked }) {
  return (
    <li className={`flex items-center gap-3 rounded-2xl p-3 ${unlocked ? 'border-2 border-accent bg-stage-800' : 'border-2 border-dashed border-stage-line bg-stage-900'}`}>
      <span className={`text-3xl ${unlocked ? '' : 'opacity-60 grayscale'}`} aria-hidden="true">{icon}</span>
      <span className="min-w-0 flex-1">
        <span className={`block font-bold ${unlocked ? 'text-cream' : 'text-cream/85'}`}>{name}</span>
        <span className="block text-sm text-cream/85">{text}</span>
      </span>
      <span className="shrink-0 text-sm font-bold tabular-nums text-cream/85">
        {unlocked ? <span className="text-success" role="img" aria-label={t('Desbloqueada', 'Unlocked')}>✓</span> : `${value}/${goal}`}
      </span>
    </li>
  );
}

// Tudo o que se sabe sobre um jogador.
export default function Profile() {
  const { profileId } = useParams();
  const { data, error } = useApi(`profiles/${encodeURIComponent(profileId)}`);
  if (!data) {
    return (
      <RecordsPage back={BACK}>
        {error?.message === '404' ? <p>{t('Este perfil já não existe.', 'This profile no longer exists.')}</p> : <Loading error={error} />}
      </RecordsPage>
    );
  }

  const { profile, stats, rivals, games, roundNames } = data;
  const { bestRound, bestCategory, worstCategory } = stats;
  const unlocked = stats.achievements.filter((a) => a.unlocked).length;
  const rightOf = (c) => t(`${c.correct} de ${c.answers} certas`, `${c.correct} of ${c.answers} right`);

  return (
    <RecordsPage back={BACK}>
      <div className="flex flex-col gap-6 sm:flex-row sm:items-center sm:gap-8">
        <ProfileAvatar profile={profile} size="xl" />
        <div className="flex min-w-0 flex-col gap-4">
          <h1 className="font-display text-hero break-words">{profile.name}</h1>
          <dl className="grid grid-cols-2 gap-x-10 gap-y-4 md:grid-cols-4">
            <Fact label={t('Vitórias', 'Wins')} value={number(stats.wins)} detail={t(`em ${gamesText(stats.finishedGames)} até ao fim`, `in ${gamesText(stats.finishedGames)} played to the end`)} />
            <Fact label={t('Respostas certas', 'Correct answers')} value={number(stats.correct)} detail={t(`${percent(stats.accuracy)} de ${number(stats.answers)}`, `${percent(stats.accuracy)} of ${number(stats.answers)}`)} />
            <Fact label={t('Tempo médio', 'Average time')} value={seconds(stats.avgMs)} detail={stats.fastestMs !== null && t(`recorde ${seconds(stats.fastestMs)}`, `best ${seconds(stats.fastestMs)}`)} />
            <Fact label={t('Rondas ganhas', 'Rounds won')} value={number(stats.roundWins)} detail={t(`em ${number(stats.rounds)}`, `out of ${number(stats.rounds)}`)} />
          </dl>
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <Best
          icon={bestRound ? roundIcon(bestRound.type) : '🎲'}
          title={t('Melhor ronda', 'Best round')}
          name={bestRound && roundName(roundNames, bestRound.type)}
          detail={bestRound && t(`Bate ${percent(bestRound.beat)} dos adversários`, `Beats ${percent(bestRound.beat)} of opponents`)}
          empty={t('Aparece depois da primeira ronda bem jogada', 'Shows up after the first good round')}
        />
        <Best
          icon="🎓"
          title={t('Melhor categoria', 'Best category')}
          name={bestCategory?.category}
          detail={bestCategory && rightOf(bestCategory) + (worstCategory ? t(`. A pior é ${worstCategory.category}`, `. Worst is ${worstCategory.category}`) : '')}
          empty={t('Precisa de 3 respostas na mesma categoria', 'Needs 3 answers in the same category')}
        />
      </div>

      {stats.byRound.length > 0 && (
        <div className="grid gap-8 md:grid-cols-2">
          <Section title={t('Por ronda', 'By round')} hint={t('Percentagem de adversários batidos', 'Share of opponents beaten')}>
            <ul className="flex flex-col gap-4">
              {stats.byRound.map((r) => (
                <MeterRow
                  key={r.type}
                  icon={roundIcon(r.type)}
                  label={roundName(roundNames, r.type)}
                  value={r.beat}
                  valueText={percent(r.beat)}
                  detail={`${t('jogada', 'played')} ${count(r.played, ['vez', 'vezes'], ['time', 'times'])}, ${wins(r.wins)}, ${t('média', 'average')} ${number(r.avgPoints)} pts`}
                />
              ))}
            </ul>
          </Section>
          {stats.byCategory.length > 0 && (
            <Section title={t('Por categoria', 'By category')} hint={t('Percentagem de respostas certas', 'Share of answers that were right')}>
              <ul className="flex flex-col gap-4">
                {stats.byCategory.slice(0, TOP_CATEGORIES).map((c) => (
                  <MeterRow key={c.category} label={c.category} value={c.accuracy} valueText={percent(c.accuracy)} detail={rightOf(c)} />
                ))}
              </ul>
              {stats.byCategory.length > TOP_CATEGORIES && (
                <details>
                  <summary className="min-h-11 cursor-pointer content-center font-bold text-cream/85">
                    {t(`Ver mais ${stats.byCategory.length - TOP_CATEGORIES}`, `Show ${stats.byCategory.length - TOP_CATEGORIES} more`)}
                  </summary>
                  <ul className="mt-2 flex flex-col gap-4">
                    {stats.byCategory.slice(TOP_CATEGORIES).map((c) => (
                      <MeterRow key={c.category} label={c.category} value={c.accuracy} valueText={percent(c.accuracy)} detail={rightOf(c)} />
                    ))}
                  </ul>
                </details>
              )}
            </Section>
          )}
        </div>
      )}

      <Section title={t('Conquistas', 'Achievements')} hint={t(`${unlocked} de ${stats.achievements.length} desbloqueadas`, `${unlocked} of ${stats.achievements.length} unlocked`)}>
        <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {[...stats.achievements].sort((a, b) => b.unlocked - a.unlocked).map((a) => (
            <Achievement key={a.id} {...a} />
          ))}
        </ul>
      </Section>

      {rivals.length > 0 && (
        <Section title={t('Frente a frente', 'Head to head')} hint={t('Quem ficou à frente nos jogos que chegaram ao fim', 'Who finished ahead in completed games')}>
          <ul className="grid gap-x-8 sm:grid-cols-2">
            {rivals.map((r) => (
              <li key={r.profileId} className="flex items-center gap-3 border-b border-stage-line/60 py-2.5">
                <ProfileAvatar profile={r.profile} size="sm" />
                <span className="min-w-0 flex-1 truncate font-bold">{r.profile.name}</span>
                <span className="text-sm text-cream/85">
                  {t(`${r.ahead} à frente, ${r.behind} atrás`, `${r.ahead} ahead, ${r.behind} behind`)}
                </span>
              </li>
            ))}
          </ul>
        </Section>
      )}

      {games.length > 0 && (
        <Section title={t('Últimos jogos', 'Latest games')}>
          <GameList games={games} roundNames={roundNames} />
        </Section>
      )}
    </RecordsPage>
  );
}
