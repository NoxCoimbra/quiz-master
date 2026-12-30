import { Phase } from '../../net/protocol';
import { useStore } from '../../state/store';
import { t } from '../../i18n';
import { StageShell, SceneHeader } from '../StageShell';
import { OptionGrid } from '../wheelParts';
import { MediaFrame } from '../../ui/MediaFrame';
import { TimerRing } from '../../ui/TimerRing';
import { TeamAvatar } from '../../ui/TeamAvatar';

const TONES = {
  inside: 'border-stage-line bg-stage-900/80',
  acted: 'border-accent bg-accent/15',
  good: 'border-success bg-success/20',
  bad: 'border-danger bg-danger/20',
  stay: 'border-info bg-info/15',
  gone: 'border-stage-line bg-stage-900/60 opacity-45 grayscale',
};

function Chip({ team, tone, value = null, note = null }) {
  return (
    <div className={`flex items-center gap-2 rounded-full border-2 py-1.5 pl-1.5 pr-4 transition-all duration-500 ${TONES[tone]}`}>
      <TeamAvatar team={team} size="sm" />
      <span className="max-w-40 truncate font-bold">{team.name}</span>
      {value !== null && <span className="font-display text-xl tabular-nums text-accent">{value}</span>}
      {note && <span className="text-sm font-black uppercase tracking-wide">{note}</span>}
    </div>
  );
}

function Group({ label, children }) {
  return (
    <div className="flex flex-wrap items-center justify-center gap-2">
      <span className="mr-2 text-sm font-bold uppercase tracking-widest text-white/40">{label}</span>
      {children}
    </div>
  );
}

// O Cofre (TV clássica): a pergunta, quem ainda está dentro (com o saco), a mesa, quem
// já saiu e quem foi apanhado. As decisões só se mostram quando o servidor as revela.
export function CofreScene({ round }) {
  const teams = useStore((s) => s.teams);
  const answeredTeamIds = useStore((s) => s.answeredTeamIds);
  const lastQuestion = useStore((s) => s.lastQuestion);
  const data = round.phaseData || {};
  const isReveal = round.phase === Phase.REVEAL;
  const isDecision = round.phase === Phase.DECISION;
  const done = isDecision ? data.done : null;
  const question = data.question || lastQuestion;
  const perTeam = Object.fromEntries((data.perTeam || []).map((p) => [p.teamId, p]));
  const out = data.out || {};
  const inside = teams.filter((team) => (data.inside || []).includes(team.teamId));
  const left = teams.filter((team) => out[team.teamId]?.how === 'left');
  const caught = teams.filter((team) => out[team.teamId]?.how === 'caught');
  const leftNow = new Set(((isReveal ? data.leavers : done?.leavers) || []).map((l) => l.teamId));

  const insideTone = (id) => {
    if (isReveal) return perTeam[id]?.correct ? 'good' : 'inside';
    if (done) return 'stay';
    return answeredTeamIds.includes(id) ? 'acted' : 'inside';
  };

  let title = question?.text;
  if (isDecision) title = done ? t('Decisões reveladas', 'Decisions revealed') : t('Sair com o saco ou ficar?', 'Leave with the bag or stay?');
  const last = data.last && !isDecision ? ` · ${t('última: tudo ou nada', 'last one: all or nothing')}` : '';
  const onTable = done ? done.tableAfter : data.table;
  let heistEnd = null;
  if (data.heistOver && data.lastHeist) {
    heistEnd = onTable > 0 ? t(`Fim do último assalto · os ${onTable} da mesa perdem-se`, `Last heist over · the ${onTable} on the table are lost`) : t('Fim do último assalto', 'Last heist over');
  } else if (data.heistOver) {
    heistEnd = onTable > 0
      ? t(`Fim do assalto ${data.heist} · a mesa leva ${onTable} para o próximo`, `Heist ${data.heist} over · the table carries ${onTable} into the next one`)
      : t(`Fim do assalto ${data.heist} · mesa vazia`, `Heist ${data.heist} over · table empty`);
  }
  const note =
    heistEnd ||
    (isDecision && data.nextIsLast ? t('A próxima pergunta é a última: tudo ou nada', 'The next question is the last: all or nothing') : null) ||
    (!isReveal && !isDecision && data.questionInHeist === 1 && data.carried > 0 ? t(`A mesa já traz ${data.carried} do assalto anterior`, `The table already holds ${data.carried} from the previous heist`) : null);

  return (
    <StageShell
      header={
        <SceneHeader
          label={`${t('O Cofre · assalto', 'The Vault · heist')} ${data.heist}/${data.heists} · ${t('pergunta', 'question')} ${data.questionInHeist}/${data.maxQuestions}${last}`}
          right={round.deadline && !isReveal && !done ? <TimerRing deadline={round.deadline} totalMs={round.durationMs} size={92} /> : null}
        />
      }
      bodyClassName="gap-5"
    >
      <h1 className="max-w-5xl text-center font-display text-question text-white animate-slide-up">{title}</h1>
      {!isDecision && question?.media && <MediaFrame media={question.media} sizing="max-h-[24vh] max-w-full" />}
      {!isDecision && (
        <div className="w-full max-w-5xl">
          <OptionGrid options={question?.options} best={isReveal ? [data.correct] : null} />
        </div>
      )}

      <div className="flex items-center gap-4 rounded-3xl border-2 border-accent/60 bg-stage-900/80 px-8 py-3">
        <span className="text-sm font-bold uppercase tracking-[0.25em] text-white/60">{t('Mesa', 'Table')}</span>
        <span className="font-display text-5xl tabular-nums text-accent">{data.table ?? 0}</span>
      </div>

      {inside.length > 0 && (
        <Group label={t('No cofre', 'In the vault')}>
          {inside.map((team) => (
            <Chip key={team.teamId} team={team} tone={insideTone(team.teamId)} value={data.bags?.[team.teamId] ?? 0} note={done ? t('fica', 'stays') : null} />
          ))}
        </Group>
      )}
      {left.length > 0 && (
        <Group label={t('Cá fora', 'Outside')}>
          {left.map((team) => (
            <Chip key={team.teamId} team={team} tone="good" value={`+${out[team.teamId].amount}`} note={leftNow.has(team.teamId) ? t('sai', 'out') : null} />
          ))}
        </Group>
      )}
      {caught.length > 0 && (
        <Group label={t('Apanhadas', 'Caught')}>
          {caught.map((team) => (
            <Chip key={team.teamId} team={team} tone={isReveal && perTeam[team.teamId]?.caught ? 'bad' : 'gone'} />
          ))}
        </Group>
      )}
      {note && <div className="rounded-full bg-accent px-8 py-3 font-display text-2xl text-stage-950 animate-pop-in">{note}</div>}
    </StageShell>
  );
}
