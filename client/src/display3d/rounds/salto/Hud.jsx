import { Phase } from '../../../net/protocol';
import { useStore } from '../../../state/store';
import { t } from '../../../i18n';
import { QuestionBar } from '../hud';
import { useReducedMotion } from '../../useReducedMotion';
import { BEAT, useRevealStep } from './model';
import { verdictOf } from './verdict';

const BIG = 'text-[clamp(0.9rem,min(1.6vw+0.4rem,1.95vw),2.6rem)] leading-tight whitespace-nowrap';

// Pergunta em cima; em baixo, a regra enquanto se escolhe e quem ganhou no fim.
// Os números e os pontos estão na própria ponte (Stage), debaixo de cada equipa.
export function SaltoHud({ round }) {
  const teams = useStore((s) => s.teams);
  const answeredTeamIds = useStore((s) => s.answeredTeamIds);
  const lastQuestion = useStore((s) => s.lastQuestion);
  const reducedMotion = useReducedMotion();
  const isReveal = round.phase === Phase.REVEAL;
  const step = useRevealStep(isReveal ? round : null, [BEAT.breakStart - 0.07, BEAT.breakEnd, BEAT.result]);
  const shown = !isReveal ? 0 : reducedMotion ? 3 : step;
  const question = round.phaseData?.question || lastQuestion;
  const waiting = teams.filter((team) => team.connected && !answeredTeamIds.includes(team.teamId)).length;
  const stayed = isReveal ? (round.phaseData.perTeam || []).filter((p) => !p.answered).map((p) => teams.find((team) => team.teamId === p.teamId)?.name).filter(Boolean) : [];
  const verdict = shown >= 3 ? verdictOf(round.phaseData, teams) : null;

  return (
    <div className="flex h-full flex-col px-[3vw] py-[2.5vh]">
      <QuestionBar
        kicker={`${t('O Salto · pergunta', 'The Jump · question')} ${round.questionNumber}/${round.totalQuestions}`}
        text={question?.text}
        round={round}
        showTimer={!isReveal}
      />

      <div className="mt-auto flex flex-col items-center">
        {!isReveal && (
          <div className={`flex items-stretch gap-[1.2vw] font-display text-white ${BIG}`}>
            <div className="flex items-center gap-3 rounded-3xl bg-success px-[1.5vw] py-3 shadow-2xl animate-pop-in">
              <span aria-hidden="true">✓</span>
              {t('Mais perto do número certo ganha', 'Closest to the right number wins')}
            </div>
            <div className="flex items-center gap-3 rounded-3xl bg-danger px-[1.5vw] py-3 shadow-2xl animate-pop-in">
              <span aria-hidden="true">✗</span>
              {t('Se passares, cais!', 'Go over and you fall!')}
            </div>
            <div className="flex items-center rounded-3xl bg-stage-950/92 px-[1.3vw] py-3 text-accent">
              {waiting > 0 ? t(waiting === 1 ? 'falta 1' : `faltam ${waiting}`, `${waiting} to go`) : t('todos prontos', 'all set')}
            </div>
          </div>
        )}
        {shown === 1 && (
          <div className={`rounded-3xl bg-stage-950/92 px-9 py-3 font-display text-white animate-pop-in ${BIG}`}>
            {t('A ponte parte-se no número certo…', 'The bridge breaks at the right number…')}
          </div>
        )}
        {verdict && (
          <div className="flex max-w-full items-stretch gap-[1.2vw] text-white">
            <div className={`flex min-w-0 items-center gap-6 rounded-3xl px-8 py-[1vh] shadow-2xl animate-pop-in ${verdict.tone === 'success' ? 'bg-success' : 'bg-danger'}`}>
              <span className="truncate font-display text-[clamp(1.4rem,2vw+0.4rem,3.2rem)] leading-tight">{verdict.title}</span>
              <span className={`shrink-0 font-bold ${BIG}`}>{verdict.why}</span>
            </div>
            {stayed.length > 0 && stayed.length < teams.length && (
              <div className="flex shrink-0 items-center rounded-3xl bg-stage-950/92 px-5 text-[clamp(0.9rem,0.9vw+0.4rem,1.6rem)] font-bold">
                {stayed.length === 1 ? t(`Não saltou: ${stayed[0]}`, `Didn't jump: ${stayed[0]}`) : t(`${stayed.length} não saltaram`, `${stayed.length} didn't jump`)}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
