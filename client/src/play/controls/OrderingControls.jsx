import { useState } from 'react';
import { Undo2 } from 'lucide-react';
import { sendAnswer } from '../../net/socket';
import { haptics } from '../../lib/haptics';
import { AnswerButton } from '../../ui/AnswerButton';
import { TimerRing } from '../../ui/TimerRing';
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
    <div className="flex flex-1 flex-col justify-center gap-4 p-6 animate-scene-in">
      <div className="flex items-center justify-between">
        <span className="text-sm font-bold uppercase tracking-widest text-white/50">
          {t('Toca pela ordem certa', 'Tap in the right order')}
        </span>
        {round.deadline && (
          <TimerRing deadline={round.deadline} totalMs={round.durationMs} size={56} />
        )}
      </div>

      <div className="flex flex-1 flex-col justify-center gap-3">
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
                <span className="absolute -left-2 -top-2 flex size-8 items-center justify-center rounded-full bg-accent font-display text-lg text-stage-950 animate-pop-in">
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
