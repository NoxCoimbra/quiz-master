import { useState } from 'react';
import { sendAnswer } from '../../net/socket';
import { haptics } from '../../lib/haptics';
import { AnswerButton } from '../../ui/AnswerButton';
import { ControlHeader } from '../parts';
import { t } from '../../i18n';

// Os 4 botões coloridos clássicos. As opções vêm da pergunta (round.phaseData),
// mas a pergunta em si está na TV — aqui só os controlos.
export function FourAnswerButtons({ round, compact = false }) {
  const options = round.phaseData?.question?.options || [];
  const size = compact || options.length > 4 ? 'md' : 'lg';
  const [picked, setPicked] = useState(null); // realce imediato, até o servidor confirmar

  return (
    <div className="flex flex-1 flex-col justify-center gap-[clamp(0.5rem,2dvh,1rem)] px-5 py-[clamp(0.6rem,2.4dvh,1.25rem)] short:gap-2">
      <ControlHeader title={`${t('Pergunta', 'Question')} ${round.questionNumber}${round.totalQuestions ? `/${round.totalQuestions}` : ''}`} hint={t('Lê na TV, responde aqui', 'Read it on the TV, answer here')} round={round} />
      <div className="stagger flex flex-1 flex-col justify-center gap-[clamp(0.6rem,2dvh,1.1rem)] short:grid short:grid-cols-2 short:content-center">
        {options.map((option, i) => (
          <AnswerButton
            key={i}
            index={i}
            label={option}
            size={size}
            state={picked === i ? 'selected' : 'idle'}
            onClick={() => {
              haptics.lockIn();
              setPicked(i);
              sendAnswer(i);
            }}
          />
        ))}
      </div>
    </div>
  );
}
