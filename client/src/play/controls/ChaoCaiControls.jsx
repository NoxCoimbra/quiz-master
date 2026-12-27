import { Check, X } from 'lucide-react';
import { sendAnswer } from '../../net/socket';
import { haptics } from '../../lib/haptics';
import { ControlHeader } from '../parts';
import { t } from '../../i18n';

// O Chão Cai: dois botões gigantes = os dois lados do chão.
export function ChaoCaiControls({ round }) {
  const { wave, waves, alive = [] } = round.phaseData || {};

  function answer(value) {
    haptics.lockIn();
    sendAnswer(value);
  }

  return (
    <div className="flex flex-1 flex-col justify-center gap-4 p-5 short:gap-2 short:py-2">
      <ControlHeader title={t(`Onda ${wave}/${waves}`, `Wave ${wave}/${waves}`)} hint={t(`${alive.length} de pé — escolhe o teu lado`, `${alive.length} standing — pick your side`)} round={round} />

      <div className="stagger grid flex-1 grid-rows-2 gap-5 py-2 short:grid-cols-2 short:grid-rows-1">
        <button
          onClick={() => answer(true)}
          className="key key-success flex min-w-0 items-center justify-center gap-3 rounded-3xl font-display text-[clamp(1.6rem,9vw,2.4rem)] [--key-depth:12px] short:text-3xl"
        >
          <Check className="size-10 shrink-0" strokeWidth={3} /> {t('VERDADEIRO', 'TRUE')}
        </button>
        <button
          onClick={() => answer(false)}
          className="key key-danger flex min-w-0 items-center justify-center gap-3 rounded-3xl font-display text-[clamp(1.6rem,9vw,2.4rem)] [--key-depth:12px] short:text-3xl"
        >
          <X className="size-10 shrink-0" strokeWidth={3} /> {t('FALSO', 'FALSE')}
        </button>
      </div>
    </div>
  );
}
