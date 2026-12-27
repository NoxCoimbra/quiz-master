import { useEffect } from 'react';
import { sendBuzz } from '../../net/socket';
import { haptics } from '../../lib/haptics';
import { useStore } from '../../state/store';
import { BigRedButton } from '../../ui/BigRedButton';
import { FourAnswerButtons } from './FourAnswerButtons';
import { TimerRing } from '../../ui/TimerRing';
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
      <div className="flex flex-1 flex-col animate-scene-in">
        <div className="bg-accent px-4 py-3 text-center font-display text-xl text-stage-950 animate-pulse">
          {queueState.stealPoints
            ? t(`É A VOSSA VEZ! +${queueState.currentValue} e roubam ${queueState.stealPoints}`, `YOUR TURN! +${queueState.currentValue} and you steal ${queueState.stealPoints}`)
            : t(`É A VOSSA VEZ! Vale ${queueState.currentValue} pontos`, `YOUR TURN! Worth ${queueState.currentValue} points`)}
        </div>
        <FourAnswerButtons round={answerRound} />
      </div>
    );
  }

  if (lockedOut) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center gap-4 p-8 text-center animate-scene-in">
        <div className="text-6xl">🚫</div>
        <h2 className="font-display text-2xl text-danger">{t('Já foi…', 'Too late…')}</h2>
        <p className="text-white/60">{t('Erraram esta — sem segunda tentativa', 'You got this one wrong — no second try')}</p>
      </div>
    );
  }

  if (queueEntry) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center gap-4 p-8 text-center animate-scene-in">
        <div className="font-display text-7xl text-accent animate-pop-in">{t(`${queueEntry.position}º`, ordinalEn(queueEntry.position))}</div>
        <h2 className="font-display text-2xl text-white">{t('na fila', 'in line')}</h2>
        <p className="text-white/60">
          {activeTeam ? t(`${activeTeam.name} está a responder…`, `${activeTeam.name} is answering…`) : t('Aguarda a tua vez', 'Wait for your turn')}
        </p>
      </div>
    );
  }

  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-6 p-6 animate-scene-in">
      {round.deadline && (
        <TimerRing deadline={round.deadline} totalMs={round.durationMs} size={64} />
      )}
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
  );
}
