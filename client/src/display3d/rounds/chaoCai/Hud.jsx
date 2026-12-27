import { Phase } from '../../../net/protocol';
import { useStore } from '../../../state/store';
import { t } from '../../../i18n';
import { Banner, QuestionBar } from '../hud';

// O Chão Cai: a pergunta em cima; os lados (VERDADEIRO / FALSO) lêem-se no
// próprio cenário. No reveal, o veredicto ocupa o lugar do relógio.
export function ChaoCaiHud({ round }) {
  const teams = useStore((s) => s.teams);
  const lastQuestion = useStore((s) => s.lastQuestion);
  const data = round.phaseData || {};
  const question = data.question || lastQuestion;
  const isReveal = round.phase === Phase.REVEAL;
  const nameOf = (id) => teams.find((team) => team.teamId === id)?.name;

  const verdict = isReveal && (
    <div
      className={`shrink-0 rounded-2xl px-6 py-3 font-display text-[clamp(1.3rem,1.5vw+0.6rem,2.4rem)] text-white animate-pop-in ${
        data.correct ? 'bg-success' : 'bg-danger'
      }`}
    >
      {data.correct ? t('✓ VERDADEIRO', '✓ TRUE') : t('✗ FALSO', '✗ FALSE')}
    </div>
  );

  let banner = null;
  if (isReveal && data.waveOver) {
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

  const standing = new Set(isReveal ? (data.perTeam || []).filter((p) => p.inWave).map((p) => p.teamId) : data.alive || []);
  const down = teams.filter((team) => !standing.has(team.teamId));

  return (
    <div className="flex h-full flex-col gap-[1.5vh] px-[3vw] py-[2.5vh]">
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
      {banner}
      {down.length > 0 && (
        <div className="mt-auto self-start rounded-full border border-stage-line bg-stage-950/90 px-5 py-1.5 text-[clamp(0.9rem,0.6vw+0.5rem,1.3rem)] text-white/70">
          <span className="font-bold uppercase tracking-widest text-white/45">{t('No fundo', 'Down below')}</span>{' '}
          {down.map((team) => team.name).join(' · ')}
        </div>
      )}
    </div>
  );
}
