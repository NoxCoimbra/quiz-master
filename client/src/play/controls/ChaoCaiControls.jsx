import { Check, X } from 'lucide-react';
import { sendAnswer } from '../../net/socket';
import { haptics } from '../../lib/haptics';
import { TimerRing } from '../../ui/TimerRing';
import { t } from '../../i18n';

// O Chão Cai: dois botões gigantes = os dois lados do chão.
export function ChaoCaiControls({ round }) {
  const { wave, waves, alive = [] } = round.phaseData || {};

  function answer(value) {
    haptics.lockIn();
    sendAnswer(value);
  }

  return (
    <div className="flex flex-1 flex-col justify-center gap-4 p-6 animate-scene-in">
      <div className="flex items-center justify-between">
        <div>
          <div className="font-display text-lg text-accent">{t(`Onda ${wave}/${waves}`, `Wave ${wave}/${waves}`)}</div>
          <div className="text-sm text-white/50">{t(`${alive.length} de pé`, `${alive.length} standing`)}</div>
        </div>
        {round.deadline && <TimerRing deadline={round.deadline} totalMs={round.durationMs} size={56} />}
      </div>

      <div className="grid flex-1 grid-rows-2 gap-4 py-4">
        <button
          onClick={() => answer(true)}
          className="flex items-center justify-center gap-3 rounded-3xl bg-success font-display text-4xl text-white shadow-lg transition-transform active:scale-95"
        >
          <Check className="size-10" strokeWidth={3} /> {t('VERDADEIRO', 'TRUE')}
        </button>
        <button
          onClick={() => answer(false)}
          className="flex items-center justify-center gap-3 rounded-3xl bg-danger font-display text-4xl text-white shadow-lg transition-transform active:scale-95"
        >
          <X className="size-10" strokeWidth={3} /> {t('FALSO', 'FALSE')}
        </button>
      </div>
    </div>
  );
}
