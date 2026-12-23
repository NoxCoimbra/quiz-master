import { sendPick } from '../../net/socket';
import { haptics } from '../../lib/haptics';
import { useStore } from '../../state/store';
import { TimerRing } from '../../ui/TimerRing';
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
      <div className="flex flex-1 flex-col items-center justify-center gap-4 p-8 text-center animate-scene-in">
        <h2 className="font-display text-2xl text-danger">{t('Fora desta lista', 'Out of this list')}</h2>
        <p className="text-white/60">{t('Agora é torcer para os outros caírem também', 'Now root for the others to fall too')}</p>
      </div>
    );
  }

  return (
    <div className="flex flex-1 flex-col justify-center gap-3 p-4 animate-scene-in">
      <div className="flex items-center justify-between px-2">
        <h2 className={`font-display text-lg ${myTurn ? 'text-accent' : 'text-white/50'}`}>
          {myTurn ? t('É A TUA VEZ', 'YOUR TURN') : t(`Vez de ${currentTeamName || '…'}`, `${currentTeamName || '…'}'s turn`)}
        </h2>
        {myTurn && round.deadline && (
          <TimerRing deadline={round.deadline} totalMs={round.durationMs} size={48} />
        )}
      </div>

      <div className="grid grid-cols-2 gap-2">
        {items.map((item, i) => {
          const info = pickedByIndex[i];
          if (info) {
            return (
              <div
                key={i}
                className={`rounded-xl border px-3 py-3 text-center text-sm font-bold ${
                  info.correct
                    ? 'border-success/50 bg-success/15 text-success'
                    : 'border-danger/50 bg-danger/15 text-danger line-through'
                }`}
              >
                {info.correct ? '✓ ' : '✗ '}
                {item}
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
              className={`rounded-xl border px-3 py-3 text-center text-sm font-bold transition-all ${
                myTurn
                  ? 'border-stage-line bg-stage-800 text-white active:scale-95 hover:border-accent'
                  : 'border-stage-line bg-stage-900/50 text-white/40'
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
          className="mt-1 rounded-2xl border-2 border-danger bg-danger/15 px-4 py-3 text-center transition-all active:scale-95"
        >
          <span className="font-display text-lg text-danger">{t('FECHAR A LISTA', 'CLOSE THE LIST')}</span>
          <span className="block text-xs text-white/60">
            {t(
              'já não há certas? +10 · se ainda houver: −10 fixos e −10 por cada',
              'no correct ones left? +10 · if there are: −10 flat and −10 for each'
            )}
          </span>
        </button>
      )}
      {!myTurn && <p className="text-center text-xs text-white/40">{t('Decora a grelha — a tua vez vem aí', 'Memorize the grid — your turn is coming')}</p>}
    </div>
  );
}
