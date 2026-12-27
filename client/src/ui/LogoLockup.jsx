// Marca tipográfica do jogo (substitui os PNG natalícios antigos).
export function LogoLockup({ size = 'lg' }) {
  const sizes = { lg: 'text-5xl md:text-7xl', md: 'text-4xl', sm: 'text-2xl' };
  return (
    <div className={`font-display leading-none ${sizes[size]}`}>
      <span className="relative z-10 text-white">QUIZ</span>{' '}
      <span className="text-accent drop-shadow-[0_0_24px_rgba(255,122,69,0.55)]">MANIA</span>
    </div>
  );
}
