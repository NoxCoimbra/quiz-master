import { sendPick } from '../../net/socket';
import { haptics } from '../../lib/haptics';
import { useStore } from '../../state/store';
import { Button } from '../../ui/primitives';
import { PhoneScreen, SpectatorScreen } from '../screens';
import { t } from '../../i18n';

// Roleta: o jogador sorteado carrega para girar; os outros assistem.
export function WheelSpinButton({ round }) {
  const you = useStore((s) => s.you);
  const identity = useStore((s) => s.identity);
  const teams = useStore((s) => s.teams);
  const spinner = teams.find((team) => team.teamId === round.phaseData?.spinnerTeamId);
  const spinnerName = spinner?.name;
  const isSpinner = you?.isSpinner || round.phaseData?.spinnerTeamId === identity?.teamId;
  const spun = !!round.phaseData?.spun;

  if (isSpinner) {
    // já girou (ou a roleta arrancou) → deixa de poder carregar; olha para a TV
    if (spun) {
      return (
        <PhoneScreen title={t('A roleta está a girar!', 'The wheel is spinning!')} subtitle={t('Olha para a TV…', 'Look at the TV…')} tone="accent" badge="🎡" />
      );
    }
    return (
      <PhoneScreen title={t('Foste sorteado!', "You've been picked!")} tone="accent" mood="win" badge="🎡" haptic="yourTurn">
        <Button
          onClick={() => {
            haptics.yourTurn();
            sendPick('spin', true);
          }}
          className="mt-2 w-full max-w-xs rounded-3xl px-6 py-6 font-display text-2xl [--key-depth:10px]"
        >
          {t('GIRAR A ROLETA', 'SPIN THE WHEEL')}
        </Button>
      </PhoneScreen>
    );
  }

  return (
    <SpectatorScreen
      team={spinner}
      badge="🎡"
      title={t(`${spinnerName || 'Alguém'} vai girar a roleta`, `${spinnerName || 'Someone'} will spin the wheel`)}
      subtitle={t('Olha para a TV…', 'Look at the TV…')}
    />
  );
}
