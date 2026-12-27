import { Check, Globe, Tv, UserRound } from 'lucide-react';
import { setPlayMode } from '../net/socket';
import { useGame } from '../state/store';
import { t } from '../i18n';

// Como se joga — a primeira escolha de quem cria o jogo. O servidor só aceita
// mudanças no lobby; a seleção mostrada é sempre a que ele devolve.
const MODES = [
  {
    id: 'show',
    Icon: Tv,
    name: t('Sempre a andar', 'Non-stop'),
    text: t('Todos na mesma sala. O jogo corre sozinho e qualquer equipa pode pausar.', 'Everyone in the same room. The game runs by itself and any team can pause.'),
  },
  {
    id: 'hosted',
    Icon: UserRound,
    name: t('Com anfitrião', 'With a host'),
    text: t('O anfitrião escolhe cada ronda e carrega em avançar.', 'The host picks every round and presses next.'),
  },
  {
    id: 'remote',
    Icon: Globe,
    name: t('Remoto', 'Remote'),
    text: t('Para quem está fora de casa: entra-se pelo endereço público e o jogo corre sozinho.', 'For players elsewhere: they join through the public address and the game runs by itself.'),
  },
];

export function ModePicker({ role }) {
  const game = useGame();
  return (
    <section aria-labelledby="mode-title">
      <h2 id="mode-title" className="mb-3 font-display text-xl text-accent">{t('Como vão jogar?', 'How are you playing?')}</h2>
      <div className="grid gap-4 sm:grid-cols-3">
        {MODES.map((mode) => {
          const { id, Icon, name, text } = mode;
          const active = game?.playMode === id;
          const unavailable = id === 'remote' && !game?.remoteAvailable;
          return (
            <button
              key={id}
              type="button"
              aria-pressed={active}
              disabled={unavailable}
              onClick={() => setPlayMode(role, id)}
              className={`key flex items-start gap-3 rounded-2xl border-4 p-3 text-left ${
                active ? 'key-accent border-cream' : 'border-stage-line text-cream'
              } ${unavailable ? 'border-dashed' : ''}`}
            >
              <span className="screen flex size-12 shrink-0 items-center justify-center rounded-xl text-accent">
                <Icon className="size-6" aria-hidden="true" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="flex items-center gap-1 font-display text-lg leading-tight">
                  {name}
                  {active && <Check className="size-5 shrink-0" strokeWidth={4} aria-hidden="true" />}
                </span>
                <span className="mt-0.5 block text-sm font-bold leading-snug">{text}</span>
                {unavailable && (
                  <span className="mt-2 block text-sm leading-snug">
                    {t('Indisponível: falta o endereço público. Arranca o jogo com', 'Unavailable: there is no public address. Start the game with')}{' '}
                    <code className="screen inline-block rounded-md px-1.5 text-accent">npm run remote</code>
                  </span>
                )}
              </span>
            </button>
          );
        })}
      </div>
    </section>
  );
}
