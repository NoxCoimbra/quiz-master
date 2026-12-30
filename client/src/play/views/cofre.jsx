import { Phase } from '../../net/protocol';
import { CofreChip as Chip, CofreDecision, CofreWatching as Watching } from '../controls/CofreControls';
import { Points } from '../parts';
import { LockedInScreen, PhoneScreen } from '../screens';
import { t } from '../../i18n';

const bankedNote = (bag, share) => (share > 0 ? t(`Saco ${bag} + ${share} da mesa`, `Bag ${bag} + ${share} from the table`) : t('O saco passou para os teus pontos', 'The bag is now in your score'));

// Ecrãs próprios d'O Cofre: quem está fora do assalto assiste; o reveal fala de sacos
// e de ser apanhado; e há a fase de sair ou ficar.
export function cofreView({ round, you, identity }) {
  const myId = identity?.teamId;
  const data = round.phaseData || {};
  const inside = (data.inside || []).includes(myId);
  const was = data.out?.[myId];

  if (round.phase === Phase.QUESTION) {
    if (!inside) return <Watching was={was} data={data} />;
    if (!you?.answered) return null; // os botões (CofreControls)
    const outside = Object.keys(data.out || {});
    return <LockedInScreen deadline={round.deadline} totalMs={round.durationMs} exclude={outside} />;
  }

  if (round.phase === Phase.REVEAL) {
    const mine = data.perTeam?.find((p) => p.teamId === myId);
    if (!mine?.inHeist) return <Watching was={was} data={data} />;
    if (mine.caught) {
      return (
        <PhoneScreen
          title={t('Apanhados', 'Caught')}
          subtitle={
            mine.dropped > 0
              ? t(`${mine.answered ? 'Resposta errada' : 'Sem resposta'} · o saco (${mine.dropped}) fica na mesa`, `${mine.answered ? 'Wrong answer' : 'No answer'} · your bag (${mine.dropped}) stays on the table`)
              : mine.answered ? t('Resposta errada · o saco estava vazio', 'Wrong answer · the bag was empty') : t('Sem resposta · o saco estava vazio', 'No answer · the bag was empty')
          }
          tone="danger"
          animate="animate-shake"
          haptic="wrong"
        />
      );
    }
    if (mine.left) {
      return (
        <PhoneScreen title={t('Certo: saíste com o saco', 'Correct: you got out with the bag')} subtitle={bankedNote(mine.bag, mine.share)} tone="success" confetti haptic="correct" animate="animate-pop-in">
          <Points value={mine.banked} />
        </PhoneScreen>
      );
    }
    return (
      <PhoneScreen title={t('Certo', 'Correct')} subtitle={t(`+${mine.gained} no saco`, `+${mine.gained} in the bag`)} tone="success" haptic="correct" animate="animate-pop-in">
        <Chip>{t(`Saco: ${mine.bag}`, `Bag: ${mine.bag}`)}</Chip>
      </PhoneScreen>
    );
  }

  if (round.phase === Phase.DECISION) {
    const { done } = data;
    if (!done) {
      if (!inside) return <Watching was={was} data={data} />;
      return <CofreDecision key={round.phaseId} round={round} myTeamId={myId} decision={you?.answered ? you.decision || null : null} />;
    }
    const left = done.leavers.find((l) => l.teamId === myId);
    if (left) {
      const late = done.defaulted.includes(myId);
      return (
        <PhoneScreen
          title={late ? t('Sem decisão a tempo: saíste com o saco', 'No decision in time: you left with the bag') : t('Saíste com o saco', 'You left with the bag')}
          subtitle={bankedNote(left.bag, left.share)}
          tone="success"
          confetti={left.total > 0}
          haptic="correct"
          animate="animate-pop-in"
        >
          <Points value={left.total} />
        </PhoneScreen>
      );
    }
    if (done.stayers.includes(myId)) {
      return (
        <PhoneScreen
          title={t('Ficaste no cofre', 'You stayed in the vault')}
          subtitle={data.nextIsLast ? t('Vem aí a última pergunta: tudo ou nada', 'The last question is next: all or nothing') : t('Vem aí outra pergunta', 'Another question is coming')}
          tone="accent"
          animate="animate-pop-in"
        >
          <Chip>{t(`Saco em jogo: ${data.bags?.[myId] ?? 0}`, `Bag at stake: ${data.bags?.[myId] ?? 0}`)}</Chip>
        </PhoneScreen>
      );
    }
    return <Watching was={was} data={data} />;
  }

  return null;
}
