import { useEffect, useState } from 'react';
import { sendBuzz } from '../../net/socket';
import { haptics } from '../../lib/haptics';
import { useStore } from '../../state/store';
import { BigRedButton } from '../../ui/BigRedButton';
import { Check, X } from 'lucide-react';
import { t } from '../../i18n';

// Reflexo: botão vermelho sempre pronto. Feedback local imediato ao carregar;
// o resultado real (ganhou/penalizou) chega por reflex:result.
export function ReflexoButton() {
  const identity = useStore((s) => s.identity);
  const reflexResult = useStore((s) => s.reflexResult);
  const reflexFlash = useStore((s) => s.reflexFlash);
  const [buzzedAt, setBuzzedAt] = useState(null); // flashNo do par em que carreguei

  const myId = identity?.teamId;
  const outcome = !reflexResult ? null : reflexResult.winnerId === myId ? 'win' : reflexResult.penalizedIds?.includes(myId) ? 'penalty' : null;
  // um par novo muda o flashNo: o feedback anterior sai sozinho
  const flash = outcome || (buzzedAt !== null && buzzedAt === reflexFlash?.flashNo ? 'buzzed' : null);

  useEffect(() => {
    if (outcome === 'win') haptics.correct();
    else if (outcome === 'penalty') haptics.wrong();
  }, [outcome, reflexResult]);

  const bg =
    flash === 'win' ? 'tone-success' : flash === 'penalty' ? 'tone-danger' : '';

  return (
    <div className={`flex flex-1 flex-col items-center justify-center gap-5 p-5 ${bg}`}>
      {/* altura fixa: o botão não pode fugir do dedo */}
      <div role="status" className="flex h-16 items-center justify-center short:h-10">
      {flash === 'win' && <div className="flex items-center gap-2 rounded-2xl bg-success px-5 py-2 font-display text-2xl text-white animate-pop-in"><Check strokeWidth={4} aria-hidden="true" />{t('+ Pontos!', '+ Points!')}</div>}
      {flash === 'penalty' && <div className="flex items-center gap-2 rounded-2xl bg-danger px-5 py-2 font-display text-2xl text-white animate-shake"><X strokeWidth={4} aria-hidden="true" />{t('Ai… −Pontos', 'Ouch… −Points')}</div>}
      {flash === 'buzzed' && !reflexResult && <div className="text-5xl animate-pop-in" aria-hidden="true">💥</div>}
      </div>
      <BigRedButton
        onPress={() => {
          haptics.lockIn();
          setBuzzedAt(reflexFlash?.flashNo ?? null);
          sendBuzz();
        }}
        label={<span className="text-7xl">!</span>}
        sublabel={t('Carrega SÓ quando combinar!', 'Press ONLY when it matches!')}
      />
    </div>
  );
}
