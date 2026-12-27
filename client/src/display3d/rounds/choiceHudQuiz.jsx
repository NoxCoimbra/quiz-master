/* eslint-disable react-refresh/only-export-components */
import { ANSWER_LABELS } from '../../config';
import { MediaFrame } from '../../ui/MediaFrame';
import { THEME } from '../theme';

// Pergunta de 4 opções por cima de um palco 3D: opções numa linha em baixo se
// forem curtas (o palco fica com mais altura), em 2×2 se forem longas; com
// imagem, tudo passa para uma coluna à direita. `choiceRegion` diz ao
// realizador que zona do ecrã sobra — as duas funções têm de bater certo.

const ANSWER_BG = ['bg-answer-0', 'bg-answer-1', 'bg-answer-2', 'bg-answer-3'];
export const hasPicture = (question) => !!question?.media && question.media.type !== 'audio';
const isShort = (question) => (question?.options || []).every((option) => String(option).length <= 19);

export function choiceRegion(question) {
  const y0 = (question?.text?.length || 0) > 72 ? 0.285 : 0.25; // pergunta de 3 linhas → barra mais alta
  if (hasPicture(question)) return { x0: 0.01, x1: 0.57, y0: 0.27, y1: 0.98 };
  return { x0: 0.02, x1: 0.98, y0, y1: question && isShort(question) ? 0.865 : 0.765 };
}

export function ChoiceAnswers({ question, correct = null }) {
  if (!question?.options) return null;
  const picture = hasPicture(question);
  const layout = picture ? 'grid-cols-1' : isShort(question) ? 'grid-cols-4' : 'grid-cols-2';
  const long = question.options.some((option) => String(option).length > 55);
  const answers = (
    <div className={`grid w-full gap-3 ${layout}`}>
      {question.options.map((option, i) => {
        const isCorrect = correct === i;
        const dim = correct !== null && !isCorrect;
        return (
          <div
            key={i}
            className={`flex items-center gap-3 rounded-2xl px-4 py-[1.1vh] font-bold leading-tight shadow-lg transition-all duration-500 ${
              long ? 'text-[clamp(1rem,0.8vw+0.5rem,1.5rem)]' : 'text-[clamp(1.15rem,1.05vw+0.6rem,2rem)]'
            } ${ANSWER_BG[i % 4]} ${isCorrect ? 'ring-4 ring-white shadow-[0_0_44px_rgba(34,197,94,0.8)]' : ''} ${dim ? 'brightness-[0.38] saturate-50' : ''}`}
            style={{ color: THEME.answerText[i % 4] }}
          >
            <span className="flex size-[1.7em] shrink-0 items-center justify-center rounded-xl bg-black/25 font-display">
              {isCorrect ? '✓' : ANSWER_LABELS[i % ANSWER_LABELS.length]}
            </span>
            <span className="min-w-0 break-words">{option}</span>
          </div>
        );
      })}
    </div>
  );
  if (!picture) return <div className="mt-auto">{answers}</div>;
  return (
    <div className="ml-auto flex min-h-0 w-[36vw] flex-1 flex-col justify-center gap-[1.6vh]">
      <div className="flex min-h-0 justify-center">
        <MediaFrame media={question.media} sizing="max-h-[36vh] max-w-full" className="border-4 border-white/80 bg-stage-950 shadow-2xl" />
      </div>
      {answers}
    </div>
  );
}
