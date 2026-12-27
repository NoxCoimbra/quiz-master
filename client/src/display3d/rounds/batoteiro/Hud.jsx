import { Phase } from '../../../net/protocol';
import { useStore } from '../../../state/store';
import { t } from '../../../i18n';
import { MediaFrame } from '../../../ui/MediaFrame';
import { useBeats } from '../acting';
import { ChoiceAnswers, MediaAnswers } from '../choiceHud';
import { Banner, QuestionBar } from '../hud';
import { timeline } from './layout';

// O Batoteiro. Regra de ouro: até ao desmascaramento, nada aqui distingue o
// batoteiro — nem os pontos do reveal (ele ganha menos) nem QUEM já votou (ele
// não vota): só se mostra quantos votos já entraram.
export function BatoteiroHud({ round }) {
  const lastQuestion = useStore((s) => s.lastQuestion);
  if (round.phase === Phase.VOTE) return <VoteHud round={round} />;

  const data = round.phaseData || {};
  const question = data.question || lastQuestion;
  const isReveal = round.phase === Phase.REVEAL;
  const media = question?.media;
  const visual = media && media.type !== 'audio';
  const correct = isReveal ? data.correct : null;
  return (
    <div key={round.questionNumber} className="flex h-full flex-col gap-[1.5vh] px-[3vw] py-[2.5vh]">
      <QuestionBar
        kicker={`${t('O Batoteiro · pergunta', 'The Cheater · question')} ${round.questionNumber}/${round.totalQuestions}${question?.category ? ` · ${question.category}` : ''}`}
        text={question?.text}
        round={round}
        right={media && !visual ? <MediaFrame media={media} /> : null}
        showTimer={!isReveal}
      />
      {visual ? (
        <MediaAnswers media={media} options={question?.options} correct={correct} />
      ) : (
        <div className="mt-auto animate-slide-up">
          <ChoiceAnswers options={question?.options} correct={correct} />
        </div>
      )}
    </div>
  );
}

function VoteHud({ round }) {
  const teams = useStore((s) => s.teams);
  const votes = useStore((s) => s.answeredTeamIds.length);
  const done = round.phaseData?.done;
  const { dark, unmask } = timeline(done);
  const beat = useBeats(done?.resolvedAt, [dark, unmask]);
  const nameOf = (id) => teams.find((team) => team.teamId === id)?.name;

  let kicker = t('Votação nos telemóveis', 'Vote on your phones');
  let text = t('Quem é o batoteiro?', "Who's the cheater?");
  let banner = null;
  if (!done) {
    banner = (
      <Banner>
        {votes === 0
          ? t('Urna vazia — votem!', 'Ballot box empty — vote!')
          : t(`${votes} ${votes === 1 ? 'voto' : 'votos'} na urna`, `${votes} ${votes === 1 ? 'vote' : 'votes'} in the box`)}
      </Banner>
    );
  } else if (done.aborted) {
    kicker = t('Caso arquivado', 'Case closed');
    text = t('O batoteiro saiu do jogo', 'The cheater left the game');
  } else if (beat === 0) {
    kicker = t('As acusações', 'The accusations');
    text = done.votes?.length ? t('Quem acusou quem?', 'Who accused whom?') : t('Ninguém votou…', 'Nobody voted…');
  } else if (beat === 1) {
    kicker = t('Apagam-se as luzes', 'Lights out');
    text = t('E o batoteiro é…', 'And the cheater is…');
  } else {
    const caught = done.caughtBy?.length > 0;
    const name = nameOf(done.batoteiroId) || done.batoteiroName;
    kicker = done.batoteiroCorrect ? t('Usou a batota e acertou', 'Used the cheat and got it right') : t('Errou a pergunta — de propósito?', 'Got it wrong — on purpose?');
    text = t(`O batoteiro era ${name}!`, `The cheater was ${name}!`);
    banner = caught ? (
      <Banner tone="success">
        {t(
          `Apanhado por ${done.caughtBy.map(nameOf).filter(Boolean).join(', ')} · +${done.catchPoints}${done.caughtBy.length > 1 ? ' cada' : ''}`,
          `Caught by ${done.caughtBy.map(nameOf).filter(Boolean).join(', ')} · +${done.catchPoints}${done.caughtBy.length > 1 ? ' each' : ''}`
        )}
      </Banner>
    ) : (
      <Banner tone="danger">
        {done.bonus > 0
          ? t(`Escapou! Enganou ${done.fooled} · +${done.bonus}`, `Got away! Fooled ${done.fooled} · +${done.bonus}`)
          : t('Escapou, mas ninguém votou: sem prémio', 'Got away, but nobody voted: no prize')}
      </Banner>
    );
  }

  return (
    <div className="flex h-full flex-col gap-[1.2vh] px-[3vw] py-[2.5vh]">
      <QuestionBar kicker={kicker} text={text} round={round} showTimer={!done} />
      {banner}
    </div>
  );
}
