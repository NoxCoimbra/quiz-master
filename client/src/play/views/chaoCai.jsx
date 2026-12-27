import { Phase } from '../../net/protocol';
import { Points } from '../parts';
import { PhoneScreen } from '../screens';
import { t } from '../../i18n';

// Ecrãs próprios: quem já caiu assiste; o reveal fala de quedas, não de "certa/errada".
export function chaoCaiView({ round, identity }) {
  const myId = identity?.teamId;
  const data = round.phaseData || {};

  if (round.phase === Phase.QUESTION && !(data.alive || []).includes(myId)) {
    return (
      <PhoneScreen
        title={t('Estás no fundo', "You're down")}
        subtitle={t('Voltas na próxima onda — olha para a TV', "You're back next wave — watch the TV")}
        tone="muted"
      />
    );
  }

  if (round.phase === Phase.REVEAL) {
    const mine = data.perTeam?.find((p) => p.teamId === myId);
    if (!mine || !mine.inWave) {
      return (
        <PhoneScreen
          title={t('A assistir', 'Watching')}
          subtitle={data.waveOver && !data.lastWave ? t('Prepara-te: na próxima onda voltas', 'Get ready: next wave you are back in') : t('Voltas na próxima onda', "You're back next wave")}
          tone="muted"
        />
      );
    }
    if (mine.fell) {
      return (
        <PhoneScreen
          title={t('O chão caiu!', 'The floor dropped!')}
          subtitle={mine.answered ? t('Lado errado', 'Wrong side') : t('Não escolheste um lado', "You didn't pick a side")}
          tone="danger"
          animate="animate-shake"
          haptic="wrong"
        />
      );
    }
    return (
      <PhoneScreen
        title={mine.waveBonus ? t('Ganhaste a onda!', 'You won the wave!') : t('Aguentaste!', 'Still standing!')}
        tone="success"
        confetti={!!mine.waveBonus}
        haptic="correct"
        animate="animate-pop-in"
      >
        <Points value={mine.delta} />
      </PhoneScreen>
    );
  }

  return null;
}
