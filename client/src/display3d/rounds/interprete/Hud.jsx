import { Phase } from '../../../net/protocol';
import { useStore } from '../../../state/store';
import { t } from '../../../i18n';
import { MediaFrame } from '../../../ui/MediaFrame';
import { useBeats } from '../acting';
import { ChoiceAnswers } from '../choiceHud';
import { Banner, QuestionBar } from '../hud';
import { VERDICT } from './layout';

// Palavras Proibidas: durante a pergunta a TV só diz QUEM descreve; a carta
// (nome + proibidas) é segredo do telemóvel e o servidor só a manda no reveal.
export function InterpreteHud({ round }) {
  const teams = useStore((s) => s.teams);
  const lastQuestion = useStore((s) => s.lastQuestion);
  const data = round.phaseData || {};
  const question = data.question || lastQuestion;
  const isReveal = round.phase === Phase.REVEAL;
  const beat = useBeats(isReveal ? data.revealAt : null, [350, VERDICT]);
  const describer = teams.find((team) => team.teamId === data.describerTeamId)?.name || data.describerName || t('Alguém', 'Someone');
  const n = data.nCorrect;

  let banner = null;
  if (!isReveal) {
    banner = <Banner>{t(`${describer} está a descrever — atenção às proibidas!`, `${describer} is describing — listen for forbidden words!`)}</Banner>;
  } else if (beat >= 2) {
    banner = n > 0 ? (
      <Banner tone="success">
        {t(`${n} ${n === 1 ? 'equipa acertou' : 'equipas acertaram'} · ${describer} +${data.describerDelta}`, `${n} ${n === 1 ? 'team' : 'teams'} got it · ${describer} +${data.describerDelta}`)}
      </Banner>
    ) : (
      <Banner tone="danger">{t('Ninguém acertou pela descrição', 'Nobody got it from the description')}</Banner>
    );
  }

  return (
    <div key={round.questionNumber} className="flex h-full flex-col gap-[1.2vh] px-[3vw] py-[2.5vh]">
      <QuestionBar
        kicker={`${t('Palavras Proibidas · carta', 'Forbidden Words · card')} ${round.questionNumber}/${round.totalQuestions}${question?.category && !isReveal ? ` · ${question.category}` : ''}`}
        text={question?.text}
        round={round}
        right={isReveal ? <Forbidden words={data.forbidden} /> : question?.media ? <MediaFrame media={question.media} sizing="max-h-[12vh] max-w-[20vw]" /> : null}
        showTimer={!isReveal}
      />
      {banner}
      <div className="mt-auto animate-slide-up">
        <ChoiceAnswers options={question?.options} correct={isReveal ? data.correct : null} columns={3} />
      </div>
    </div>
  );
}

// A carta já saiu: na barra de cima, o que não se podia dizer.
function Forbidden({ words = [] }) {
  if (!words.length) return null;
  return (
    <div className="max-w-[44vw] shrink-0 animate-pop-in">
      <div className="mb-1.5 text-right text-[clamp(0.8rem,0.5vw+0.5rem,1.15rem)] font-bold uppercase tracking-[0.2em] text-danger">{t('Era proibido dizer', "You couldn't say")}</div>
      <div className="flex flex-wrap justify-end gap-x-2 gap-y-1.5">
        {words.map((word) => (
          <span key={word} className="rounded-full border-2 border-danger px-4 py-0.5 text-[clamp(0.95rem,0.75vw+0.45rem,1.5rem)] font-bold text-white line-through decoration-danger decoration-[3px]">
            {word}
          </span>
        ))}
      </div>
    </div>
  );
}
