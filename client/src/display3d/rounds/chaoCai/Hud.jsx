import { useEffect, useState } from 'react';
import { Phase } from '../../../net/protocol';
import { useStore } from '../../../state/store';
import { t } from '../../../i18n';
import { Banner, QuestionBar } from '../hud';
import { phaseElapsedMs } from '../shared';
import { TOLD } from './layout';

// Já se pode dizer a resposta? Pelo relógio do palco (pára com o jogo em pausa).
function useTold(round) {
  const [toldFor, setToldFor] = useState(null);
  const phaseId = round?.phaseId ?? null;
  useEffect(() => {
    if (!round) return undefined;
    let raf;
    const tick = () => {
      if (phaseElapsedMs(round) >= TOLD * 1000) setToldFor(phaseId);
      else raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [round, phaseId]);
  return phaseId !== null && toldFor === phaseId;
}

// O Chão Cai: a pergunta em cima; os lados (VERDADEIRO / FALSO) lêem-se no
// próprio cenário. No reveal, o veredicto ocupa o lugar do relógio.
export function ChaoCaiHud({ round }) {
  const teams = useStore((s) => s.teams);
  const lastQuestion = useStore((s) => s.lastQuestion);
  const data = round.phaseData || {};
  const question = data.question || lastQuestion;
  const isReveal = round.phase === Phase.REVEAL;
  // o veredicto espera pelo chão: dizê-lo antes estragava o suspense
  const told = useTold(isReveal ? round : null);
  const nameOf = (id) => teams.find((team) => team.teamId === id)?.name;

  const verdict = told && (
    <div
      className={`shrink-0 rounded-2xl px-6 py-3 font-display text-[clamp(1.3rem,1.5vw+0.6rem,2.4rem)] text-white animate-pop-in ${
        data.correct ? 'bg-success' : 'bg-danger'
      }`}
    >
      {data.correct ? t('✓ VERDADEIRO', '✓ TRUE') : t('✗ FALSO', '✗ FALSE')}
    </div>
  );

  let banner = null;
  if (told && data.waveOver) {
    const names = (data.waveWinnerIds || []).map(nameOf).filter(Boolean);
    banner =
      names.length === 0 ? (
        <Banner tone="danger">{t('Caíram todos — ninguém ganha a onda', 'Everyone fell — nobody wins the wave')}</Banner>
      ) : names.length === 1 ? (
        <Banner tone="success">{t(`Onda para ${names[0]}!`, `${names[0]} takes the wave!`)}</Banner>
      ) : (
        <Banner tone="success">{t(`De pé até ao fim: ${names.join(', ')}`, `Standing to the end: ${names.join(', ')}`)}</Banner>
      );
  }

  return (
    <div className="flex h-full flex-col gap-[1.5vh] px-[3vw] py-[2.5vh]">
      <div data-tag-keepout="top">
        <QuestionBar
          kicker={t(
            `Onda ${data.wave}/${data.waves} · pergunta ${data.questionInWave}`,
            `Wave ${data.wave}/${data.waves} · question ${data.questionInWave}`
          )}
          text={question?.text}
          round={round}
          right={verdict}
          showTimer={!isReveal}
        />
      </div>
      {/* em baixo: em cima estão as placas VERDADEIRO / FALSO */}
      {banner && <div className="mt-auto flex justify-center">{banner}</div>}
    </div>
  );
}
