import { useState } from 'react';
import { sendPick } from '../../net/socket';
import { haptics } from '../../lib/haptics';
import { useStore } from '../../state/store';
import { ControlHeader } from '../parts';
import { PhoneScreen } from '../screens';
import { t } from '../../i18n';

const CHIP_COLORS = ['key-0', 'key-1', 'key-2', 'key-3'];

// Apostas Altas: 4 botões de cor = 4 níveis de aposta, em segredo.
// (remonta por pergunta via key no Play — o estado local limpa-se sozinho)
export function StakePicker({ round }) {
  const you = useStore((s) => s.you);
  const { category, stakes = [] } = round.phaseData || {};
  const [picked, setPicked] = useState(null);

  const lockedStake = picked ?? (you?.staked ? you.myStake : null);
  if (lockedStake !== null) {
    return (
      <PhoneScreen
        title={t('Aposta bloqueada', 'Bet locked')}
        subtitle={t('Nem uma palavra às outras equipas…', 'Not a word to the other teams…')}
        tone="accent"
        badge="🤫"
        animate="animate-pop-in"
      >
        <div className="screen rounded-2xl px-6 py-2 font-display text-5xl text-accent">{lockedStake}</div>
      </PhoneScreen>
    );
  }

  return (
    <div className="flex flex-1 flex-col justify-center gap-4 p-5 short:gap-2 short:py-2">
      <ControlHeader title={category} hint={t('Quanto arriscam? (em segredo)', 'How much will you risk? (in secret)')} round={round} />

      <div className="stagger grid flex-1 grid-cols-2 gap-5 py-2 short:grid-cols-4">
        {stakes.map((value, i) => (
          <button
            key={value}
            onClick={() => {
              haptics.lockIn();
              setPicked(value);
              sendPick('stake', i);
            }}
            className={`key flex min-h-24 flex-col items-center justify-center gap-1 rounded-3xl font-display [--key-depth:10px] ${CHIP_COLORS[i % 4]}`}
          >
            <span className="text-5xl">{value}</span>
            <span className="text-base">{t('pontos', 'points')}</span>
          </button>
        ))}
      </div>
    </div>
  );
}
