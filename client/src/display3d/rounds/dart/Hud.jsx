import { useState } from 'react';
import { ANSWER_LABELS } from '../../../config';
import { Phase } from '../../../net/protocol';
import { useStore } from '../../../state/store';
import { t } from '../../../i18n';
import { ChoiceHud } from '../choiceHudBar';
import { Banner, QuestionBar } from '../hud';
import { stageElapsedMs } from '../motion';
import { HIT_MS } from './layout';

// O resultado só se lê depois de o dardo cravar.
function AfterHit({ round, children }) {
  const [delay] = useState(() => HIT_MS + 150 - stageElapsedMs(round));
  return (
    <div className="flex justify-center animate-pop-in" style={{ animationDelay: `${delay}ms` }}>
      {children}
    </div>
  );
}

export function DartHud({ round }) {
  const teams = useStore((s) => s.teams);
  const lastQuestion = useStore((s) => s.lastQuestion);
  const data = round.phaseData || {};
  const nameOf = (id) => teams.find((team) => team.teamId === id)?.name || '?';
  const kicker = `${t('Pergunta', 'Question')} ${round.questionNumber}/${round.totalQuestions}`;

  if (round.phase === Phase.QUESTION) {
    return (
      <ChoiceHud
        round={round}
        kicker={kicker}
        note={
          <div className="self-center rounded-full border border-accent/60 bg-stage-950/90 px-7 py-1.5 font-display text-[clamp(1.1rem,1vw+0.5rem,1.7rem)] text-accent">
            {t('O primeiro a acertar lança o dardo', 'First right answer throws the dart')}
          </div>
        }
      />
    );
  }

  const result = data.dartResult;
  const thrower = nameOf(data.throwerTeamId || result?.throwerTeamId || data.winnerTeamId);
  let text = t(`${thrower}: carrega no VERMELHO para lançar!`, `${thrower}: hit RED to throw!`);
  let consequence = null;
  if (round.phase === Phase.REVEAL) {
    if (!result) text = t('Ninguém acertou — ninguém lança o dardo', 'Nobody got it — nobody throws the dart');
    else if (result.wasted) text = t(`${thrower} deixou fugir o dardo`, `${thrower} let the dart slip away`);
    else {
      const target = nameOf(result.targetTeamId);
      text = result.selfHit
        ? t(`Autogolo de ${target}!`, `Own goal by ${target}!`)
        : t(`${thrower} acertou em ${target}`, `${thrower} hit ${target}`);
      consequence = result.eliminated
        ? `${t(`${target} está fora`, `${target} is out`)}${result.penalty > 0 ? ` · −${result.penalty}` : ''}`
        : t(`${target} fica com 1 vida`, `${target} has 1 life left`);
      if (!result.eliminated && result.livesLeft > 1) consequence = t(`${target} fica com ${result.livesLeft} vidas`, `${target} has ${result.livesLeft} lives left`);
    }
  }
  const correctText = lastQuestion?.options?.[data.correct];

  return (
    <div className="flex h-full flex-col gap-[1.5vh] px-[3vw] py-[2.5vh]">
      {result && !result.wasted ? (
        <AfterHit key={round.phaseId} round={round}>
          <div className="w-full"><QuestionBar kicker={kicker} text={text} round={round} showTimer={false} right={consequence && <Banner tone="danger">{consequence}</Banner>} /></div>
        </AfterHit>
      ) : (
        <QuestionBar kicker={kicker} text={text} round={round} showTimer={round.phase === Phase.DART} />
      )}
      {correctText !== undefined && (
        <div className="mt-auto max-w-[45vw] self-start rounded-2xl border border-success/70 bg-stage-950/92 px-5 py-2 text-[clamp(1rem,0.8vw+0.5rem,1.6rem)] font-bold leading-tight text-white">
          <span className="mr-3 text-success">✓ {ANSWER_LABELS[data.correct]}</span>
          {correctText}
        </div>
      )}
    </div>
  );
}
