import { Phase } from '../../net/protocol';
import { useStore } from '../../state/store';
import { t } from '../../i18n';
import { teamColor } from '../../config';
import { StageShell, SceneHeader } from '../StageShell';
import { TimerRing } from '../../ui/TimerRing';
import { TeamAvatar } from '../../ui/TeamAvatar';
import { formatSalto, fractionOf, rankingOf, scaleTicks, useRevealStep, BEAT } from '../../display3d/rounds/salto/model';

// Passos do reveal na TV clássica (frações de revealMs): saltam → aparece a
// plataforma → caem os que passaram → classificação.
const STEPS = [0.1, 0.5, 0.62, BEAT.result];

function Lane({ team, entry, data, step, answered, compact }) {
  const isReveal = !!data.perTeam;
  const jumped = isReveal && entry?.answered && step >= 1;
  const left = jumped ? fractionOf(entry.guess, data.min, data.max) * 100 : 0;
  const fallen = jumped && entry.over && step >= 3;
  const done = step >= 4;
  return (
    <div className={`flex items-center gap-6 ${compact ? 'h-11' : 'h-14'}`}>
      <div className="flex w-52 shrink-0 items-center justify-end gap-2">
        <span className={`truncate font-bold ${compact ? 'text-base' : 'text-lg'} ${isReveal && !entry?.answered ? 'text-white/40' : 'text-white'}`}>{team.name}</span>
        {!isReveal && answered && <span className="rounded-full bg-accent px-2 text-sm font-black text-stage-950">✓</span>}
        {isReveal && !entry?.answered && <span className="text-xs font-bold uppercase tracking-wider text-white/40">{t('não saltou', 'no jump')}</span>}
      </div>
      <div className="relative h-full flex-1">
        <div className="absolute inset-x-0 top-1/2 h-px bg-white/15" />
        <div
          className="absolute top-1/2 flex items-center transition-[left,transform,opacity,filter] duration-[1400ms] ease-out"
          style={{
            left: `${left}%`,
            transform: `translate(-50%, -50%) ${fallen ? 'translateY(1.4rem) rotate(28deg)' : ''}`,
            opacity: fallen ? 0.45 : !isReveal || entry?.answered ? 1 : 0.4,
            filter: fallen ? 'grayscale(1)' : 'none',
          }}
        >
          <TeamAvatar team={team} size="sm" />
          {jumped && (
            <span
              className="absolute left-full ml-2 whitespace-nowrap rounded-full px-2.5 py-0.5 font-display text-base text-white animate-pop-in"
              style={{ backgroundColor: fallen ? 'var(--color-danger)' : teamColor(team.colorId) }}
            >
              {formatSalto(entry.guess, data.unit)}
            </span>
          )}
        </div>
      </div>
      <div className="w-24 shrink-0 text-left font-display text-2xl">
        {done && entry?.delta > 0 && <span className="text-success animate-pop-in">+{entry.delta}</span>}
        {done && entry?.over && <span className="text-base text-danger animate-pop-in">{t('caiu', 'fell')}</span>}
      </div>
    </div>
  );
}

// O Salto (TV clássica): uma pista por equipa sobre a escala min…max.
export function SaltoScene({ round }) {
  const teams = useStore((s) => s.teams);
  const answeredTeamIds = useStore((s) => s.answeredTeamIds);
  const lastQuestion = useStore((s) => s.lastQuestion);
  const isReveal = round.phase === Phase.REVEAL;
  const data = isReveal ? round.phaseData : round.phaseData?.question || {};
  const question = round.phaseData?.question || lastQuestion;
  const step = useRevealStep(isReveal ? round : null, STEPS);
  const shown = isReveal ? step : 0;
  const perTeam = Object.fromEntries((round.phaseData?.perTeam || []).map((p) => [p.teamId, p]));
  const edge = isReveal ? fractionOf(data.answer, data.min, data.max) * 100 : 0;
  const platform = isReveal && shown >= 2;
  const ticks = scaleTicks(data.min, data.max, data.step);
  const winner = isReveal && shown >= 4 ? rankingOf(round.phaseData.perTeam).find((p) => p.rank === 1) : null;
  const winners = winner ? round.phaseData.perTeam.filter((p) => p.rank === 1).map((p) => teams.find((team) => team.teamId === p.teamId)?.name).filter(Boolean) : [];

  return (
    <StageShell
      header={
        <SceneHeader
          label={`${t('O Salto · pergunta', 'The Jump · question')} ${round.questionNumber}/${round.totalQuestions}`}
          right={!isReveal && round.deadline ? <TimerRing deadline={round.deadline} totalMs={round.durationMs} size={92} /> : null}
        />
      }
      bodyClassName="gap-5"
    >
      <h1 className="max-w-5xl text-center font-display text-question text-white animate-slide-up">{question?.text}</h1>

      <div className="flex h-16 items-center">
        {platform ? (
          <div className="rounded-full bg-accent px-8 py-2 font-display text-4xl text-stage-950 animate-pop-in">
            {formatSalto(data.answer, data.unit)}
          </div>
        ) : (
          <div className="text-xl font-bold tracking-wide text-white/60">
            {isReveal
              ? t('Onde acaba a plataforma?', 'Where does the platform end?')
              : t(`Entre ${formatSalto(data.min, data.unit)} e ${formatSalto(data.max, data.unit)} — sem passar`, `Between ${formatSalto(data.min, data.unit)} and ${formatSalto(data.max, data.unit)} — don't go over`)}
          </div>
        )}
      </div>

      <div className="w-full max-w-6xl">
        <div className="relative">
          {/* fundo da pista: nevoeiro → plataforma até à resposta + abismo */}
          <div className="pointer-events-none absolute inset-y-0 left-[14.5rem] right-[7.5rem] overflow-hidden rounded-2xl border-2 border-stage-line bg-stage-950/80">
            <div
              className="absolute inset-y-0 left-0 border-r-4 border-accent bg-stage-700 transition-[width,opacity] duration-1000 ease-out"
              style={{ width: `${platform ? edge : 0}%`, opacity: platform ? 1 : 0 }}
            />
            <div
              className="absolute inset-0 bg-[linear-gradient(90deg,transparent_0%,rgb(255_255_255/0.16)_18%,rgb(255_255_255/0.22)_100%)] transition-opacity duration-1000"
              style={{ opacity: platform ? 0 : 1 }}
            />
          </div>
          <div className="relative flex flex-col py-2">
            {teams.map((team) => (
              <Lane
                key={team.teamId}
                team={team}
                entry={perTeam[team.teamId]}
                data={data}
                step={shown}
                answered={answeredTeamIds.includes(team.teamId)}
                compact={teams.length > 5}
              />
            ))}
          </div>
        </div>
        <div className="relative ml-[14.5rem] mr-[7.5rem] mt-2 h-6 text-sm font-bold text-white/50 tabular-nums">
          {ticks.map(({ value }, index) => (
            <span
              key={index}
              className={`absolute top-0 whitespace-nowrap ${index === 0 ? '' : index === ticks.length - 1 ? '-translate-x-full' : '-translate-x-1/2'}`}
              style={{ left: `${index * 25}%` }}
            >
              {formatSalto(value, data.unit)}
            </span>
          ))}
        </div>
      </div>

      <div className="flex h-12 items-center">
        {isReveal && shown >= 4 && (
          <div className={`rounded-full border-2 px-8 py-2 font-display text-2xl animate-pop-in ${winners.length ? 'border-success text-success' : 'border-danger text-danger'}`}>
            {winners.length
              ? t(`Mais perto sem passar: ${winners.join(', ')}`, `Closest without going over: ${winners.join(', ')}`)
              : t('Ninguém aterrou na plataforma', 'Nobody landed on the platform')}
          </div>
        )}
      </div>
    </StageShell>
  );
}
