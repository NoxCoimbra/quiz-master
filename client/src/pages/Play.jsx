import { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useStore, useGame, useRound, useYou, useMyTeam, useIsHost } from '../state/store';
import { Phase } from '../net/protocol';
import { useHello } from '../hooks/useHello';
import { useWakeLock } from '../hooks/useWakeLock';
import { ConnectionBanner } from '../ui/ConnectionBanner';
import { TeamAvatar } from '../ui/TeamAvatar';
import { ScoreNumber } from '../ui/ScoreNumber';
import { controlsFor } from '../play/controls';
import { HostBar, HostRoundPicker } from '../play/HostControls';
import { TargetPicker } from '../play/controls/TargetPicker';
import { BatoteiroVote } from '../play/controls/BatoteiroControls';
import { StakePicker } from '../play/controls/StakePicker';
import { WheelSpinButton } from '../play/controls/WheelSpinButton';
import { DartThrowButton } from '../play/controls/DartThrowButton';
import {
  WaitingScreen,
  LockedInScreen,
  RevealScreen,
  CategoryPicker,
  StandingScreen,
  ResultScreen,
  EliminatedScreen,
} from '../play/screens';

// O `you` do state:sync só refresca em resyncs; entre fases derivamos os
// papéis do phaseData difundido (padrão do CategoryPicker) — nunca fica stale.
function amEliminated({ round, you, identity, drain }) {
  if (you?.eliminated) return true;
  const myId = identity?.teamId;
  if (!myId || !round) return false;
  if (round.roundType === 'finalCountdown') {
    return !!drain?.eliminatedAll?.includes(myId);
  }
  if (round.roundType === 'dart') {
    const mine = round.phaseData?.lives?.find((l) => l.teamId === myId);
    return mine ? mine.lives <= 0 : false;
  }
  return false;
}

// Resolve o ecrã do telemóvel a partir do estado do servidor — sem setTimeout,
// sem máquinas de estado locais: o servidor manda, o telemóvel mostra.
function resolveView({ game, round, you, myTeam, teams, gameResult, identity, drain, batoteiroSecret, isHost }) {
  if (gameResult) return <ResultScreen gameResult={gameResult} myTeamId={identity?.teamId} />;
  if (!game || game.phase === 'lobby') {
    // o anfitrião arranca o jogo do telemóvel — sem página de admin
    if (isHost) return <HostRoundPicker title="Escolhe a primeira ronda" />;
    return <WaitingScreen title="Estão dentro!" subtitle="Olha para a TV — o jogo vai começar" />;
  }
  if (game.phase === 'intermission') {
    if (isHost) return <HostRoundPicker title="Escolhe a próxima ronda" />;
    return <StandingScreen teams={teams} myTeamId={identity?.teamId} />;
  }
  if (game.phase === 'ended') {
    return <ResultScreen gameResult={gameResult} myTeamId={identity?.teamId} />;
  }
  if (!round) return <WaitingScreen />;

  // eliminados assistem (mas ainda veem a classificação no fim da ronda)
  if (amEliminated({ round, you, identity, drain }) && round.phase !== Phase.SCOREBOARD) {
    return <EliminatedScreen />;
  }

  switch (round.phase) {
    case Phase.INTRO:
      return <WaitingScreen title="Nova ronda!" subtitle="Regras na TV — preparem-se" />;

    case Phase.COUNTDOWN:
      return <WaitingScreen title="Prepara-te" subtitle="3… 2… 1…" />;

    case Phase.CATEGORY_PICK: {
      const { chooserTeamId, chooserName, options, chosen } = round.phaseData || {};
      if (chosen) return <WaitingScreen title="Categoria escolhida!" subtitle={chosen} />;
      if (chooserTeamId === identity?.teamId && options) {
        return <CategoryPicker options={options} deadline={round.deadline} totalMs={round.durationMs} />;
      }
      return <WaitingScreen title={`${chooserName || 'Alguém'} está a escolher…`} subtitle="A categoria vem aí" />;
    }

    case Phase.WHEEL:
      return <WheelSpinButton round={round} />;

    case Phase.DART: {
      const isThrower = you?.isThrower || round.phaseData?.throwerTeamId === identity?.teamId;
      if (isThrower) return <DartThrowButton round={round} />;
      const throwerName = round.phaseData?.throwerName;
      return (
        <WaitingScreen
          title={`${throwerName || 'Alguém'} tem o dardo`}
          subtitle="O alvo anda a saltar na TV"
        />
      );
    }

    case Phase.QUESTION: {
      const Controls = controlsFor(round.roundType);
      // rondas com sub-estados próprios gerem tudo no controlo
      const selfManaged = ['bomb', 'buzzQueue', 'reflex'].includes(round.roundType);
      if (!selfManaged && you?.answered) {
        return <LockedInScreen deadline={round.deadline} totalMs={round.durationMs} />;
      }
      // reflexo: o botão é sempre o mesmo — não remonta por pergunta
      const key = round.roundType === 'reflex' ? 'reflex' : `${round.roundType}-${round.questionNumber}`;
      return <Controls key={key} round={round} you={you} myTeam={myTeam} />;
    }

    case Phase.REVEAL:
      return <RevealScreen reveal={round.phaseData} myTeamId={identity?.teamId} />;

    case Phase.STEAL_PICK: {
      const { thiefName, thiefTeamId, done, amount } = round.phaseData || {};
      if (done) {
        return done.skipped ? (
          <WaitingScreen title="Ninguém foi roubado" subtitle="O ladrão adormeceu" />
        ) : (
          <WaitingScreen title="Roubo consumado" subtitle="Olha para a TV" />
        );
      }
      if (you?.canSteal || thiefTeamId === identity?.teamId) {
        return (
          <TargetPicker
            kind="victim"
            title={`Rouba ${amount} pontos!`}
            subtitle="Escolhe a vítima"
            deadline={round.deadline}
            totalMs={round.durationMs}
          />
        );
      }
      return (
        <WaitingScreen
          title={`${thiefName || 'O ladrão'} está a escolher…`}
          subtitle="Rezem para não serem vocês"
        />
      );
    }

    case Phase.VOTE: {
      const done = round.phaseData?.done;
      if (done) {
        if (done.aborted) {
          return <WaitingScreen title="O batoteiro saiu do jogo" subtitle="Sem caça nesta pergunta" />;
        }
        if (done.batoteiroId === identity?.teamId) {
          const caught = done.caughtBy?.length > 0;
          return (
            <WaitingScreen
              title={caught ? 'Apanharam-te' : 'Escapaste'}
              subtitle={
                caught
                  ? 'Foste desmascarado — sem bónus de fuga'
                  : done.bonus > 0
                    ? `+${done.bonus} pontos de batota limpa`
                    : 'Ninguém votou em ti… nem em mais ninguém'
              }
            />
          );
        }
        const caughtIt = done.caughtBy?.includes(identity?.teamId);
        return (
          <WaitingScreen
            title={caughtIt ? 'Apanhaste o batoteiro' : 'Escapou-te'}
            subtitle={`Era ${done.batoteiroName}`}
          />
        );
      }
      // o batoteiro não vota — só assiste à caça a si próprio
      if (batoteiroSecret || you?.amBatoteiro) {
        return (
          <WaitingScreen
            title="És o batoteiro — não votas"
            subtitle="Cara de pau: eles estão a decidir se foste tu"
          />
        );
      }
      return (
        <BatoteiroVote
          key={`vote-${round.questionNumber}`}
          round={round}
          myTeamId={identity?.teamId}
        />
      );
    }

    case Phase.STAKE_PICK:
      return <StakePicker key={`stake-${round.questionNumber}`} round={round} />;

    case Phase.PASS_PICK: {
      // a bomba salta SOZINHA (sorteio) — ninguém escolhe; só se mostra para onde foi
      const { toId, toName } = round.phaseData || {};
      if (toId === identity?.teamId) {
        return <WaitingScreen title="💣 Caiu-te no colo!" subtitle="Prepara-te para a próxima pergunta…" />;
      }
      return (
        <WaitingScreen
          title="Certa! 💣"
          subtitle={`A bomba saltou para ${toName || 'outra equipa'}`}
        />
      );
    }

    case Phase.MEDIA:
      return <WaitingScreen title="Olha para a TV" subtitle="Atenção ao que vai passar" />;

    case Phase.SCOREBOARD:
      return <StandingScreen teams={teams} myTeamId={identity?.teamId} />;

    default:
      return <WaitingScreen />;
  }
}

export default function Play() {
  const navigate = useNavigate();
  useHello('player');
  useWakeLock();

  const identity = useStore((s) => s.identity);
  const game = useGame();
  const round = useRound();
  const you = useYou();
  const myTeam = useMyTeam();
  const teams = useStore((s) => s.teams);
  const gameResult = useStore((s) => s.gameResult);
  const connection = useStore((s) => s.connection);
  const drain = useStore((s) => s.drain);
  const batoteiroSecret = useStore((s) => s.batoteiroSecret);
  const isHost = useIsHost();

  // sem identidade (ou identidade morta) → voltar ao registo
  useEffect(() => {
    if (!identity && connection === 'online') navigate('/join', { replace: true });
  }, [identity, connection, navigate]);

  if (!identity) return null;

  return (
    // viewport-fit=cover está ligado no index.html: sem estes insets o notch/
    // barra do iPhone tapa o cabeçalho e os botões de resposta
    <div className="flex min-h-dvh flex-col pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)]">
      <ConnectionBanner />

      {myTeam && (
        <header className="flex items-center gap-3 border-b border-stage-line bg-stage-900/60 px-4 py-3">
          <TeamAvatar team={myTeam} size="md" />
          <div className="min-w-0 flex-1">
            <div className="truncate font-display text-lg leading-tight">{myTeam.name}</div>
            {round && (
              <div className="text-xs uppercase tracking-widest text-white/40">
                {round.phaseData?.name || ''}
              </div>
            )}
          </div>
          <div className="text-right">
            <ScoreNumber value={myTeam.score} className="font-display text-2xl text-accent" />
            <div className="text-[10px] uppercase tracking-widest text-white/40">pontos</div>
          </div>
        </header>
      )}

      {game?.paused && (
        <div className="bg-accent/90 px-4 py-2 text-center font-bold text-stage-950">⏸ Jogo em pausa</div>
      )}

      <main className="flex flex-1 flex-col">
        {resolveView({ game, round, you, myTeam, teams, gameResult, identity, drain, batoteiroSecret, isHost })}
      </main>

      {isHost && <HostBar round={round} />}
    </div>
  );
}
