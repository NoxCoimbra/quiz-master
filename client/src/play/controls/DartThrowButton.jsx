import { useEffect } from 'react';
import { sendBuzz } from '../../net/socket';
import { haptics } from '../../lib/haptics';
import { useStore } from '../../state/store';
import { BigRedButton } from '../../ui/BigRedButton';
import { TeamAvatar } from '../../ui/TeamAvatar';
import { ControlHeader } from '../parts';
import { t } from '../../i18n';

// Lança o Dardo: o atirador vê o alvo a saltar NA TV e carrega no vermelho
// no momento certo. O telemóvel mostra também o alvo atual (apoio rápido).
export function DartThrowButton({ round }) {
  const teams = useStore((s) => s.teams);
  const myId = useStore((s) => s.identity?.teamId);
  const dartTarget = useStore((s) => s.dartTarget);
  const target = teams.find((t) => t.teamId === dartTarget);

  useEffect(() => {
    haptics.yourTurn();
  }, []);

  return (
    <div className="flex flex-1 flex-col gap-4 p-5 animate-scene-in short:gap-1 short:py-2">
      <ControlHeader title={t('Tens o dardo', 'You have the dart')} hint={t('O alvo está em:', 'The target is on:')} round={round} />

      <div className="flex h-16 items-center justify-center">
        {target && (
          <div
            key={target.teamId}
            className={`screen flex max-w-full items-center gap-3 rounded-2xl border-4 py-1.5 pl-2 pr-4 font-display text-xl animate-pop-in ${target.teamId === myId ? 'border-danger text-danger' : 'border-accent text-cream'}`}
          >
            <TeamAvatar team={target} size="sm" />
            <span className="min-w-0 truncate">{target.name}</span>
            {target.teamId === myId && <span className="shrink-0 rounded-full bg-danger px-2 text-sm uppercase text-white">{t('és tu!', "that's you!")}</span>}
          </div>
        )}
      </div>

      <div className="flex flex-1 items-center justify-center">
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
    </div>
  );
}
