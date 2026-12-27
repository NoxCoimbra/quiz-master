import { Phase } from '../../net/protocol';
import { useStore } from '../../state/store';
import { t } from '../../i18n';
import { StageShell, SceneHeader } from '../StageShell';
import { TimerRing } from '../../ui/TimerRing';
import { TeamAvatar } from '../../ui/TeamAvatar';

function Chip({ team, state }) {
  const tone =
    state === 'answered' ? 'border-accent bg-accent/15' :
    state === 'won' ? 'border-success bg-success/20' :
    state === 'down' ? 'border-stage-line bg-stage-900/60 opacity-45 grayscale' :
    'border-stage-line bg-stage-900/80';
  return (
    <div className={`flex items-center gap-2 rounded-full border-2 py-1.5 pl-1.5 pr-4 transition-all duration-500 ${tone}`}>
      <TeamAvatar team={team} size="sm" />
      <span className="max-w-40 truncate font-bold">{team.name}</span>
      {state === 'answered' && <span className="font-black text-accent">✓</span>}
    </div>
  );
}

// Um dos dois lados do chão. No reveal o lado errado desaba com quem lá está.
function Platform({ label, tone, teams, collapsed, winners }) {
  return (
    <div className="flex min-h-[26vh] flex-1 flex-col items-center gap-4">
      <div
        className={`flex w-full flex-1 flex-col items-center gap-3 rounded-3xl border-4 p-5 ${tone} ${
          collapsed ? 'animate-collapse' : ''
        }`}
      >
        <div className="font-display text-question text-white">{label}</div>
        <div className="flex flex-wrap justify-center gap-2">
          {teams.map((team) => (
            <Chip key={team.teamId} team={team} state={winners.includes(team.teamId) ? 'won' : 'standing'} />
          ))}
        </div>
      </div>
    </div>
  );
}

// O Chão Cai (TV clássica): dois lados, quem escolhe o errado vai ao fundo.
export function ChaoCaiScene({ round }) {
  const teams = useStore((s) => s.teams);
  const answeredTeamIds = useStore((s) => s.answeredTeamIds);
  const lastQuestion = useStore((s) => s.lastQuestion);
  const data = round.phaseData || {};
  const question = data.question || lastQuestion;
  const isReveal = round.phase === Phase.REVEAL;
  const perTeam = Object.fromEntries((data.perTeam || []).map((p) => [p.teamId, p]));
  const alive = data.alive || [];
  const winners = data.waveWinnerIds || [];

  // no reveal cada equipa aparece no lado que escolheu; sem resposta fica no meio (e cai)
  const sideOf = (team) => (isReveal && perTeam[team.teamId]?.inWave ? perTeam[team.teamId].value : null);
  const onTrue = teams.filter((team) => sideOf(team) === true);
  const onFalse = teams.filter((team) => sideOf(team) === false);
  const undecided = teams.filter((team) =>
    isReveal ? perTeam[team.teamId]?.inWave && !perTeam[team.teamId].answered : alive.includes(team.teamId)
  );
  const down = teams.filter((team) => (isReveal ? !perTeam[team.teamId]?.inWave : !alive.includes(team.teamId)));

  let banner = null;
  if (isReveal && data.waveOver) {
    const names = winners.map((id) => teams.find((team) => team.teamId === id)?.name).filter(Boolean);
    banner = names.length === 0
      ? t('Caíram todos — ninguém ganha a onda', 'Everyone fell — nobody wins the wave')
      : names.length === 1
        ? t(`Onda para ${names[0]}!`, `${names[0]} takes the wave!`)
        : t(`De pé até ao fim: ${names.join(', ')}`, `Standing to the end: ${names.join(', ')}`);
  }

  return (
    <StageShell
      header={
        <SceneHeader
          label={t(`O Chão Cai · onda ${data.wave}/${data.waves} · pergunta ${data.questionInWave}`, `The Floor Drops · wave ${data.wave}/${data.waves} · question ${data.questionInWave}`)}
          right={!isReveal && round.deadline ? <TimerRing deadline={round.deadline} totalMs={round.durationMs} size={92} /> : null}
        />
      }
      bodyClassName="gap-6"
    >
      <h1 className="max-w-5xl text-center font-display text-question text-white animate-slide-up">{question?.text}</h1>

      <div className="flex w-full max-w-6xl gap-6">
        <Platform
          label={t('✓ VERDADEIRO', '✓ TRUE')}
          tone="border-success bg-success/25"
          teams={onTrue}
          collapsed={isReveal && data.correct === false}
          winners={winners}
        />
        <Platform
          label={t('✗ FALSO', '✗ FALSE')}
          tone="border-danger bg-danger/25"
          teams={onFalse}
          collapsed={isReveal && data.correct === true}
          winners={winners}
        />
      </div>

      {undecided.length > 0 && (
        <div className={`flex flex-wrap items-center justify-center gap-2 ${isReveal ? 'animate-collapse' : ''}`}>
          <span className="mr-2 text-sm font-bold uppercase tracking-widest text-white/40">
            {isReveal ? t('Não escolheram', 'No side picked') : t('De pé', 'Standing')}
          </span>
          {undecided.map((team) => (
            <Chip key={team.teamId} team={team} state={!isReveal && answeredTeamIds.includes(team.teamId) ? 'answered' : 'standing'} />
          ))}
        </div>
      )}

      {banner && <div className="rounded-full bg-accent px-8 py-3 font-display text-2xl text-stage-950 animate-pop-in">{banner}</div>}

      {down.length > 0 && (
        <div className="flex flex-wrap items-center justify-center gap-2">
          <span className="mr-2 text-sm font-bold uppercase tracking-widest text-white/40">{t('No fundo', 'Down below')}</span>
          {down.map((team) => (
            <Chip key={team.teamId} team={team} state="down" />
          ))}
        </div>
      )}
    </StageShell>
  );
}
