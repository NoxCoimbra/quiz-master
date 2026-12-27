import { useState } from 'react';
import { Undo2 } from 'lucide-react';
import { sendAnswer } from '../../net/socket';
import { haptics } from '../../lib/haptics';
import { ANSWER_LABELS } from '../../config';
import { AnswerButton } from '../../ui/AnswerButton';
import { ControlHeader } from '../parts';
import { Button } from '../../ui/primitives';
import { t } from '../../i18n';

// Ordenação: toca nas 4 opções pela ordem certa. Podes corrigir antes do 4.º
// toque — ao completares a sequência, submete automaticamente.
export function OrderingControls({ round }) {
  const options = round.phaseData?.question?.options || [];
  const [order, setOrder] = useState([]);

  function tap(index) {
    if (order.includes(index)) return;
    haptics.lockIn();
    const next = [...order, index];
    setOrder(next);
    if (next.length === 4) sendAnswer(next);
  }

  function undo() {
    setOrder((prev) => prev.slice(0, -1));
  }

  return (
    <div className="flex flex-1 flex-col justify-center gap-[clamp(0.5rem,2dvh,1rem)] px-5 py-[clamp(0.6rem,2.4dvh,1.25rem)] short:gap-2">
      <ControlHeader
        title={t('Toca pela ordem certa', 'Tap in the right order')}
        hint={
          <span className="mt-1.5 flex gap-2" role="img" aria-label={t(`${order.length} de 4 escolhidas`, `${order.length} of 4 picked`)}>
            {[0, 1, 2, 3].map((slot) => (
              <span key={slot} className={`flex size-8 items-center justify-center rounded-lg border-2 font-display ${order[slot] !== undefined ? 'border-accent bg-accent text-stage-950' : 'border-dashed border-cream/60 text-cream/75'}`}>
                {order[slot] !== undefined ? ANSWER_LABELS[order[slot]] : slot + 1}
              </span>
            ))}
          </span>
        }
        round={round}
      />

      <div className="stagger flex flex-1 flex-col justify-center gap-[clamp(0.6rem,2dvh,1.1rem)] short:grid short:grid-cols-2 short:content-center">
        {options.map((option, i) => {
          const position = order.indexOf(i);
          return (
            <div key={i} className="relative">
              <AnswerButton
                index={i}
                label={option}
                state={position >= 0 ? 'selected' : 'idle'}
                onClick={() => tap(i)}
              />
              {position >= 0 && (
                <span className="badge-stamp pointer-events-none absolute -left-2 -top-3 z-10 flex size-9 items-center justify-center rounded-full border-2 border-stage-950 bg-cream font-display text-lg text-stage-950">
                  {position + 1}
                </span>
              )}
            </div>
          );
        })}
      </div>

      <Button variant="ghost" onClick={undo} disabled={order.length === 0} className="flex items-center justify-center gap-2">
        <Undo2 className="size-4" /> {t('Corrigir último', 'Undo last')}
      </Button>
    </div>
  );
}
