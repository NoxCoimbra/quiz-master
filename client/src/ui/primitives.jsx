// Primitivas partilhadas: Button, Card, SceneTitle, Modal.

export function Button({ variant = 'primary', className = '', disabled, children, ...props }) {
  const variants = {
    primary: 'bg-accent text-stage-950 hover:bg-accent-deep',
    ghost: 'bg-white/10 text-white hover:bg-white/20',
    danger: 'bg-danger text-white hover:bg-red-600',
    success: 'bg-success text-white hover:bg-green-600',
  };
  return (
    <button
      disabled={disabled}
      className={`rounded-2xl px-5 py-3 font-bold transition-all active:scale-95 disabled:opacity-40 disabled:pointer-events-none ${variants[variant]} ${className}`}
      {...props}
    >
      {children}
    </button>
  );
}

export function Card({ className = '', children, ...props }) {
  return (
    <div className={`rounded-3xl border border-stage-line bg-stage-900/80 p-6 shadow-xl ${className}`} {...props}>
      {children}
    </div>
  );
}

export function SceneTitle({ kicker, title, subtitle }) {
  return (
    <div className="text-center animate-slide-up">
      {kicker && <div className="text-sm font-bold uppercase tracking-[0.3em] text-accent">{kicker}</div>}
      <h1 className="font-display text-4xl md:text-6xl text-white drop-shadow-[0_4px_24px_rgba(255,122,69,0.28)]">
        {title}
      </h1>
      {subtitle && <p className="mt-2 text-lg text-white/70">{subtitle}</p>}
    </div>
  );
}

export function Modal({ open, title, children, onClose }) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-6" onClick={onClose}>
      <div
        className="w-full max-w-md rounded-3xl border border-stage-line bg-stage-800 p-6 animate-pop-in"
        onClick={(e) => e.stopPropagation()}
      >
        {title && <h2 className="mb-4 font-display text-xl text-accent">{title}</h2>}
        {children}
      </div>
    </div>
  );
}
