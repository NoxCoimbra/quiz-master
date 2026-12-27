import { Phase } from '../../../net/protocol';
import { useStore } from '../../../state/store';
import { t } from '../../../i18n';
import { useLiveValue } from '../../../play/views/oQueEIsto';
import { Banner, PANEL, QuestionBar } from '../hud';

const SIDE = 'absolute top-[30vh] w-[12.5vw] p-[1.2vw] text-center';
const LABEL = 'text-[clamp(0.7rem,0.45vw+0.4rem,1.05rem)] font-bold uppercase tracking-[0.2em] text-white/50';

// O Que É Isto?: pergunta em cima, faixa de estado por baixo, e duas colunas
// estreitas ao lado do ecrã gigante — quanto vale (esquerda) e quem já errou (direita).
export function OQueEIstoHud({ round }) {
  const teams = useStore((s) => s.teams);
  const lastQuestion = useStore((s) => s.lastQuestion);
  const data = round.phaseData || {};
  const question = data.question || lastQuestion;
  const isReveal = round.phase === Phase.REVEAL;
  const value = useLiveValue(round);
  const nameOf = (id) => teams.find((team) => team.teamId === id)?.name;
  const activeName = data.activeTeamId ? nameOf(data.activeTeamId) || data.activeTeamName : null;

  let banner;
  if (isReveal) {
    const winnerName = data.winnerTeamId ? nameOf(data.winnerTeamId) || data.winnerName : null;
    banner = winnerName ? (
      <Banner tone="success">{t(`${data.correctText} — ${winnerName} +${data.value}`, `${data.correctText} — ${winnerName} +${data.value}`)}</Banner>
    ) : (
      <Banner tone="danger">{t(`Era: ${data.correctText} — ninguém acertou`, `It was: ${data.correctText} — nobody got it`)}</Banner>
    );
  } else if (activeName) {
    banner = <Banner key={data.activeTeamId}>{t(`A responder: ${activeName}`, `Answering: ${activeName}`)}</Banner>;
  } else {
    banner = <Banner tone="danger">{t('Carrega no VERMELHO quando souberes!', 'Hit the RED button when you know it!')}</Banner>;
  }

  // direita: quem errou nesta imagem (com o que perdeu, no reveal)
  const missed = isReveal
    ? (data.perTeam || []).filter((p) => p.answered && !p.correct).map((p) => ({ id: p.teamId, delta: p.delta }))
    : (data.lockedOut || []).map((id) => ({ id, delta: null }));

  return (
    <div className="relative flex h-full flex-col gap-[1.5vh] px-[3vw] py-[2.5vh]">
      <QuestionBar
        kicker={`${t('Imagem', 'Picture')} ${round.questionNumber}/${round.totalQuestions}${question?.category ? ` · ${question.category}` : ''}`}
        text={question?.text}
        round={round}
        showTimer={!isReveal}
      />
      {banner}

      {!isReveal && (
        <div className={`${PANEL} ${SIDE} left-[1.5vw]`}>
          <div className={LABEL}>{t('Vale', 'Worth')}</div>
          <div className={`font-display text-[clamp(3rem,5vw,7rem)] leading-none tabular-nums ${data.activeTeamId ? 'text-white' : 'text-accent'}`}>{value}</div>
          <div className={LABEL}>{t('pontos', 'points')}</div>
          <div className="mt-[1vh] text-[clamp(0.75rem,0.5vw+0.4rem,1.1rem)] font-bold text-danger">{t(`Errar: −${data.wrongPenalty}`, `Wrong: −${data.wrongPenalty}`)}</div>
        </div>
      )}

      {missed.length > 0 && (
        <div className={`${PANEL} ${SIDE} right-[1.5vw]`}>
          <div className={LABEL}>{isReveal ? t('Erraram', 'Missed') : t('Bloqueados', 'Locked out')}</div>
          <div className="mt-[0.8vh] flex flex-col gap-[0.5vh] text-[clamp(0.85rem,0.6vw+0.45rem,1.3rem)] font-bold text-white/75">
            {missed.map(({ id, delta }) => (
              <div key={id} className="flex items-center justify-between gap-2">
                <span className="min-w-0 truncate">{nameOf(id)}</span>
                {delta ? <span className="shrink-0 font-display text-danger">{delta}</span> : null}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
