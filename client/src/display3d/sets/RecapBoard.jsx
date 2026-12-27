import { useCallback, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { t } from '../../i18n';
import { RECAP } from '../formation';
import { clamp01, phaseElapsedMs, teamHex } from '../rounds/shared';
import { THEME } from '../theme';
import { fitText, useCanvasTexture } from '../useCanvasTexture';
import { Marquee } from './CategoryBoard';

// Fim do Reflexo: um quadro de partidas com todos os pares da ronda. As folhas
// viram uma a uma; verde combinava, vermelho não, e à direita quem ganhou ou caiu.

const C = THEME.board;
const PX = 1200;

function Row({ entry, index, x, y, width, height, teams, round, reducedMotion }) {
  const group = useRef(null);
  const h = Math.round((PX * height) / width);
  const draw = useCallback(
    (ctx, w, high) => {
      const mark = high * 0.95;
      ctx.fillStyle = C.ink;
      ctx.fillRect(0, 0, w, high);
      ctx.fillStyle = entry.isMatch ? C.good : C.bad;
      ctx.fillRect(0, 0, mark, high);
      ctx.fillStyle = '#ffffff';
      fitText(ctx, entry.isMatch ? '=' : '≠', { x: mark / 2, y: high * 0.5, maxWidth: mark, size: high * 0.8, font: '"Nunito"', weight: '900' });
      const outcome = w * 0.31;
      ctx.fillStyle = C.paper;
      fitText(ctx, `${entry.left}  ·  ${entry.right}`, { x: mark + (w - mark - outcome) / 2, y: high * 0.53, maxWidth: w - mark - outcome - 30, size: high * 0.62, font: '"Nunito"', weight: '900' });
      const ids = entry.winnerId ? [entry.winnerId] : entry.penalizedIds || [];
      const hit = ids.map((id) => teams.find((team) => team.teamId === id)).filter(Boolean);
      const left = w - outcome;
      if (hit.length === 1) {
        ctx.fillStyle = teamHex(hit[0]);
        ctx.beginPath();
        ctx.roundRect(left, high * 0.1, outcome - 10, high * 0.8, high * 0.4);
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.shadowColor = 'rgba(0,0,0,0.6)';
        ctx.shadowBlur = 6;
        fitText(ctx, `${entry.winnerId ? '★ ' : '✕ '}${hit[0].name}`, { x: left + (outcome - 10) / 2, y: high * 0.53, maxWidth: outcome - 50, size: high * 0.55, font: '"Nunito"', weight: '900' });
      } else if (hit.length) {
        // várias caíram: uma pastilha com a cor de cada uma
        const step = Math.min(high * 0.95, (outcome - 20) / hit.length);
        hit.forEach((team, i) => {
          const cx = left + step * (i + 0.5);
          ctx.fillStyle = teamHex(team);
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = 4;
          ctx.beginPath();
          ctx.arc(cx, high / 2, Math.min(step, high) * 0.4, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = '#ffffff';
          fitText(ctx, '✕', { x: cx, y: high * 0.53, maxWidth: step, size: high * 0.45, font: '"Nunito"', weight: '900' });
        });
      } else {
        ctx.fillStyle = 'rgba(246,236,212,0.6)';
        fitText(ctx, entry.isMatch ? t('ninguém viu', 'nobody saw it') : '—', { x: left + outcome / 2, y: high * 0.53, maxWidth: outcome - 30, size: high * 0.5, font: '"Nunito"', weight: '900' });
      }
    },
    [entry, teams]
  );
  const texture = useCanvasTexture(PX, h, draw);
  useFrame(() => {
    if (!group.current) return;
    const u = reducedMotion ? 1 : clamp01((phaseElapsedMs(round) / 1000 - 0.7 - index * 0.12) / 0.32);
    group.current.rotation.x = (1 - u) * -Math.PI * 0.5;
    group.current.visible = u > 0;
  });
  return (
    <group ref={group} position={[x, y, 0]}>
      <mesh>
        <planeGeometry args={[width, height]} />
        <meshBasicMaterial map={texture} toneMapped={false} fog={false} />
      </mesh>
    </group>
  );
}

export function RecapBoard({ round, teams, reducedMotion }) {
  const recap = round.phaseData?.recap || [];
  const rows = Math.ceil(recap.length / 2);
  const width = RECAP.width / 2 - 0.36;
  const pitch = (RECAP.height - 0.35) / Math.max(8, rows);
  return (
    <group position={[0, RECAP.y, RECAP.z]}>
      <Marquee width={RECAP.width} height={RECAP.height + 0.25} reducedMotion={reducedMotion}>
        {recap.map((entry, i) => (
          <Row
            key={i}
            index={i}
            entry={entry}
            teams={teams}
            round={round}
            width={width}
            height={pitch * 0.88}
            x={(i < rows ? -1 : 1) * (width / 2 + 0.06)}
            y={((rows - 1) / 2 - (i % rows)) * pitch}
            reducedMotion={reducedMotion}
          />
        ))}
      </Marquee>
    </group>
  );
}
