import { useState } from 'react';
import { Phase } from '../net/protocol';
import { hostAction } from '../net/socket';
import { useStore, useGame, useShow, useMyTeam } from '../state/store';
import { ShowBar, ShowLauncher } from '../show/ShowControls';
import { ModePicker } from '../show/ModePicker';
import { StandingScreen } from './screens';
import { ROUND_META } from '../config';
import { Button } from '../ui/primitives';
import { t } from '../i18n';

// Controlos do anfitrião-jogador (jogo remoto sem página de admin).
// A 1.ª equipa a entrar conduz: avança fases e escolhe rondas do telemóvel.
// O servidor valida tudo — isto é só UI; um clique de um não-anfitrião é rejeitado.

// rondas que avançam sozinhas no reveal — botão "Continuar" seria um botão morto
const AUTO_REVEAL = ['chaoCai', 'cofre', 'finalCountdown'];

// Rótulo do botão de avanço para a fase atual, ou null se não há nada a avançar.
function hostNextLabel(round) {
  if (!round) return null;
  const done = round.phaseData?.done;
  if (round.phase === Phase.INTRO) return t('Começar a ronda', 'Start the round');
  if (round.phase === Phase.REVEAL && !AUTO_REVEAL.includes(round.roundType)) return t('Próxima', 'Next');
  if (round.phase === Phase.SCOREBOARD) return t('Terminar a ronda', 'End the round');
  if ((round.phase === Phase.VOTE || round.phase === Phase.STEAL_PICK) && done) return t('Continuar', 'Continue');
  return null;
}

// Barra fixa em baixo com o botão de avanço — só aparece quando há avanço possível.
// Com o modo espetáculo a correr (ou acabado), a barra é a dos comandos dele.
export function HostBar({ round }) {
  const show = useShow();
  if (show) {
    return (
      <div className="wood sticky bottom-0 z-20 border-t-4 border-accent px-4 pb-3 pt-3">
        <ShowBar role="host" />
      </div>
    );
  }
  const label = hostNextLabel(round);
  if (!label) return null;
  return (
    <div className="wood sticky bottom-0 z-20 border-t-4 border-accent px-4 pb-2 pt-3 short:flex short:items-center short:gap-4 short:py-2">
      <Button className="w-full rounded-2xl py-4 font-display text-xl short:py-2" onClick={() => hostAction('next')}>
        {label} ▸
      </Button>
      <div className="mt-2 text-center text-sm font-bold text-cream short:mt-0 short:shrink-0">
        {t('👑 és o anfitrião', "👑 you're the host")}
      </div>
    </div>
  );
}

// No lobby escolhe-se primeiro o modo; as rondas à mão são só para "Com anfitrião".
// Escolha de ronda (lobby, intervalo e fim de jogo). Rondas já jogadas ficam
// esbatidas mas continuam jogáveis — repetir é decisão do anfitrião.
export function HostRoundPicker({ title = t('Escolhe a próxima ronda', 'Choose the next round') }) {
  const catalog = useStore((s) => s.catalog);
  const show = useShow();
  const { phase, playMode } = useGame() || {};
  const manual = playMode === 'hosted';
  const teams = useStore((s) => s.teams);
  const myTeam = useMyTeam();
  const [starting, setStarting] = useState(null);
  const rounds = (catalog || []).filter((r) => r.implemented);

  // a próxima ronda já está escolhida: o anfitrião vê o mesmo que os outros
  if (show) return <StandingScreen teams={teams} myTeamId={myTeam?.teamId} />;

  return (
    <div className="flex flex-1 flex-col gap-4 overflow-y-auto p-5">
      <div className="text-center">
        <div className="font-bold text-accent">{t('👑 És o anfitrião', "👑 You're the host")}</div>
        <h1 className="mt-1 font-display text-2xl text-cream">{manual ? title : t('Prepara o jogo', 'Set up the game')}</h1>
      </div>
      {phase !== 'intermission' && <ModePicker role="host" />}
      {!manual && <ShowLauncher role="host" />}
      {manual && rounds.map((r) => (
        <button
          key={r.type}
          disabled={!!starting}
          onClick={() => {
            setStarting(r.type);
            hostAction('startRound', r.type);
          }}
          className={`key flex min-w-0 items-center gap-3 rounded-2xl border-l-8 px-3 py-3 text-left text-cream ${
            r.played ? 'border-stage-line [--key-face:var(--color-stage-900)]' : 'border-accent'
          } ${starting === r.type ? 'ring-4 ring-accent' : ''}`}
        >
          <span className="screen flex size-12 shrink-0 items-center justify-center rounded-xl text-2xl">{ROUND_META[r.type]?.icon || '🎲'}</span>
          <span className="min-w-0 flex-1">
            <span className="block font-display text-lg leading-tight">{r.name}</span>
            <span className="mt-0.5 block text-sm leading-snug text-cream/80">{r.tagline}</span>
          </span>
          {r.played && (
            <span className="shrink-0 rounded-full bg-success px-2 py-0.5 text-xs font-bold text-white">
              {t('já jogada', 'played')}
            </span>
          )}
        </button>
      ))}
    </div>
  );
}
