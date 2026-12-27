import { useEffect, useState } from 'react';
import { Phase } from '../../net/protocol';
import { stageNow as serverNow } from '../../state/stageClock'; // pára com o jogo em pausa
import { PhoneScreen } from '../screens';
import { t } from '../../i18n';

// ── Contas do recuo, partilhadas por telemóvel, TV clássica e palco 3D ──
// O servidor só manda onde o recuo começou e quanto dura; cada ecrã calcula o
// resto pelo relógio do servidor. progress: 0 = colado ao nariz, 1 = imagem inteira.
const REVEAL_EASE_MS = 900; // no reveal a imagem acaba de abrir, a partir de onde parou

export function zoomProgress(round) {
  const data = round?.phaseData;
  if (round?.phase === Phase.REVEAL && typeof data?.progress === 'number') {
    const x = Math.min(1, Math.max(0, (serverNow() - (round.serverTime || 0)) / REVEAL_EASE_MS));
    return data.progress + (1 - data.progress) * (1 - (1 - x) ** 3);
  }
  const zoom = data?.zoom;
  if (!zoom || round.phase !== Phase.QUESTION) return 1;
  if (!zoom.running) return zoom.progressStart;
  const elapsed = round.deadline && round.durationMs ? Math.max(0, round.durationMs - (round.deadline - serverNow())) : 0;
  return Math.min(1, zoom.progressStart + elapsed / zoom.totalMs);
}

// Ampliação exponencial: parece um recuo a velocidade constante; 1 no fim.
export const zoomScale = (startZoom, progress) => Math.pow(startZoom || 1, 1 - Math.min(1, Math.max(0, progress)));

export const pointsAt = (data, progress) =>
  Math.round(data.maxPoints - (data.maxPoints - data.minPoints) * Math.min(1, Math.max(0, progress)));

// Quanto vale acertar AGORA (desce com o recuo; parado enquanto alguém responde).
export function useLiveValue(round) {
  const data = round?.phaseData;
  const live = round?.phase === Phase.QUESTION && !!data?.zoom?.running;
  const [value, setValue] = useState(() => (data?.zoom ? pointsAt(data, zoomProgress(round)) : null));

  useEffect(() => {
    if (!live) return undefined;
    let raf;
    const tick = () => {
      setValue(pointsAt(round.phaseData, zoomProgress(round)));
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [live, round]);

  return live ? value : (data?.value ?? null);
}

// Ecrã próprio só para quem ficou a ver: quem carregou recebe o "Certa/Errada" normal.
export function oQueEIstoView({ round, identity }) {
  if (round.phase !== Phase.REVEAL) return null;
  const data = round.phaseData || {};
  const mine = data.perTeam?.find((p) => p.teamId === identity?.teamId);
  if (mine?.answered) return null;
  return (
    <PhoneScreen
      title={data.winnerName ? t(`${data.winnerName} acertou`, `${data.winnerName} got it`) : t('Ninguém acertou', 'Nobody got it')}
      subtitle={t('Era:', 'It was:')}
      tone={data.winnerName ? 'accent' : 'muted'}
      animate="animate-pop-in"
    >
      <div className="screen max-w-full break-words rounded-2xl px-5 py-2 font-display text-3xl">{data.correctText}</div>
    </PhoneScreen>
  );
}
