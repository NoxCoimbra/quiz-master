import { useState } from 'react';
import { soundManager } from '../sound/SoundManager';
import { t } from '../i18n';

// A política de autoplay exige um gesto antes de tocar som. Overlay inicial
// na TV: um toque desbloqueia o áudio e (opcionalmente) mete em fullscreen.
export function SoundGate() {
  const [unlocked, setUnlocked] = useState(false);

  if (unlocked) return null;

  return (
    <button
      onClick={() => {
        soundManager.unlock();
        soundManager.play('roundStart');
        document.documentElement.requestFullscreen?.().catch(() => {});
        setUnlocked(true);
      }}
      className="fixed inset-0 z-50 flex flex-col items-center justify-center gap-6 bg-stage-950/95 backdrop-blur"
    >
      <div className="text-7xl animate-bounce">🔊</div>
      <div className="font-display text-3xl text-accent">{t('Toca no ecrã para começar', 'Tap the screen to start')}</div>
      <div className="text-white/50">{t('ativa o som e mete em ecrã inteiro', 'turns on sound and goes fullscreen')}</div>
    </button>
  );
}
