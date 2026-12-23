import { useEffect, useState } from 'react';
import { sendBuzz } from '../../net/socket';
import { haptics } from '../../lib/haptics';
import { useStore } from '../../state/store';
import { BigRedButton } from '../../ui/BigRedButton';
import { t } from '../../i18n';

// Reflexo: botão vermelho sempre pronto. Feedback local imediato ao carregar;
// o resultado real (ganhou/penalizou) chega por reflex:result.
export function ReflexoButton() {
  const identity = useStore((s) => s.identity);
  const reflexResult = useStore((s) => s.reflexResult);
  const reflexFlash = useStore((s) => s.reflexFlash);
  const [flash, setFlash] = useState(null); // 'buzzed' | 'win' | 'penalty'

  // novo flash → limpa o feedback anterior
  useEffect(() => {
    setFlash(null);
  }, [reflexFlash?.flashNo]);

  useEffect(() => {
    if (!reflexResult) return;
    const myId = identity?.teamId;
    if (reflexResult.winnerId === myId) {
      setFlash('win');
      haptics.correct();
    } else if (reflexResult.penalizedIds?.includes(myId)) {
      setFlash('penalty');
      haptics.wrong();
    }
  }, [reflexResult, identity]);

  const bg =
    flash === 'win' ? 'bg-success/20' : flash === 'penalty' ? 'bg-danger/20' : '';

  return (
    <div className={`flex flex-1 flex-col items-center justify-center gap-6 p-6 transition-colors ${bg}`}>
      {flash === 'win' && <div className="font-display text-3xl text-success animate-pop-in">{t('+ Pontos! 🎉', '+ Points! 🎉')}</div>}
      {flash === 'penalty' && <div className="font-display text-3xl text-danger animate-shake">{t('Ai… −Pontos', 'Ouch… −Points')}</div>}
      {flash === 'buzzed' && !reflexResult && <div className="font-display text-2xl text-accent">💥</div>}
      <BigRedButton
        onPress={() => {
          haptics.lockIn();
          setFlash('buzzed');
          sendBuzz();
        }}
        label="!"
        sublabel={t('Carrega SÓ quando combinar!', 'Press ONLY when it matches!')}
      />
    </div>
  );
}
