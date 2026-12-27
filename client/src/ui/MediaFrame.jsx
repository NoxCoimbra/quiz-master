import { useEffect, useRef } from 'react';
import { useStore } from '../state/store';

// O clip para com o jogo e continua de onde ficou. Só retoma o que a pausa
// parou: um clip já acabado não recomeça.
function usePauseWithGame(autoplay) {
  const ref = useRef(null);
  const paused = useStore((s) => !!s.game?.paused);
  useEffect(() => {
    const el = ref.current;
    if (!paused || !el || el.ended) return undefined;
    // TV aberta a meio da pausa: o autoplay ainda não arrancou, mas conta
    if (el.paused && !autoplay) return undefined;
    el.pause();
    return () => {
      if (el.isConnected) el.play().catch(() => {});
    };
  }, [paused, autoplay]);
  return ref;
}

// Imagem, vídeo ou som de uma pergunta. onEnded só é relevante na TV (ronda Memória).
// `sizing` são as classes de limite (altura E largura) — por omissão enche a caixa;
// as cenas passam limites em unidades de viewport (vh/vw) para imagens largas (ex:
// mapas) não transbordarem em ecrãs pequenos — object-contain preserva o rácio.
export function MediaFrame({ media, onEnded, className = '', sizing = 'max-h-full max-w-full', muted = false }) {
  const autoplay = media?.autoplay !== false;
  const clip = usePauseWithGame(autoplay);
  if (!media) return null;
  if (media.type === 'audio') {
    // nos telemóveis (muted) só o ícone — o som toca na TV
    return (
      <div className={`flex flex-col items-center justify-center gap-3 ${className}`}>
        <div className="animate-pulse text-8xl">🔊</div>
        {!muted && <audio ref={clip} src={media.url} autoPlay={autoplay} onEnded={onEnded} />}
      </div>
    );
  }
  if (media.type === 'video') {
    return (
      <video
        ref={clip}
        src={media.url}
        autoPlay={autoplay}
        muted={muted}
        playsInline
        onEnded={onEnded}
        className={`rounded-2xl object-contain ${sizing} ${className}`}
      />
    );
  }
  return (
    <img
      src={media.url}
      alt=""
      className={`rounded-2xl object-contain ${sizing} ${className}`}
    />
  );
}
