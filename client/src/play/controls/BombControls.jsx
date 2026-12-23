import { useEffect } from 'react';
import { useStore } from '../../state/store';
import { haptics } from '../../lib/haptics';
import { FourAnswerButtons } from './FourAnswerButtons';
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
      <div className="flex flex-1 flex-col items-center justify-center gap-4 p-8 text-center animate-scene-in">
        <div className="text-6xl animate-bounce">💣</div>
        <h2 className="font-display text-2xl text-white">
          {holder ? t(`${holder.name} tem a bomba!`, `${holder.name} has the bomb!`) : t('A bomba anda por aí…', 'The bomb is out there…')}
        </h2>
        <p className="text-white/60">{t('Rezem para que não vos chegue às mãos', "Pray it doesn't land in your hands")}</p>
      </div>
    );
  }

  if (!round.phaseData?.question) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center gap-4 bg-danger/20 p-8 text-center animate-scene-in">
        <div className="text-7xl animate-shake">💣</div>
        <h2 className="font-display text-3xl text-danger">{t('TENS A BOMBA!', 'YOU HAVE THE BOMB!')}</h2>
      </div>
    );
  }

  return (
    <div className="flex flex-1 flex-col animate-scene-in">
      <div className="animate-pulse bg-danger px-4 py-3 text-center font-display text-2xl text-white">
        {t('💣 TENS A BOMBA — RESPONDE!', '💣 YOU HAVE THE BOMB — ANSWER!')}
      </div>
      <FourAnswerButtons round={round} />
    </div>
  );
}
