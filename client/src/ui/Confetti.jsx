const COLORS = ['#e4572e', '#f2b134', '#f6ecd4', '#2a9d8f', '#6fc6dc'];

// Papelinhos em CSS puro (só transform). Posições fixas por índice: nada de
// acaso no render. Desaparece com prefers-reduced-motion (index.css).
export function Confetti({ pieces = 16 }) {
  return (
    <div className="confetti" aria-hidden="true">
      {Array.from({ length: pieces }, (_, i) => (
        <i
          key={i}
          style={{
            left: `${(i * 37 + 5) % 100}%`,
            backgroundColor: COLORS[i % COLORS.length],
            animationDelay: `${-((i * 0.53) % 2.4)}s`,
            animationDuration: `${2 + ((i * 7) % 10) / 6}s`,
          }}
        />
      ))}
    </div>
  );
}
