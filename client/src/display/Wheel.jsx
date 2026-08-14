import { useEffect, useState } from 'react';

const SEGMENT_COLORS = [
  '#FF4757', '#1E90FF', '#2ED573', '#FFA502', '#A55EEA', '#FF6B9D', '#00D2D3', '#F9CA24',
];

// roxo = efeito só para quem girou · amarelo = vale para todas as equipas
const COLOR_FILLS = { roxo: '#8E44AD', amarelo: '#F9CA24' };
const COLOR_TEXT = { roxo: '#ffffff', amarelo: '#0b0e2a' };

// Roleta SVG que desacelera até parar no índice do efeito escolhido pelo servidor.
// Só arranca quando `spinning` fica true (a equipa sorteada carregou para girar).
export function Wheel({ effects, resultEffectId, onDone, spinning = true }) {
  const [rotation, setRotation] = useState(0);
  const n = effects.length;
  const seg = 360 / n;
  const resultIndex = Math.max(0, effects.findIndex((e) => e.id === resultEffectId));

  useEffect(() => {
    if (!spinning) return undefined; // parada, à espera do toque de quem gira
    // alvo: 5 voltas + parar com o segmento do resultado no topo (ponteiro a 0°)
    const target = 360 * 5 + (360 - (resultIndex * seg + seg / 2));
    const raf = requestAnimationFrame(() => setRotation(target));
    const timer = setTimeout(() => onDone?.(), 4700);
    return () => {
      cancelAnimationFrame(raf);
      clearTimeout(timer);
    };
  }, [spinning, resultIndex, seg, onDone]);

  return (
    <div className="relative" style={{ width: 420, height: 420 }}>
      {/* ponteiro */}
      <div className="absolute left-1/2 top-0 z-10 -translate-x-1/2 text-4xl">🔻</div>
      <svg
        viewBox="0 0 100 100"
        className="size-full drop-shadow-2xl"
        style={{ transform: `rotate(${rotation}deg)`, transition: 'transform 4.5s cubic-bezier(0.15, 0.85, 0.2, 1)' }}
      >
        {effects.map((effect, i) => {
          const start = (i * seg - 90) * (Math.PI / 180);
          const end = ((i + 1) * seg - 90) * (Math.PI / 180);
          const x1 = 50 + 50 * Math.cos(start);
          const y1 = 50 + 50 * Math.sin(start);
          const x2 = 50 + 50 * Math.cos(end);
          const y2 = 50 + 50 * Math.sin(end);
          const mid = (i * seg + seg / 2 - 90) * (Math.PI / 180);
          const tx = 50 + 32 * Math.cos(mid);
          const ty = 50 + 32 * Math.sin(mid);
          return (
            <g key={effect.id}>
              <path
                d={`M50,50 L${x1},${y1} A50,50 0 0,1 ${x2},${y2} Z`}
                fill={COLOR_FILLS[effect.color] || SEGMENT_COLORS[i % SEGMENT_COLORS.length]}
                stroke="#0b0e2a"
                strokeWidth="0.5"
              />
              <text
                x={tx}
                y={ty}
                fontSize="2.7"
                fill={COLOR_TEXT[effect.color] || 'white'}
                fontWeight="bold"
                textAnchor="middle"
                dominantBaseline="middle"
                transform={`rotate(${i * seg + seg / 2}, ${tx}, ${ty})`}
              >
                {effect.label}
              </text>
            </g>
          );
        })}
        <circle cx="50" cy="50" r="6" fill="#1a0f3d" stroke="#FF7A45" strokeWidth="1" />
      </svg>
    </div>
  );
}
