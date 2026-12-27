import { Pause, Play } from 'lucide-react';
import { Button } from '../ui/primitives';
import { t } from '../i18n';

// `pause` = usePause(), partilhado: o cooldown vale para as duas teclas.

// No cabeçalho, longe dos botões de resposta.
export function PauseKey({ pause }) {
  if (!pause.allowed || pause.paused) return null;
  return (
    <button
      type="button"
      aria-label={t('Pausar o jogo', 'Pause the game')}
      disabled={pause.cooling}
      onClick={pause.toggle}
      className="key key-thin key-quiet flex size-11 shrink-0 items-center justify-center rounded-xl disabled:opacity-45"
    >
      <Pause className="size-5 fill-current" aria-hidden="true" />
    </button>
  );
}

export function PausedBanner({ pause }) {
  if (!pause.paused) return null;
  return (
    <div className="your-turn flex flex-wrap items-center justify-center gap-x-4 gap-y-3 px-4 py-3">
      <div role="status" className="flex items-center gap-2 font-display text-lg">
        <Pause className="size-5 shrink-0 fill-current" aria-hidden="true" />
        {pause.pausedBy ? t(`Pausa: ${pause.pausedBy}`, `Paused: ${pause.pausedBy}`) : t('Jogo em pausa', 'Game paused')}
      </div>
      {pause.allowed && (
        <Button variant="ghost" disabled={pause.cooling} onClick={pause.toggle} className="flex items-center gap-2 font-display text-lg">
          <Play className="size-5 fill-current" aria-hidden="true" /> {t('Retomar', 'Resume')}
        </Button>
      )}
    </div>
  );
}
