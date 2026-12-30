import { Phase } from '../../../net/protocol';
import { useStore } from '../../../state/store';
import { t } from '../../../i18n';
import { useBeats } from '../acting';
import { ChoiceAnswers } from '../choiceHudQuiz';
import { Banner, QuestionBar } from '../hud';
import { ALARM_MS, CLOSE_MS, FLIGHT_MS, SHOW_MS, TOSS_MS, VERDICT_MS, exitMarks } from './layout';

// O Cofre: em cima, em que assalto e pergunta vamos e a pergunta; em baixo as opções.
// Os sacos e a mesa lêem-se no palco. Nas decisões só se diz QUANTAS já entraram:
// quem decidiu vê-se nas marcas do chão, o que decidiu só na revelação.

const list = (names) => names.filter(Boolean).join(', ');

// O que fica na mesa quando o assalto acaba.
function closing(data) {
  const left = data.done ? data.done.tableAfter : data.table;
  if (data.lastHeist) {
    return left > 0
      ? t(`Fim do último assalto · os ${left} da mesa perdem-se`, `Last heist over · the ${left} on the table are lost`)
      : t('Fim do último assalto', 'Last heist over');
  }
  return left > 0
    ? t(`Fim do assalto ${data.heist} · a mesa leva ${left} para o próximo`, `Heist ${data.heist} over · the table carries ${left} into the next one`)
    : t(`Fim do assalto ${data.heist} · mesa vazia`, `Heist ${data.heist} over · table empty`);
}

export function CofreHud({ round }) {
  const teams = useStore((s) => s.teams);
  const decided = useStore((s) => s.answeredTeamIds.length);
  const lastQuestion = useStore((s) => s.lastQuestion);
  const data = round.phaseData || {};
  const isReveal = round.phase === Phase.REVEAL;
  const done = round.phase === Phase.DECISION ? data.done || null : null;
  const marks = exitMarks(isReveal && data.final);
  const beat = useBeats(
    isReveal || done ? round.startedAt : null,
    isReveal ? [VERDICT_MS, ALARM_MS, TOSS_MS + FLIGHT_MS, marks.bank, marks.close] : [SHOW_MS, marks.bank, CLOSE_MS]
  );
  const nameOf = (id) => teams.find((team) => team.teamId === id)?.name;
  const shell = 'flex h-full flex-col gap-[1.5vh] px-[3vw] py-[2.5vh]';
  const where = t(`Assalto ${data.heist}/${data.heists}`, `Heist ${data.heist}/${data.heists}`);
  const count = t(`pergunta ${data.questionInHeist}/${data.maxQuestions}`, `question ${data.questionInHeist}/${data.maxQuestions}`);

  if (round.phase === Phase.DECISION) {
    const waiting = (data.inside || []).length;
    let text = t('Sair com o saco ou ficar?', 'Leave with the bag or stay?');
    let banner = null;
    if (!done) {
      banner = data.nextIsLast ? (
        <Banner tone="danger">{t('A próxima pergunta é a última: tudo ou nada', 'The next question is the last: all or nothing')}</Banner>
      ) : (
        <Banner>{t(`${decided} de ${waiting} já decidiram`, `${decided} of ${waiting} have decided`)}</Banner>
      );
    } else {
      const leavers = done.leavers.map((l) => nameOf(l.teamId));
      const stayers = done.stayers.map(nameOf);
      const share = done.leavers[0]?.share || 0;
      if (beat === 0) text = t('Decisões fechadas', 'Decisions locked');
      else if (!leavers.length) text = t('Ninguém sai', 'Nobody leaves');
      else if (!stayers.length) text = t(`Saem: ${list(leavers)}`, `Leaving: ${list(leavers)}`);
      else text = t(`Saem: ${list(leavers)} · Ficam: ${list(stayers)}`, `Leaving: ${list(leavers)} · Staying: ${list(stayers)}`);
      if (data.heistOver && beat >= 3) banner = <Banner tone={data.lastHeist ? 'danger' : 'accent'}>{closing(data)}</Banner>;
      else if (beat >= 2 && share > 0) {
        banner = (
          <Banner tone="success">
            {done.leavers.length > 1
              ? t(`Mesa repartida: +${share} a cada equipa que saiu`, `Table split: +${share} to each team that left`)
              : t(`${leavers[0]} leva a mesa: +${share}`, `${leavers[0]} takes the table: +${share}`)}
          </Banner>
        );
      } else if (beat >= 1 && data.nextIsLast) {
        banner = <Banner tone="danger">{t('Quem ficou tem uma última pergunta: tudo ou nada', 'Whoever stayed gets one last question: all or nothing')}</Banner>;
      }
    }
    return (
      <div className={shell}>
        <div data-tag-keepout="top">
          <QuestionBar kicker={`${where} · ${t('depois da', 'after')} ${count}`} text={text} round={round} showTimer={!done} />
        </div>
        {banner && <div className="mt-auto flex justify-center pb-[1vh]">{banner}</div>}
      </div>
    );
  }

  const question = data.question || lastQuestion;
  const last = data.last ? ` · ${t('ÚLTIMA: tudo ou nada', 'LAST ONE: all or nothing')}` : '';
  const kicker = `${where} · ${count}${last}${question?.category ? ` · ${question.category}` : ''}`;
  let banner = null;
  if (isReveal) {
    const caught = (data.perTeam || []).filter((p) => p.caught);
    const dropped = caught.reduce((sum, p) => sum + p.dropped, 0);
    const left = data.leavers || [];
    if (data.heistOver && beat >= 5) banner = <Banner tone={data.lastHeist ? 'danger' : 'accent'}>{closing(data)}</Banner>;
    else if (left.length && beat >= 4) {
      banner = <Banner tone="success">{t(`Saem com o saco: ${list(left.map((l) => nameOf(l.teamId)))}`, `Out with the bag: ${list(left.map((l) => nameOf(l.teamId)))}`)}</Banner>;
    } else if (caught.length && beat >= 2) {
      banner = (
        <Banner tone="danger">
          {dropped > 0 && beat >= 3
            ? t(`Apanhadas: ${list(caught.map((p) => nameOf(p.teamId)))} · ${dropped} para a mesa`, `Caught: ${list(caught.map((p) => nameOf(p.teamId)))} · ${dropped} to the table`)
            : t(`Apanhadas: ${list(caught.map((p) => nameOf(p.teamId)))}`, `Caught: ${list(caught.map((p) => nameOf(p.teamId)))}`)}
        </Banner>
      );
    }
  } else if (data.questionInHeist === 1 && data.carried > 0) {
    banner = <Banner>{t(`A mesa já traz ${data.carried} do assalto anterior`, `The table already holds ${data.carried} from the previous heist`)}</Banner>;
  }

  return (
    <div key={round.questionNumber} className={shell}>
      {/* a faixa conta como topo: as etiquetas das equipas arrumam-se por baixo dela */}
      <div data-tag-keepout="top" className="flex flex-col gap-[1.5vh]">
        <QuestionBar kicker={kicker} text={question?.text} round={round} showTimer={!isReveal} />
        {banner && <div className="flex justify-center">{banner}</div>}
      </div>
      <ChoiceAnswers question={question} correct={isReveal && beat >= 1 ? data.correct : null} />
    </div>
  );
}
