// Imagem, vídeo ou som de uma pergunta. onEnded só é relevante na TV (ronda Memória).
// `sizing` são as classes de limite (altura E largura) — por omissão enche a caixa;
// as cenas passam limites em unidades de viewport (vh/vw) para imagens largas (ex:
// mapas) não transbordarem em ecrãs pequenos — object-contain preserva o rácio.
export function MediaFrame({ media, onEnded, className = '', sizing = 'max-h-full max-w-full', muted = false }) {
  if (!media) return null;
  if (media.type === 'audio') {
    // nos telemóveis (muted) só o ícone — o som toca na TV
    return (
      <div className={`flex flex-col items-center justify-center gap-3 ${className}`}>
        <div className="animate-pulse text-8xl">🔊</div>
        {!muted && <audio src={media.url} autoPlay={media.autoplay !== false} onEnded={onEnded} />}
      </div>
    );
  }
  if (media.type === 'video') {
    return (
      <video
        src={media.url}
        autoPlay={media.autoplay !== false}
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
