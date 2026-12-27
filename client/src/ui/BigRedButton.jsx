// O grande botão vermelho, montado numa base creme. onPointerDown para latência
// mínima (buzz é corrida); o teclado entra por onKeyDown.
export function BigRedButton({ onPress, disabled, label = 'BUZZ', sublabel }) {
  return (
    <div className="flex flex-col items-center gap-6 short:flex-row short:gap-8">
      <div className="relative size-[min(16rem,72vw,39dvh)] shrink-0 short:size-[min(13rem,52dvh)]">
        {!disabled && <span className="buzz-wave" aria-hidden="true" />}
        <span className="absolute inset-0 rounded-full bg-cream shadow-[inset_0_-10px_0_#cdbf9d,0_10px_0_var(--color-wood-dark),0_22px_30px_rgb(0_0_0/0.45)]" aria-hidden="true" />
        <button
          type="button"
          onPointerDown={disabled ? undefined : onPress}
          onKeyDown={(event) => {
            if (!disabled && !event.repeat && (event.key === 'Enter' || event.key === ' ')) onPress();
          }}
          disabled={disabled}
          className="absolute inset-[11%] -top-[1%] bottom-[23%] flex touch-manipulation items-center justify-center rounded-full bg-[radial-gradient(circle_at_50%_22%,#e0402f,#b3201c_62%)] font-display text-4xl text-white shadow-[inset_0_6px_0_rgb(255_255_255/0.28),0_18px_0_#6d100e] transition-[transform,box-shadow] duration-75 [text-shadow:0_3px_0_#6d100e] active:translate-y-[14px] active:shadow-[inset_0_3px_0_rgb(255_255_255/0.2),0_4px_0_#6d100e] disabled:pointer-events-none disabled:opacity-40"
        >
          {label}
        </button>
      </div>
      {sublabel && <p className="min-w-0 max-w-xs text-center [overflow-wrap:anywhere] [@media(max-height:600px)]:text-sm font-bold text-cream/85 short:text-left">{sublabel}</p>}
    </div>
  );
}
