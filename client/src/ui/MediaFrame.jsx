// Imagem, vídeo ou som de uma pergunta. onEnded só é relevante na TV (ronda Memória).
export function MediaFrame({ media, onEnded, className = '', muted = false }) {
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
        className={`max-h-full max-w-full rounded-2xl object-contain ${className}`}
      />
    );
  }
  return (
    <img
      src={media.url}
      alt=""
      className={`max-h-full max-w-full rounded-2xl object-contain ${className}`}
    />
  );
}
