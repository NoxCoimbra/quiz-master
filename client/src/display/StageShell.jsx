// Esqueleto de cena da TV: cabeçalho fino, corpo flexível e a faixa de equipas
// como rail — em baixo em ecrãs estreitos, à direita em lg+ (liberta altura
// para pergunta + media + respostas). h-dvh (não min-): o palco nunca faz
// scroll, o corpo encolhe em vez de cortar a faixa de equipas.
export function StageShell({ header, rail, children, className = '', bodyClassName = '' }) {
  return (
    <div className={`flex h-dvh flex-col gap-3 p-5 2xl:p-8 ${className}`}>
      {header}
      <div className="flex min-h-0 flex-1 flex-col gap-3 lg:flex-row lg:items-stretch lg:gap-6">
        <main
          className={`flex min-h-0 flex-1 flex-col items-center justify-center gap-6 ${bodyClassName}`}
        >
          {children}
        </main>
        {rail && (
          <aside className="flex shrink-0 items-end justify-center lg:items-center">{rail}</aside>
        )}
      </div>
    </div>
  );
}

// Cabeçalho standard: rótulo à esquerda (kicker) + qualquer coisa à direita
// (quase sempre o TimerRing). Mantém todas as cenas com a mesma primeira linha.
export function SceneHeader({ label, right = null }) {
  return (
    <header className="flex min-h-10 items-center justify-between gap-4">
      <div className="text-sm font-bold uppercase tracking-[0.25em] text-white/40">{label}</div>
      {right}
    </header>
  );
}
