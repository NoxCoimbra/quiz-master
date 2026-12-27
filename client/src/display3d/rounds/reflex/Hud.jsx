import { useEffect, useRef, useState } from 'react';
import { useStore } from '../../../state/store';
import { t } from '../../../i18n';
import { THEME } from '../../theme';
import { useReducedMotion } from '../../useReducedMotion';
import { Banner } from '../hud';
import { panelRect } from './layout';
import { useReflexResult } from './useReflex';

const C = THEME.rounds.reflex;
const screenSize = () => ({ width: window.innerWidth, height: window.innerHeight });

function useScreen() {
  const [size, setSize] = useState(screenSize);
  useEffect(() => {
    const update = () => setSize(screenSize());
    window.addEventListener('resize', update);
    return () => window.removeEventListener('resize', update);
  }, []);
  return size;
}

// Maior letra que cabe na folha, medida com a fonte verdadeira (parte só nos espaços).
let pen = null;
function fontFor(text, rect) {
  pen ??= document.createElement('canvas').getContext('2d');
  pen.font = '100px "Titan One", system-ui, sans-serif';
  const widths = String(text).split(/\s+/).map((word) => pen.measureText(word).width / 100);
  const space = pen.measureText(' ').width / 100;
  for (let size = rect.height * 0.42; size > 14; size *= 0.94) {
    const room = (rect.width * 0.84) / size;
    let lines = 1;
    let line = 0;
    for (const width of widths) {
      if (line > 0 && line + space + width > room) {
        lines += 1;
        line = width;
      } else line += (line > 0 ? space : 0) + width;
    }
    if (Math.max(...widths) <= room && lines * size * 1.05 <= rect.height * 0.82) return size;
  }
  return 14;
}

// Uma palavra do par, na folha do painel: a cada par novo a folha cai de cima.
function Leaf({ text, side, screen, result, delay }) {
  const sheet = useRef(null);
  const reducedMotion = useReducedMotion();
  useEffect(() => {
    if (reducedMotion) return undefined;
    const turn = sheet.current.animate(
      [{ transform: 'rotateX(86deg)' }, { transform: 'rotateX(-14deg)', offset: 0.7 }, { transform: 'rotateX(0deg)' }],
      { duration: 420, delay, easing: 'ease-out', fill: 'backwards' }
    );
    return () => turn.cancel();
  }, [reducedMotion, delay]);

  const rect = panelRect(side, screen.width, screen.height);
  const tone = result ? (result.isMatch ? C.match : C.miss) : C.trim;
  return (
    <div className="absolute" style={{ ...rect, perspective: '1200px' }}>
      <div
        ref={sheet}
        className="relative flex size-full origin-top items-center justify-center overflow-hidden rounded-[1.6rem] text-center font-display leading-[1.02] shadow-xl transition-[border-color] duration-150"
        style={{ backgroundColor: C.face, color: C.faceText, fontSize: fontFor(text, rect), border: `${rect.height * 0.045}px solid ${tone}` }}
      >
        {/* vinco a meio, como num painel de folhas */}
        <span className="absolute inset-x-0 top-1/2 h-[3px] bg-black/10" />
        <span className="relative px-[4%]">{text}</span>
      </div>
    </div>
  );
}

export function ReflexHud({ round }) {
  const teams = useStore((s) => s.teams);
  const result = useReflexResult(round);
  const screen = useScreen();
  const { left, right, flashNo, of } = round.phaseData || {};
  const nameOf = (id) => teams.find((team) => team.teamId === id)?.name;

  let banner = <Banner key="ask">{t('Combinam? Carrega no VERMELHO!', 'Do they match? Hit the RED button!')}</Banner>;
  if (result?.isMatch) {
    const winner = nameOf(result.winnerId);
    banner = (
      <Banner key="match" tone="success">
        {winner ? t(`COMBINAVA! O dedo mais rápido: ${winner}`, `MATCH! Fastest finger: ${winner}`) : t('COMBINAVA! E ninguém carregou…', 'MATCH! And nobody pressed…')}
      </Banner>
    );
  } else if (result) {
    const fooled = (result.penalizedIds || []).map(nameOf).filter(Boolean);
    banner = (
      <Banner key="miss" tone="danger">
        {fooled.length ? t(`NÃO COMBINAVA! Caíram: ${fooled.join(', ')}`, `NO MATCH! Fooled: ${fooled.join(', ')}`) : t('NÃO COMBINAVA!', 'NO MATCH!')}
      </Banner>
    );
  }

  return (
    <div className="h-full">
      <div className="absolute inset-x-[3vw] top-[1.6vh] flex items-center justify-center">
        <div className="absolute left-0 rounded-full border-2 border-accent/60 bg-stage-950/92 px-5 py-1.5 font-display text-[clamp(1rem,0.9vw+0.5rem,1.6rem)] text-accent">
          {t(`Par ${flashNo}/${of}`, `Pair ${flashNo}/${of}`)}
        </div>
        <div className="max-w-[74vw] truncate">{banner}</div>
      </div>
      <Leaf key={`l${flashNo}`} text={left} side={-1} screen={screen} result={result} delay={0} />
      <Leaf key={`r${flashNo}`} text={right} side={1} screen={screen} result={result} delay={130} />
    </div>
  );
}
