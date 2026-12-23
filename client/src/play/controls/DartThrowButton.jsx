import { useEffect } from 'react';
import { sendBuzz } from '../../net/socket';
import { haptics } from '../../lib/haptics';
import { useStore } from '../../state/store';
import { BigRedButton } from '../../ui/BigRedButton';
import { TimerRing } from '../../ui/TimerRing';
import { t } from '../../i18n';

// Lança o Dardo: o atirador vê o alvo a saltar NA TV e carrega no vermelho
// no momento certo. O telemóvel mostra também o alvo atual (apoio rápido).
export function DartThrowButton({ round }) {
  const teams = useStore((s) => s.teams);
  const dartTarget = useStore((s) => s.dartTarget);
  const target = teams.find((t) => t.teamId === dartTarget);

  useEffect(() => {
    haptics.yourTurn();
  }, []);

  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-5 p-6 animate-scene-in">
      <div className="flex items-center gap-3">
        <span className="font-display text-2xl text-accent">{t('Tens o dardo', 'You have the dart')}</span>
        {round.deadline && (
          <TimerRing deadline={round.deadline} totalMs={round.durationMs} size={52} />
        )}
      </div>

      <div className="flex h-14 items-center justify-center">
        {target && (
          <div key={target.teamId} className="rounded-full bg-stage-800 px-6 py-2 font-display text-2xl text-danger animate-pop-in">
            → {target.name} ←
          </div>
        )}
      </div>

      <BigRedButton
        onPress={() => {
          haptics.lockIn();
          sendBuzz();
        }}
        label={t('LANÇA!', 'THROW!')}
        sublabel={t(
          'Carrega quando o alvo estiver em cima de quem queres atingir — cuidado, o alvo também passa por TI!',
          'Press when the target is on the team you want to hit — careful, the target passes over YOU too!'
        )}
      />
    </div>
  );
}
