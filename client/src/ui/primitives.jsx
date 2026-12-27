// Primitivas partilhadas: Button, Card, SceneTitle, Modal.

export function Button({ variant = 'primary', className = '', disabled, children, ...props }) {
  const variants = {
    primary: 'key-accent',
    ghost: 'key-quiet',
    danger: 'key-danger',
    success: 'key-success',
  };
  return (
    <button
      disabled={disabled}
      className={`key key-thin min-h-11 rounded-2xl px-5 py-3 font-bold hover:brightness-110 disabled:opacity-45 disabled:pointer-events-none ${variants[variant]} ${className}`}
      {...props}
    >
      {children}
    </button>
  );
}

export function Card({ className = '', children, ...props }) {
  return (
    <div className={`rounded-3xl border-2 border-stage-line bg-stage-900/80 p-6 shadow-xl ${className}`} {...props}>
      {children}
    </div>
  );
}

export function SceneTitle({ kicker, title, subtitle }) {
  return (
    <div className="text-center animate-slide-up">
      {kicker && <div className="text-sm font-bold uppercase tracking-[0.3em] text-accent">{kicker}</div>}
      <h1 className="font-display text-hero text-white drop-shadow-[0_4px_24px_rgba(8,28,40,0.6)]">
        {title}
      </h1>
      {subtitle && <p className="mt-2 text-lg text-white/70">{subtitle}</p>}
    </div>
  );
}

export function Modal({ open, title, children, onClose }) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink/80 p-4 sm:p-6" onClick={onClose}>
      <div
        className="max-h-[90dvh] w-full max-w-md overflow-y-auto rounded-3xl border-4 border-accent bg-stage-900 p-5 text-cream shadow-2xl animate-pop-in sm:p-6"
        onClick={(e) => e.stopPropagation()}
      >
        {title && <h2 className="mb-4 font-display text-xl text-accent">{title}</h2>}
        {children}
      </div>
    </div>
  );
}
