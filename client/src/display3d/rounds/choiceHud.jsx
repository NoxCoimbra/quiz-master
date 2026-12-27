/* eslint-disable react-refresh/only-export-components */
import { ANSWER_LABELS } from '../../config';
import { useStore } from '../../state/store';
import { MediaFrame } from '../../ui/MediaFrame';
import { THEME } from '../theme';

// Grelha de respostas para os palcos com escolha múltipla (4 ou 6 opções).

const ANSWER_BG = ['bg-answer-0', 'bg-answer-1', 'bg-answer-2', 'bg-answer-3'];

// Pergunta com imagem ou vídeo: precisa de outro enquadramento. No REVEAL a
// pergunta já não vem no phaseData — usa-se a última conhecida.
export function hasVisualMedia(round) {
  const media = (round.phaseData?.question || useStore.getState().lastQuestion)?.media;
  return !!media && media.type !== 'audio';
}

export function ChoiceAnswers({ options = [], correct = null, columns = 2 }) {
  const long = options.some((option) => String(option).length > 55);
  const text = long ? 'text-[clamp(0.95rem,0.75vw+0.45rem,1.4rem)]' : 'text-[clamp(1.2rem,1.1vw+0.6rem,2rem)]';
  return (
    <div className="grid w-full gap-[1.1vh] gap-x-3" style={{ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` }}>
      {options.map((option, i) => {
        const isCorrect = correct === i;
        const dim = correct !== null && !isCorrect;
        return (
          <div
            key={i}
            className={`flex items-center gap-4 rounded-2xl px-5 py-[0.9vh] font-bold leading-tight shadow-lg transition-all duration-500 ${text} ${dim ? 'bg-stage-950/90' : ANSWER_BG[i % 4]} ${
              isCorrect ? 'ring-4 ring-white shadow-[0_0_44px_rgba(34,197,94,0.8)]' : ''
            }`}
            style={{ color: dim ? 'rgba(255,255,255,0.5)' : THEME.answerText[i % 4] }}
          >
            <span className="flex size-[1.7em] shrink-0 items-center justify-center rounded-xl bg-black/25 font-display">
              {isCorrect ? '✓' : ANSWER_LABELS[i % ANSWER_LABELS.length]}
            </span>
            <span className="min-w-0">{option}</span>
          </div>
        );
      })}
    </div>
  );
}

// Imagem à esquerda, respostas à direita: a metade de baixo fica para o palco.
export function MediaAnswers({ media, options, correct }) {
  return (
    <div className="flex h-[43vh] items-center justify-center gap-[2vw]">
      <div className="flex h-full min-w-0 flex-1 items-center justify-center animate-pop-in">
        <MediaFrame media={media} sizing="max-h-[43vh] max-w-full" className="border-4 border-white/80 bg-stage-950 shadow-2xl" />
      </div>
      <div className="w-[42vw] shrink-0">
        <ChoiceAnswers options={options} correct={correct} columns={1} />
      </div>
    </div>
  );
}
