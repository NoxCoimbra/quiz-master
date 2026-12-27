/* eslint-disable react-refresh/only-export-components */
import { Component, Suspense, useCallback } from 'react';
import { Billboard } from '@react-three/drei';
import { serverNow } from '../../state/store';
import { PlayerCharacter } from '../players/PlayerCharacter';
import { fitText, themeColor, useCanvasTexture } from '../useCanvasTexture';

// Peças partilhadas pelos palcos 3D das rondas (display3d/rounds/<ronda>/).

export const teamHex = (team) => themeColor(`--color-team-${Math.abs(team.colorId ?? 0) % 8}`);

// Milissegundos desde que a fase atual começou, pelo relógio do servidor. Com
// prazo usa-se o prazo (sobrevive a pausas e a religações); sem prazo, o
// serverTime da fase. As animações dos palcos são função deste valor — a TV
// nunca decide nada, só desenha.
export function phaseElapsedMs(round) {
  if (!round) return 0;
  if (round.deadline && round.durationMs) return Math.max(0, round.durationMs - (round.deadline - serverNow()));
  return Math.max(0, serverNow() - (round.serverTime || serverNow()));
}

export const clamp01 = (value) => Math.min(1, Math.max(0, value));
export const smooth = (value) => {
  const x = clamp01(value);
  return x * x * (3 - 2 * x);
};

class FigureBoundary extends Component {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch(error) {
    console.error('Personagem indisponível:', error);
  }

  render() {
    return this.state.failed ? this.props.fallback : this.props.children;
  }
}

// Boneco simples na cor da equipa: enquanto o modelo carrega, se falhar, ou
// para equipas sem personagem.
function StandIn({ color, dimmed }) {
  const tint = dimmed ? '#5f7178' : color;
  return (
    <group>
      <mesh position={[0, 0.72, 0]}>
        <capsuleGeometry args={[0.32, 0.72, 6, 16]} />
        <meshStandardMaterial color={tint} roughness={0.6} />
      </mesh>
      <mesh position={[0, 1.66, 0]}>
        <sphereGeometry args={[0.3, 20, 16]} />
        <meshStandardMaterial color={tint} roughness={0.5} />
      </mesh>
    </group>
  );
}

// Etiqueta com o nome da equipa, sempre virada para a câmara.
export function NameTag({ team, y = 2.3, width = 1.2, dimmed = false }) {
  const color = teamHex(team);
  const draw = useCallback(
    (ctx, w, h) => {
      const r = h / 2;
      ctx.fillStyle = dimmed ? '#4a5a60' : color;
      ctx.beginPath();
      ctx.roundRect(4, 4, w - 8, h - 8, r);
      ctx.fill();
      ctx.lineWidth = 6;
      ctx.strokeStyle = 'rgba(255,255,255,0.9)';
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.shadowColor = 'rgba(0,0,0,0.55)';
      ctx.shadowBlur = 6;
      fitText(ctx, team.name || '?', { x: w / 2, y: h * 0.54, maxWidth: w - 44, size: 58, font: '"Nunito"', weight: '900' });
    },
    [team.name, color, dimmed]
  );
  const texture = useCanvasTexture(384, 96, draw);
  return (
    <Billboard position={[0, y, 0]}>
      <mesh>
        <planeGeometry args={[width, width / 4]} />
        <meshBasicMaterial map={texture} transparent toneMapped={false} depthWrite={false} />
      </mesh>
    </Billboard>
  );
}

// Uma equipa em cena: personagem (ou boneco) + etiqueta. Pés em y=0, virada
// para +Z, ~2 unidades de altura. Quem a move é o palco (grupo pai).
//   mood  'idle' | 'answered' | 'buzz' | 'correct' | 'wrong' | 'win' | 'lose'
export function Figure({ team, mood = 'idle', dimmed = false, tag = true, scale = 0.8 }) {
  const standIn = <StandIn color={teamHex(team)} dimmed={dimmed} />;
  return (
    <group>
      <group scale={scale}>
        {team.character ? (
          <FigureBoundary fallback={standIn}>
            <Suspense fallback={standIn}>
              <PlayerCharacter recipe={team.character} mood={mood} dimmed={dimmed} />
            </Suspense>
          </FigureBoundary>
        ) : (
          standIn
        )}
      </group>
      {tag && <NameTag team={team} y={2.75 * scale} dimmed={dimmed} />}
    </group>
  );
}
