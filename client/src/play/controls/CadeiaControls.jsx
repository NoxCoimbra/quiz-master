import { sendPick } from '../../net/socket';
import { haptics } from '../../lib/haptics';
import { useStore } from '../../state/store';
import { Ban, Check, X } from 'lucide-react';
import { ControlHeader } from '../parts';
import { PhoneScreen } from '../screens';
import { t } from '../../i18n';

// A Cadeia — grelha de itens no telemóvel. Só a equipa da vez pode escolher;
// os itens já usados ficam marcados (✓ certo · ✗ intruso).
export function CadeiaControls({ round }) {
  const identity = useStore((s) => s.identity);
  const { list, picked = [], currentTeamId, currentTeamName, eliminatedIds = [] } =
    round.phaseData || {};
  const items = list?.items || [];
  const pickedByIndex = Object.fromEntries(picked.map((p) => [p.index, p]));
  const myTurn = currentTeamId === identity?.teamId;
  const eliminated = eliminatedIds.includes(identity?.teamId);

  if (eliminated) {
    return (
      <PhoneScreen
        title={t('Fora desta lista', 'Out of this list')}
        subtitle={t('Agora é torcer para os outros caírem também', 'Now root for the others to fall too')}
        tone="danger"
        badge={<Ban strokeWidth={3} />}
        haptic="eliminated"
      />
    );
  }

  return (
    <div className="flex flex-1 flex-col justify-center gap-3 p-4 animate-scene-in short:gap-1.5 short:py-2">
      <ControlHeader
        title={myTurn ? t('É A TUA VEZ', 'YOUR TURN') : t(`Vez de ${currentTeamName || '…'}`, `${currentTeamName || '…'}'s turn`)}
        hint={myTurn ? t('Escolhe um item certo', 'Pick a correct item') : t('Decora a grelha — a tua vez vem aí', 'Memorize the grid — your turn is coming')}
        deadline={myTurn ? round.deadline : null}
        totalMs={round.durationMs}
      />

      <div className="grid grid-cols-2 gap-x-2.5 gap-y-3 short:grid-cols-5 short:gap-y-2">
        {items.map((item, i) => {
          const info = pickedByIndex[i];
          if (info) {
            return (
              <div
                key={i}
                className={`flex min-h-12 min-w-0 items-center justify-center gap-1.5 rounded-xl border-2 px-2 py-2 text-center text-sm font-bold animate-pop-in ${
                  info.correct ? 'border-success text-success' : 'border-danger text-danger line-through'
                }`}
              >
                {info.correct ? <Check className="size-4 shrink-0" strokeWidth={4} /> : <X className="size-4 shrink-0" strokeWidth={4} />}
                <span className="min-w-0 break-words">{item}</span>
                <span className="sr-only">{info.correct ? t('certo', 'correct') : t('intruso', 'intruder')}</span>
              </div>
            );
          }
          return (
            <button
              key={i}
              disabled={!myTurn}
              onClick={() => {
                haptics.lockIn();
                sendPick('chain', i);
              }}
              className={`min-h-12 min-w-0 break-words rounded-xl px-2 py-2 text-center text-sm font-bold ${
                myTurn ? 'key key-thin key-quiet' : 'border-2 border-dashed border-stage-line bg-stage-900 text-cream/75'
              }`}
            >
              {item}
            </button>
          );
        })}
      </div>

      {myTurn && (
        <button
          onClick={() => {
            haptics.lockIn();
            sendPick('chainStop', true);
          }}
          className="key key-danger mt-2 rounded-2xl px-4 py-2.5 text-center"
        >
          <span className="font-display text-lg">{t('FECHAR A LISTA', 'CLOSE THE LIST')}</span>
          <span className="block text-sm font-bold text-white">
            {t(
              'já não há certas? +10 · se ainda houver: −10 fixos e −10 por cada',
              'no correct ones left? +10 · if there are: −10 flat and −10 for each'
            )}
          </span>
        </button>
      )}
    </div>
  );
}
