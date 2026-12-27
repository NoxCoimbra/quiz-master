import { useEffect } from 'react';
import { useStore } from '../../state/store';
import { haptics } from '../../lib/haptics';
import { FourAnswerButtons } from './FourAnswerButtons';
import { TurnBanner } from '../parts';
import { PhoneScreen, SpectatorScreen } from '../screens';
import { t } from '../../i18n';

// A Bomba: se tens a bomba, alarme + pergunta; senão, assiste e reza.
export function BombControls({ round }) {
  const you = useStore((s) => s.you);
  const identity = useStore((s) => s.identity);
  const teams = useStore((s) => s.teams);
  const holderTeamId = round.phaseData?.holderTeamId;
  const holder = teams.find((t) => t.teamId === holderTeamId);
  const isHolder = you?.isHolder || holderTeamId === identity?.teamId;

  useEffect(() => {
    if (!isHolder) return undefined;
    haptics.yourTurn();
    const interval = setInterval(() => haptics.bombTick(), 1200);
    return () => clearInterval(interval);
  }, [isHolder]);

  if (!isHolder) {
    return (
      <SpectatorScreen
        team={holder}
        badge="💣"
        title={holder ? t(`${holder.name} tem a bomba!`, `${holder.name} has the bomb!`) : t('A bomba anda por aí…', 'The bomb is out there…')}
        subtitle={t('Rezem para que não vos chegue às mãos', "Pray it doesn't land in your hands")}
      />
    );
  }

  if (!round.phaseData?.question) {
    return (
      <PhoneScreen title={t('TENS A BOMBA!', 'YOU HAVE THE BOMB!')} tone="danger" mood="wait" badge="💣" animate="animate-shake" />
    );
  }

  return (
    <div className="tone-danger flex flex-1 flex-col">
      <TurnBanner danger icon="💣">{t('TENS A BOMBA — RESPONDE!', 'YOU HAVE THE BOMB — ANSWER!')}</TurnBanner>
      <FourAnswerButtons round={round} />
    </div>
  );
}
