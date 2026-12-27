import { useEffect, useState } from 'react';
import { Ban, Bell, Mic } from 'lucide-react';
import { sendAnswer, sendBuzz } from '../../net/socket';
import { haptics } from '../../lib/haptics';
import { useStore } from '../../state/store';
import { AnswerButton } from '../../ui/AnswerButton';
import { BigRedButton } from '../../ui/BigRedButton';
import { TimerRing } from '../../ui/TimerRing';
import { ControlHeader, TurnBanner } from '../parts';
import { PhoneScreen, SpectatorScreen } from '../screens';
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
  const [sent, setSent] = useState(null); // índice escolhido

  useEffect(() => {
    if (isActive) haptics.yourTurn();
  }, [isActive]);

  if (isActive) {
    return (
      <div className="flex flex-1 flex-col">
        <TurnBanner icon={<Bell className="size-6" strokeWidth={3} />}>{t(`É A VOSSA VEZ! Vale ${data.value} pontos`, `YOUR TURN! Worth ${data.value} points`)}</TurnBanner>
        <div className="flex flex-1 flex-col justify-center gap-[clamp(0.5rem,2dvh,1rem)] px-5 py-[clamp(0.6rem,2.4dvh,1.25rem)] short:gap-2">
          <ControlHeader title={t('O que é?', 'What is it?')} hint={t(`Errar: −${data.wrongPenalty}`, `Wrong: −${data.wrongPenalty}`)} round={round} />
          <div className="stagger flex flex-1 flex-col justify-center gap-[clamp(0.6rem,2dvh,1.1rem)] short:grid short:grid-cols-2 short:content-center">
            {(data.options || []).map((option, i) => (
              <AnswerButton
                key={i}
                index={i}
                label={option}
                state={sent === null ? 'idle' : sent === i ? 'selected' : 'locked'}
                disabled={sent !== null}
                onClick={() => {
                  haptics.lockIn();
                  setSent(i);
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
        badge={<Ban strokeWidth={3} />}
      />
    );
  }

  if (data.activeTeamId) {
    return (
      <SpectatorScreen
        team={teams.find((team) => team.teamId === data.activeTeamId)}
        badge={<Mic strokeWidth={3} />}
        title={t(`A responder: ${activeName}`, `Answering: ${activeName}`)}
        subtitle={t('Se errar, a imagem continua — fica com o dedo pronto', 'If they miss, the picture keeps going — keep your finger ready')}
      >
        {round.deadline && <TimerRing deadline={round.deadline} totalMs={round.durationMs} size={64} />}
      </SpectatorScreen>
    );
  }

  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-6 p-5 animate-scene-in short:flex-row short:gap-10 short:py-2">
      <div className="text-center">
        <div className="mb-1 font-bold text-cream/85">{t('Agora vale', 'Worth now')}</div>
        <div className="screen min-w-36 rounded-2xl border-4 border-wood px-6 py-1 font-display text-6xl tabular-nums text-accent">{value}</div>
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
