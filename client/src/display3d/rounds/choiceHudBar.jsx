import { ANSWER_LABELS } from '../../config';
import { Phase } from '../../net/protocol';
import { useStore } from '../../state/store';
import { MediaFrame } from '../../ui/MediaFrame';
import { THEME } from '../theme';
import { QuestionBar } from './hud';
import { hasVisualMedia } from './motion';

const ANSWER_BG = ['bg-answer-0', 'bg-answer-1', 'bg-answer-2', 'bg-answer-3'];

function Answers({ options, correct, stacked }) {
  const long = options.some((option) => String(option).length > 55);
  // empilhadas ao lado de uma imagem têm só 44vh para as 4 respostas e a nota: as medidas seguem a altura
  const text = stacked
    ? long ? 'text-[clamp(0.8rem,min(0.8vw+0.4rem,2.4vh),1.5rem)]' : 'text-[clamp(0.9rem,min(1.2vw+0.6rem,3vh),2.1rem)]'
    : long ? 'text-[clamp(1rem,0.8vw+0.5rem,1.5rem)]' : 'text-[clamp(1.25rem,1.2vw+0.6rem,2.1rem)]';
  return (
    <div className={`grid w-full ${stacked ? 'grid-cols-1 gap-[1vh]' : 'grid-cols-2 gap-3 2xl:gap-4'}`}>
      {options.map((option, i) => {
        const isCorrect = correct === i;
        const dim = correct !== null && !isCorrect;
        return (
          <div
            key={i}
            className={`flex items-center gap-4 rounded-2xl px-5 ${stacked ? 'py-[0.6vh]' : 'py-[1.1vh]'} font-bold leading-tight shadow-lg transition-all duration-500 ${text} ${ANSWER_BG[i % 4]} ${
              isCorrect ? 'ring-4 ring-white shadow-[0_0_44px_rgba(34,197,94,0.8)]' : ''
            } ${dim ? 'opacity-35 saturate-0' : ''}`}
            style={{ color: THEME.answerText[i % 4] }}
          >
            <span className="flex size-[1.7em] shrink-0 items-center justify-center rounded-xl bg-black/25 font-display">
              {isCorrect ? '✓' : ANSWER_LABELS[i % ANSWER_LABELS.length]}
            </span>
            <span>{option}</span>
          </div>
        );
      })}
    </div>
  );
}

// Pergunta de 4 opções por cima de um palco próprio: pergunta em cima, respostas
// em baixo, a faixa do meio livre para o 3D (QUESTION_REGION / MEDIA_REGION).
// `note` = linha própria da ronda, logo acima das respostas.
export function ChoiceHud({ round, kicker, note = null }) {
  const lastQuestion = useStore((s) => s.lastQuestion);
  const question = round.phaseData?.question || lastQuestion;
  const isReveal = round.phase === Phase.REVEAL;
  const visual = hasVisualMedia(question);
  const answers = question?.options && (
    <Answers options={question.options} correct={isReveal ? round.phaseData.correct : null} stacked={visual} />
  );
  return (
    // key: o media não recomeça entre a pergunta e o reveal, mas troca com a pergunta
    <div key={question?.id} className="flex h-full flex-col gap-[1.5vh] px-[3vw] py-[2.5vh]">
      <QuestionBar
        kicker={`${kicker}${question?.category ? ` · ${question.category}` : ''}`}
        text={question?.text}
        round={round}
        right={question?.media?.type === 'audio' ? <MediaFrame media={question.media} /> : null}
        showTimer={!isReveal}
      />
      {visual ? (
        <div className="flex h-[44vh] items-center justify-center gap-[2vw]">
          <div className="flex h-full min-w-0 flex-1 items-center justify-center animate-pop-in">
            <MediaFrame media={question.media} sizing="max-h-[44vh] max-w-full" className="border-4 border-white/80 bg-stage-950 shadow-2xl" />
          </div>
          {/* my-auto: se não couber, cresce para baixo — nunca para trás da pergunta */}
          <div className="my-auto flex w-[42vw] shrink-0 flex-col gap-[1vh]">
            {answers}
            {note}
          </div>
        </div>
      ) : (
        <div className="mt-auto flex flex-col gap-[1.5vh] animate-slide-up">
          {note}
          {answers}
        </div>
      )}
    </div>
  );
}
