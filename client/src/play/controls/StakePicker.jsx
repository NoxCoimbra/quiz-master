import { useState } from 'react';
import { sendPick } from '../../net/socket';
import { haptics } from '../../lib/haptics';
import { useStore } from '../../state/store';
import { TimerRing } from '../../ui/TimerRing';
import { t } from '../../i18n';

const CHIP_COLORS = ['bg-answer-0', 'bg-answer-1', 'bg-answer-2', 'bg-answer-3'];

// Apostas Altas: 4 botões de cor = 4 níveis de aposta, em segredo.
// (remonta por pergunta via key no Play — o estado local limpa-se sozinho)
export function StakePicker({ round }) {
  const you = useStore((s) => s.you);
  const { category, stakes = [] } = round.phaseData || {};
  const [picked, setPicked] = useState(null);

  const lockedStake = picked ?? (you?.staked ? you.myStake : null);
  if (lockedStake !== null) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center gap-4 p-8 text-center animate-pop-in">
        <div className="text-6xl">🤫</div>
        <h2 className="font-display text-2xl text-success">{t('Aposta bloqueada', 'Bet locked')}</h2>
        <div className="font-display text-5xl text-accent">{lockedStake}</div>
        <p className="text-white/60">{t('Nem uma palavra às outras equipas…', 'Not a word to the other teams…')}</p>
      </div>
    );
  }

  return (
    <div className="flex flex-1 flex-col justify-center gap-4 p-6 animate-scene-in">
      <div className="flex items-center justify-between">
        <div>
          <div className="text-xs font-bold uppercase tracking-widest text-white/50">{t('Categoria', 'Category')}</div>
          <h2 className="font-display text-xl text-accent">{category}</h2>
        </div>
        {round.deadline && (
          <TimerRing deadline={round.deadline} totalMs={round.durationMs} size={56} />
        )}
      </div>

      <p className="text-center text-white/60">{t('Quanto arriscam? (em segredo)', 'How much will you risk? (in secret)')}</p>

      <div className="grid flex-1 grid-cols-2 gap-4 py-2">
        {stakes.map((value, i) => (
          <button
            key={value}
            onClick={() => {
              haptics.lockIn();
              setPicked(value);
              sendPick('stake', i);
            }}
            className={`flex flex-col items-center justify-center gap-1 rounded-3xl font-display text-white shadow-lg transition-transform active:scale-95 ${CHIP_COLORS[i % 4]}`}
          >
            <span className="text-5xl">{value}</span>
            <span className="text-sm opacity-70">{t('pontos', 'points')}</span>
          </button>
        ))}
      </div>
    </div>
  );
}
