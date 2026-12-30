import { useStore } from '../../state/store';
import { useBeats } from '../../display3d/rounds/beats';
import { flatMarks, revealState } from '../../display3d/rounds/mentiraColetiva/timeline';
import { ANSWER_LABELS } from '../../config';
import { TeamAvatar } from '../../ui/TeamAvatar';
import { t } from '../../i18n';

const CARD_BG = ['bg-answer-0', 'bg-answer-1', 'bg-answer-2', 'bg-answer-3'];

function Faces({ ids, teams }) {
  return (
    <span className="flex -space-x-2">
      {ids.map((id) => {
        const team = teams.find((one) => one.teamId === id);
        return team ? (
          <span key={id} className="animate-pop-in">
            <TeamAvatar team={team} size="sm" />
          </span>
        ) : null;
      })}
    </span>
  );
}

function OptionCard({ option, teams, shown, authored, current }) {
  const isTruth = shown && option.truth;
  const tone = isTruth ? 'bg-success ring-4 ring-cream' : shown ? 'bg-stage-800' : CARD_BG[option.id % 4];
  const names = (option.authorIds || []).map((id) => teams.find((team) => team.teamId === id)?.name).filter(Boolean);
  return (
    <div className={`flex min-h-[9.5vh] flex-col justify-center gap-1 rounded-2xl px-5 py-2 text-white shadow-lg transition-all duration-500 ${tone} ${current ? 'scale-[1.04] ring-4 ring-accent' : ''}`}>
      <div className="flex items-center justify-between gap-3">
        <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-black/25 font-display text-xl text-white">{ANSWER_LABELS[option.id]}</span>
        <span className={`min-w-0 flex-1 break-words text-[clamp(1.1rem,1.1vw+0.6rem,1.9rem)] font-black leading-tight ${option.id % 4 === 3 && !shown ? 'text-ink' : ''}`}>{option.text}</span>
        {shown && option.voterIds?.length > 0 && <Faces ids={option.voterIds} teams={teams} />}
      </div>
      {authored && (
        <div className="truncate text-[clamp(0.95rem,0.7vw+0.5rem,1.4rem)] font-bold text-white/90 animate-pop-in">
          {option.truth
            ? t('A verdade!', 'The truth!')
            : names.length
              ? t(`Mentira de ${names.join(' e ')}`, `A lie by ${names.join(' and ')}`)
              : t('Mentira da casa', 'A lie by the house')}
        </div>
      )}
    </div>
  );
}

// As opções na TV (3D e clássica): na votação só o texto; no reveal, uma de cada vez.
export function MentiraBoard({ round }) {
  const teams = useStore((s) => s.teams);
  const data = round.phaseData || {};
  const { options = [], revealAt } = data;
  const beat = useBeats(revealAt, flatMarks(data));
  const { shown, authored, current } = revealState(data, beat);
  return (
    <div className={`grid w-full gap-x-5 px-3 gap-y-[1.4vh] ${options.length > 4 ? 'grid-cols-3' : 'grid-cols-2'}`}>
      {options.map((option) => (
        <OptionCard
          key={option.id}
          option={option}
          teams={teams}
          shown={!!revealAt && shown.includes(option.id)}
          authored={!!revealAt && authored.includes(option.id)}
          current={current === option.id}
        />
      ))}
    </div>
  );
}
