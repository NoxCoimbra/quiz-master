import { useEffect, useState } from 'react';
import { sendAnswer, sendBuzz } from '../../net/socket';
import { haptics } from '../../lib/haptics';
import { useStore } from '../../state/store';
import { AnswerButton } from '../../ui/AnswerButton';
import { BigRedButton } from '../../ui/BigRedButton';
import { TimerRing } from '../../ui/TimerRing';
import { PhoneScreen } from '../screens';
import { useLiveValue } from '../views/oQueEIsto';
import { t } from '../../i18n';

// O Que É Isto?: botão vermelho enquanto a imagem recua; quem carrega primeiro
// fica sozinho com as 4 respostas. Os papéis saem do phaseData (o `you` da
// store só é atualizado num resync).
export function OQueEIstoControls({ round }) {
  const identity = useStore((s) => s.identity);
  const teams = useStore((s) => s.teams);
  const data = round.phaseData || {};
  const myId = identity?.teamId;
  const isActive = !!data.activeTeamId && data.activeTeamId === myId;
  const lockedOut = (data.lockedOut || []).includes(myId);
  const activeName = data.activeTeamName || teams.find((team) => team.teamId === data.activeTeamId)?.name;
  const value = useLiveValue(round);
  const [sent, setSent] = useState(false);

  useEffect(() => {
    if (isActive) haptics.yourTurn();
  }, [isActive]);

  if (isActive) {
    return (
      <div className="flex flex-1 flex-col animate-scene-in">
        <div className="bg-accent px-4 py-3 text-center font-display text-xl text-stage-950 animate-pulse">
          {t(`É A VOSSA VEZ! Vale ${data.value} pontos`, `YOUR TURN! Worth ${data.value} points`)}
        </div>
        <div className="flex flex-1 flex-col justify-center gap-4 p-6">
          <div className="flex items-center justify-between">
            <span className="text-sm font-bold uppercase tracking-widest text-white/50">
              {t(`Errar: −${data.wrongPenalty}`, `Wrong: −${data.wrongPenalty}`)}
            </span>
            {round.deadline && <TimerRing deadline={round.deadline} totalMs={round.durationMs} size={56} />}
          </div>
          <div className="flex flex-1 flex-col justify-center gap-3">
            {(data.options || []).map((option, i) => (
              <AnswerButton
                key={i}
                index={i}
                label={option}
                state={sent ? 'locked' : 'idle'}
                disabled={sent}
                onClick={() => {
                  haptics.lockIn();
                  setSent(true);
                  sendAnswer(i);
                }}
              />
            ))}
          </div>
        </div>
      </div>
    );
  }

  if (lockedOut) {
    return (
      <PhoneScreen
        title={t('Bloqueado nesta imagem', 'Locked out of this picture')}
        subtitle={
          data.activeTeamId
            ? t(`A responder: ${activeName}`, `Answering: ${activeName}`)
            : t('Erraram — voltam na próxima imagem', 'You got it wrong — back for the next picture')
        }
        tone="danger"
      />
    );
  }

  if (data.activeTeamId) {
    return (
      <PhoneScreen
        title={t(`A responder: ${activeName}`, `Answering: ${activeName}`)}
        subtitle={t('Se errar, a imagem continua — fica com o dedo pronto', 'If they miss, the picture keeps going — keep your finger ready')}
        tone="accent"
      >
        {round.deadline && <TimerRing deadline={round.deadline} totalMs={round.durationMs} size={72} />}
      </PhoneScreen>
    );
  }

  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-6 p-6 animate-scene-in">
      <div className="text-center">
        <div className="text-sm font-bold uppercase tracking-widest text-white/50">{t('vale', 'worth')}</div>
        <div className="font-display text-6xl tabular-nums text-accent">{value}</div>
      </div>
      <BigRedButton
        onPress={() => {
          haptics.lockIn();
          sendBuzz();
        }}
        label={t('SEI!', 'GOT IT!')}
        sublabel={t('Carrega quando souberes o que é', 'Press when you know what it is')}
      />
    </div>
  );
}
