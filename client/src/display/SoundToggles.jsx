import { useState } from 'react';
import { soundManager } from '../sound/SoundManager';
import { getLang, t } from '../i18n';

// Botões discretos na margem direita da TV (nenhum HUD chega lá): calar o apresentador e/ou a música de fundo.
export function SoundToggles() {
  const [prefs, setPrefs] = useState(soundManager.prefs);
  const buttons = [
    // o apresentador só existe em português
    ...(getLang() === 'pt' ? [{ pref: 'voice', icon: '🎙️', label: 'Apresentador' }] : []),
    { pref: 'bed', icon: '🎵', label: t('Música de fundo', 'Background music') },
  ];
  return (
    <div className="fixed right-0 top-1/2 z-40 flex -translate-y-1/2 flex-col gap-1 opacity-30 transition-opacity hover:opacity-100">
      {buttons.map(({ pref, icon, label }) => (
        <button
          key={pref}
          title={label}
          aria-label={label}
          aria-pressed={prefs[pref]}
          onClick={() => setPrefs(soundManager.toggle(pref))}
          className={`rounded-lg px-1 py-1 text-base leading-none ${prefs[pref] ? '' : 'opacity-30 grayscale line-through'}`}
        >
          {icon}
        </button>
      ))}
    </div>
  );
}
