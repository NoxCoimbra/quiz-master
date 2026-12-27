import { useState } from 'react';
import { Phase } from '../net/protocol';
import { hostAction } from '../net/socket';
import { useStore, useShow, useMyTeam } from '../state/store';
import { ShowBar, ShowLauncher } from '../show/ShowControls';
import { StandingScreen } from './screens';
import { ROUND_META } from '../config';
import { Button } from '../ui/primitives';
import { t } from '../i18n';

// Controlos do anfitrião-jogador (jogo remoto sem página de admin).
// A 1.ª equipa a entrar conduz: avança fases e escolhe rondas do telemóvel.
// O servidor valida tudo — isto é só UI; um clique de um não-anfitrião é rejeitado.

// rondas que avançam sozinhas no reveal — botão "Continuar" seria um botão morto
const AUTO_REVEAL = ['chaoCai', 'finalCountdown'];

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
      <div className="border-t border-stage-line bg-stage-900/80 p-3">
        <ShowBar role="host" />
      </div>
    );
  }
  const label = hostNextLabel(round);
  if (!label) return null;
  return (
    <div className="border-t border-stage-line bg-stage-900/80 p-3">
      <Button className="w-full py-4 text-lg" onClick={() => hostAction('next')}>
        {label} ▸
      </Button>
      <div className="mt-1 text-center text-[10px] font-bold uppercase tracking-widest text-white/40">
        {t('👑 és o anfitrião', "👑 you're the host")}
      </div>
    </div>
  );
}

// Escolha de ronda (lobby, intervalo e fim de jogo). Rondas já jogadas ficam
// esbatidas mas continuam jogáveis — repetir é decisão do anfitrião.
export function HostRoundPicker({ title = t('Escolhe a próxima ronda', 'Choose the next round') }) {
  const catalog = useStore((s) => s.catalog);
  const show = useShow();
  const teams = useStore((s) => s.teams);
  const myTeam = useMyTeam();
  const [starting, setStarting] = useState(null);
  const rounds = (catalog || []).filter((r) => r.implemented);

  // a próxima ronda já está escolhida: o anfitrião vê o mesmo que os outros
  if (show) return <StandingScreen teams={teams} myTeamId={myTeam?.teamId} />;

  return (
    <div className="flex flex-1 flex-col gap-3 overflow-y-auto p-5">
      <div className="text-center">
        <div className="text-xs font-bold uppercase tracking-[0.3em] text-accent">{t('👑 És o anfitrião', "👑 You're the host")}</div>
        <h1 className="mt-1 font-display text-2xl text-white">{title}</h1>
      </div>
      <ShowLauncher role="host" />
      {rounds.map((r) => (
        <button
          key={r.type}
          disabled={!!starting}
          onClick={() => {
            setStarting(r.type);
            hostAction('startRound', r.type);
          }}
          className={`flex items-center gap-3 rounded-2xl border border-stage-line bg-stage-900/70 px-4 py-3 text-left transition-all active:scale-[0.98] ${
            r.played ? 'opacity-50' : ''
          } ${starting === r.type ? 'border-accent' : ''}`}
        >
          <span className="text-2xl">{ROUND_META[r.type]?.icon || '🎲'}</span>
          <span className="min-w-0 flex-1">
            <span className="block font-display text-lg text-white">{r.name}</span>
            <span className="block truncate text-xs text-white/50">{r.tagline}</span>
          </span>
          {r.played && (
            <span className="shrink-0 rounded-full bg-stage-800 px-2 py-0.5 text-[10px] font-bold uppercase text-white/40">
              {t('já jogada', 'played')}
            </span>
          )}
        </button>
      ))}
    </div>
  );
}
