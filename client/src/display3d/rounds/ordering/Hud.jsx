import { useState } from 'react';
import { ANSWER_LABELS } from '../../../config';
import { Phase } from '../../../net/protocol';
import { useStore } from '../../../state/store';
import { t } from '../../../i18n';
import { MediaFrame } from '../../../ui/MediaFrame';
import { THEME } from '../../theme';
import { Banner, QuestionBar } from '../hud';
import { hasVisualMedia, stageElapsedMs } from '../motion';
import { LANDINGS, RESULT_MS } from './layout';

const ANSWER_BG = ['bg-answer-0', 'bg-answer-1', 'bg-answer-2', 'bg-answer-3'];

// Entra em cena `atMs` depois do início do reveal (numa TV que religa a meio, já lá está).
function Appear({ round, atMs, className = '', children }) {
  const [delay] = useState(() => atMs - stageElapsedMs(round));
  return (
    <div className={`animate-pop-in ${className}`} style={{ animationDelay: `${delay}ms` }}>
      {children}
    </div>
  );
}

function Item({ option, optionIndex }) {
  return (
    <div
      className={`flex h-full items-center gap-3 rounded-2xl px-4 py-[1.2vh] text-[clamp(1.05rem,1vw+0.5rem,1.9rem)] font-bold leading-tight shadow-lg ${ANSWER_BG[optionIndex % 4]}`}
      style={{ color: THEME.answerText[optionIndex % 4] }}
    >
      <span className="flex size-[1.7em] shrink-0 items-center justify-center rounded-xl bg-black/25 font-display">
        {ANSWER_LABELS[optionIndex % 4]}
      </span>
      <span className="min-w-0 break-words">{option}</span>
    </div>
  );
}

// Ordena Lá Isso: pergunta em cima, as quatro coisas em baixo. No reveal a fila
// de baixo volta a encher pela ordem certa, ao ritmo das caixas do tapete.
export function OrderingHud({ round }) {
  const teams = useStore((s) => s.teams);
  const lastQuestion = useStore((s) => s.lastQuestion);
  const data = round.phaseData || {};
  const question = data.question || lastQuestion;
  const options = question?.options || [];
  const isReveal = round.phase === Phase.REVEAL;
  const perfect = isReveal
    ? (data.perTeam || []).filter((p) => p.correct).map((p) => teams.find((team) => team.teamId === p.teamId)?.name).filter(Boolean)
    : [];

  return (
    <div key={question?.id} className="flex h-full flex-col gap-[1.5vh] px-[3vw] py-[2.5vh]">
      <QuestionBar
        kicker={`${t('Ordenação', 'Ordering')} ${round.questionNumber}/${round.totalQuestions}${question?.category ? ` · ${question.category}` : ''}`}
        text={question?.text}
        round={round}
        right={question?.media?.type === 'audio' ? <MediaFrame media={question.media} /> : null}
        showTimer={!isReveal}
      />
      {isReveal && (
        <Appear round={round} atMs={RESULT_MS} className="self-center">
          <Banner tone={perfect.length ? 'success' : 'danger'}>
            {perfect.length === 0
              ? t('Ninguém fez a ordem toda', 'Nobody got the full order')
              : perfect.length > 3
                ? t(`Ordem perfeita para ${perfect.length} equipas!`, `Perfect order for ${perfect.length} teams!`)
                : `${t('Ordem perfeita:', 'Perfect order:')} ${perfect.join(', ')}`}
          </Banner>
        </Appear>
      )}
      {hasVisualMedia(question) && (
        <div className="absolute left-[3vw] top-[26vh] flex h-[54vh] w-[28vw] items-center justify-center">
          <MediaFrame media={question.media} sizing="max-h-[54vh] max-w-full" className="border-4 border-white/80 bg-stage-950 shadow-2xl" />
        </div>
      )}
      <div className="mt-auto grid h-[12.5vh] grid-cols-4 gap-4">
        {isReveal
          ? (data.correctOrder || []).map((optionIndex, position) => (
              <div key={`certa-${position}`} className="relative rounded-2xl border-[3px] border-dashed border-white/45 bg-stage-950/80">
                <span className="absolute inset-0 flex items-center justify-center font-display text-[clamp(1.6rem,2.4vw,3.4rem)] text-white/50">
                  {t(`${position + 1}º`, `${position + 1}`)}
                </span>
                <Appear round={round} atMs={LANDINGS[position]} className="absolute -inset-[3px]">
                  <Item option={options[optionIndex]} optionIndex={optionIndex} />
                  <span className="absolute -left-2 -top-4 flex h-9 min-w-9 items-center justify-center rounded-full bg-white px-2 font-display text-xl text-stage-950 shadow-lg">
                    {t(`${position + 1}º`, `${position + 1}`)}
                  </span>
                </Appear>
              </div>
            ))
          : options.map((option, i) => <Item key={`opcao-${i}`} option={option} optionIndex={i} />)}
      </div>
    </div>
  );
}
