// Marca tipográfica do jogo (substitui os PNG natalícios antigos).
export function LogoLockup({ size = 'lg' }) {
  const sizes = { lg: 'text-6xl md:text-7xl', md: 'text-4xl', sm: 'text-2xl' };
  return (
    <div className={`font-display leading-none ${sizes[size]}`}>
      <span className="text-cream [text-shadow:0_0.06em_0_var(--color-ink)]">QUIZ</span>{' '}
      <span className="text-accent [text-shadow:0_0.06em_0_var(--color-accent-deep)]">MASTER</span>
    </div>
  );
}
