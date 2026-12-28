import { Phase } from '../../../net/protocol';
import { useStore } from '../../../state/store';
import { t } from '../../../i18n';
import { Banner, PANEL, QuestionBar } from '../hud';
import { ChoiceAnswers } from '../choiceHudQuiz';

// A Bomba: pergunta do portador em cima, opções em baixo. No passe e na
// explosão a barra diz só o essencial — o resto vê-se na sala.
export function BombHud({ round }) {
  const teams = useStore((s) => s.teams);
  const data = round.phaseData || {};
  const nameOf = (id) => teams.find((team) => team.teamId === id)?.name;
  const kicker = t(`Bomba ${data.bombNumber}/${data.bombs}`, `Bomb ${data.bombNumber}/${data.bombs}`);
  const shell = 'flex h-full flex-col gap-[1.5vh] px-[3vw] py-[2.5vh]';

  if (round.phase === Phase.REVEAL && data.explosion) {
    const { holderId, holderName, penalty } = data.explosion;
    return (
      <div className={shell}>
        <QuestionBar
          kicker={data.isLastBomb ? t(`${kicker} · era a última`, `${kicker} · that was the last one`) : kicker}
          text={t(`BUM! Rebentou nas mãos de ${nameOf(holderId) || holderName}`, `BOOM! It blew up in the hands of ${nameOf(holderId) || holderName}`)}
          round={round}
          showTimer={false}
          right={<div className="shrink-0 rounded-2xl bg-danger px-6 py-3 font-display text-[clamp(1.6rem,2vw+0.6rem,3rem)] text-white animate-pop-in">−{penalty}</div>}
        />
      </div>
    );
  }

  if (round.phase === Phase.PASS_PICK) {
    return (
      <div className={shell}>
        <div className={`${PANEL} self-center px-10 py-[1.4vh] text-center animate-pop-in`}>
          <div className="text-[clamp(0.8rem,0.5vw+0.5rem,1.15rem)] font-bold uppercase tracking-[0.2em] text-success">
            {t(`Resposta certa · ${data.fromName}`, `Correct answer · ${data.fromName}`)}
          </div>
          <h1 className="font-display text-[clamp(1.5rem,1.9vw+0.7rem,3.1rem)] leading-[1.12] text-white">
            {t('A bomba voa para ', 'The bomb flies to ')}
            <span className="text-accent">{nameOf(data.toId) || data.toName}</span>!
          </h1>
        </div>
      </div>
    );
  }

  const holder = nameOf(data.holderTeamId);
  if (!data.question) {
    return (
      <div className={shell}>
        <Banner tone="danger">{t(`Com a bomba: ${holder || '?'}`, `Holding the bomb: ${holder || '?'}`)}</Banner>
      </div>
    );
  }
  return (
    <div className={shell}>
      <QuestionBar
        kicker={t(`${kicker} · responde ${holder || '?'}`, `${kicker} · ${holder || '?'} to answer`)}
        text={data.question.text}
        round={round}
      />
      <ChoiceAnswers question={data.question} />
    </div>
  );
}
