// O grande botão vermelho. onPointerDown para latência mínima (buzz é corrida).
export function BigRedButton({ onPress, disabled, label = 'BUZZ', sublabel }) {
  return (
    <div className="flex flex-col items-center gap-4">
      <button
        onPointerDown={disabled ? undefined : onPress}
        disabled={disabled}
        className={`relative flex size-56 items-center justify-center rounded-full border-8 border-red-900 bg-gradient-to-b from-red-500 to-red-700 font-display text-4xl text-white shadow-[0_12px_0_rgba(80,0,0,0.8),0_20px_40px_rgba(0,0,0,0.5)] transition-all active:translate-y-2 active:shadow-[0_4px_0_rgba(80,0,0,0.8)] disabled:opacity-40 disabled:pointer-events-none ${
          disabled ? '' : 'animate-pulse-glow'
        }`}
      >
        {label}
      </button>
      {sublabel && <p className="text-center text-white/70">{sublabel}</p>}
    </div>
  );
}
