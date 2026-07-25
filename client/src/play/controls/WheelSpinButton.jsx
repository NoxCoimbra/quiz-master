import { sendPick } from '../../net/socket';
import { haptics } from '../../lib/haptics';
import { useStore } from '../../state/store';
import { Button } from '../../ui/primitives';

// Roleta: o jogador sorteado carrega para girar; os outros assistem.
export function WheelSpinButton({ round }) {
  const you = useStore((s) => s.you);
  const identity = useStore((s) => s.identity);
  const teams = useStore((s) => s.teams);
  const spinnerName = teams.find((t) => t.teamId === round.phaseData?.spinnerTeamId)?.name;
  const isSpinner = you?.isSpinner || round.phaseData?.spinnerTeamId === identity?.teamId;
  const spun = !!round.phaseData?.spun;

  if (isSpinner) {
    // já girou (ou a roleta arrancou) → deixa de poder carregar; olha para a TV
    if (spun) {
      return (
        <div className="flex flex-1 flex-col items-center justify-center gap-4 p-8 text-center animate-scene-in">
          <div className="text-7xl animate-bounce">🎡</div>
          <h2 className="font-display text-2xl text-accent">A roleta está a girar!</h2>
          <p className="text-white/60">Olha para a TV…</p>
        </div>
      );
    }
    return (
      <div className="flex flex-1 flex-col items-center justify-center gap-6 p-8 text-center animate-scene-in">
        <div className="text-7xl animate-bounce">🎡</div>
        <h2 className="font-display text-2xl text-accent">Foste sorteado!</h2>
        <Button
          onClick={() => {
            haptics.yourTurn();
            sendPick('spin', true);
          }}
          className="px-10 py-5 text-2xl"
        >
          GIRAR A ROLETA
        </Button>
      </div>
    );
  }

  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-4 p-8 text-center animate-scene-in">
      <div className="text-6xl">🎡</div>
      <h2 className="font-display text-2xl text-white">
        {spinnerName || 'Alguém'} vai girar a roleta
      </h2>
      <p className="text-white/60">Olha para a TV…</p>
    </div>
  );
}
