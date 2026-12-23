import { useState } from 'react';
import { sendAnswer } from '../../net/socket';
import { haptics } from '../../lib/haptics';
import { AnswerButton } from '../../ui/AnswerButton';
import { TimerRing } from '../../ui/TimerRing';
import { t } from '../../i18n';

// Medidor de Confiança — dois passos no telemóvel:
// 1) escolhe a opção · 2) ajusta o slider 0-100% e bloqueia.
// Só envia no bloqueio: sendAnswer({ option, confidence }).
export function ConfiancaControls({ round }) {
  const options = round.phaseData?.question?.options || [];
  const maxPoints = round.phaseData?.maxPoints || 40;
  const [option, setOption] = useState(null);
  const [confidence, setConfidence] = useState(50);

  const stake = Math.round((maxPoints * confidence) / 100);

  return (
    <div className="flex flex-1 flex-col justify-center gap-4 p-6 animate-scene-in">
      <div className="flex items-center justify-between">
        <span className="text-sm font-bold uppercase tracking-widest text-white/50">
          {t('Pergunta', 'Question')} {round.questionNumber}/{round.totalQuestions}
        </span>
        {round.deadline && <TimerRing deadline={round.deadline} totalMs={round.durationMs} size={56} />}
      </div>

      <div className="flex flex-col gap-3">
        {options.map((label, i) => (
          <div key={i} className={option === i ? 'rounded-2xl ring-4 ring-accent' : ''}>
            <AnswerButton
              index={i}
              label={label}
              onClick={() => {
                haptics.press?.();
                setOption(i);
              }}
            />
          </div>
        ))}
      </div>

      {option !== null && (
        <div className="rounded-2xl border border-stage-line bg-stage-900/70 p-4 animate-pop-in">
          <div className="flex items-baseline justify-between">
            <span className="text-sm uppercase tracking-widest text-white/50">{t('Confiança', 'Confidence')}</span>
            <span className="font-display text-3xl text-accent">{confidence}%</span>
          </div>
          <input
            type="range"
            min="0"
            max="100"
            step="5"
            value={confidence}
            onChange={(e) => setConfidence(Number(e.target.value))}
            className="mt-2 w-full accent-[#ff7a45]"
          />
          <div className="mt-1 flex justify-between text-xs text-white/50">
            <span>{t('palpite grátis', 'free guess')}</span>
            <span>
              {t('certa', 'correct')} <span className="text-success">+{stake}</span> · {t('errada', 'wrong')}{' '}
              <span className="text-danger">−{stake}</span>
            </span>
          </div>
          <button
            onClick={() => {
              haptics.lockIn();
              sendAnswer({ option, confidence });
            }}
            className="mt-3 w-full rounded-2xl bg-accent px-4 py-3 font-display text-xl text-stage-950 transition-all active:scale-95"
          >
            {t('BLOQUEAR', 'LOCK IN')} {confidence}%
          </button>
        </div>
      )}
    </div>
  );
}
