import { useEffect } from 'react';
import { Ban, Bell, Mic } from 'lucide-react';
import { sendBuzz } from '../../net/socket';
import { haptics } from '../../lib/haptics';
import { useStore } from '../../state/store';
import { BigRedButton } from '../../ui/BigRedButton';
import { FourAnswerButtons } from './FourAnswerButtons';
import { ControlHeader, TurnBanner } from '../parts';
import { PhoneScreen, SpectatorScreen } from '../screens';
import { t } from '../../i18n';

const ordinalEn = (n) => n + (['th', 'st', 'nd', 'rd'][n % 100 > 10 && n % 100 < 14 ? 0 : n % 10] || 'th');

// Buzz → fila → quando és o ativo, respondes sozinho com os 4 botões.
// Usado pelo Ladrão de Pontos (certa = pontos + roubo).
export function BuzzControls({ round }) {
  const identity = useStore((s) => s.identity);
  const teams = useStore((s) => s.teams);
  const liveQueue = useStore((s) => s.buzzQueue);
  const queueState = liveQueue || round.phaseData?.queueState || {};

  const myId = identity?.teamId;
  const isActive = queueState.activeTeamId === myId;
  const queueEntry = (queueState.queue || []).find((e) => e.teamId === myId);
  const lockedOut = (queueState.lockedOut || []).includes(myId);
  const activeTeam = teams.find((t) => t.teamId === queueState.activeTeamId);

  useEffect(() => {
    if (isActive) haptics.yourTurn();
  }, [isActive]);

  if (isActive) {
    // é a tua vez: responde dentro do tempo
    const answerRound = {
      ...round,
      deadline: queueState.answerDeadline,
      durationMs: (queueState.answerTimeoutSec || 8) * 1000,
    };
    return (
      <div className="flex flex-1 flex-col">
        <TurnBanner icon={<Bell className="size-6" strokeWidth={3} />}>
          {queueState.stealPoints
            ? t(`É A VOSSA VEZ! +${queueState.currentValue} e roubam ${queueState.stealPoints}`, `YOUR TURN! +${queueState.currentValue} and you steal ${queueState.stealPoints}`)
            : t(`É A VOSSA VEZ! Vale ${queueState.currentValue} pontos`, `YOUR TURN! Worth ${queueState.currentValue} points`)}
        </TurnBanner>
        <FourAnswerButtons round={answerRound} />
      </div>
    );
  }

  if (lockedOut) {
    return (
      <PhoneScreen
        title={t('Já foi…', 'Too late…')}
        subtitle={t('Erraram esta — sem segunda tentativa', 'You got this one wrong — no second try')}
        tone="danger"
        badge={<Ban strokeWidth={3} />}
      />
    );
  }

  if (queueEntry) {
    return (
      <SpectatorScreen
        team={activeTeam}
        badge={<Mic strokeWidth={3} />}
        title={t(`${queueEntry.position}º na fila`, `${ordinalEn(queueEntry.position)} in line`)}
        subtitle={activeTeam ? t(`${activeTeam.name} está a responder…`, `${activeTeam.name} is answering…`) : t('Aguarda a tua vez', 'Wait for your turn')}
      />
    );
  }

  return (
    <div className="flex flex-1 flex-col gap-4 p-5 animate-scene-in">
      <ControlHeader title={`${t('Pergunta', 'Question')} ${round.questionNumber}/${round.totalQuestions}`} round={round} />
      <div className="flex flex-1 items-center justify-center">
      <BigRedButton
        onPress={() => {
          haptics.lockIn();
          sendBuzz();
        }}
        sublabel={
          activeTeam
            ? t(`${activeTeam.name} está a responder — buzza para ficares na fila`, `${activeTeam.name} is answering — buzz to get in line`)
            : t('Carrega primeiro para responder!', 'Press first to answer!')
        }
      />
      </div>
    </div>
  );
}
