import { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useStore, useGame, useRound, useYou, useMyTeam, useIsHost } from '../state/store';
import { Phase } from '../net/protocol';
import { useHello } from '../hooks/useHello';
import { useWakeLock } from '../hooks/useWakeLock';
import { ConnectionBanner } from '../ui/ConnectionBanner';
import { TeamAvatar } from '../ui/TeamAvatar';
import { ScoreNumber } from '../ui/ScoreNumber';
import { controlsFor, ROUND_VIEWS, SELF_MANAGED } from '../play/controls';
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
import { t } from '../i18n';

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
    if (isHost) return <HostRoundPicker title={t('Escolhe a primeira ronda', 'Choose the first round')} />;
    return <WaitingScreen title={t('Estão dentro!', "You're in!")} subtitle={t('Olha para a TV — o jogo vai começar', 'Look at the TV — the game is about to start')} />;
  }
  if (game.phase === 'intermission') {
    if (isHost) return <HostRoundPicker title={t('Escolhe a próxima ronda', 'Choose the next round')} />;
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

  // rondas com ecrãs próprios (fases novas, estados de espectador, …)
  const custom = ROUND_VIEWS[round.roundType]?.({ round, you, myTeam, teams, identity });
  if (custom) return custom;

  switch (round.phase) {
    case Phase.INTRO:
      return <WaitingScreen title={t('Nova ronda!', 'New round!')} subtitle={t('Regras na TV — preparem-se', 'Rules on the TV — get ready')} />;

    case Phase.COUNTDOWN:
      return <WaitingScreen title={t('Prepara-te', 'Get ready')} subtitle="3… 2… 1…" />;

    case Phase.CATEGORY_PICK: {
      const { chooserTeamId, chooserName, options, chosen } = round.phaseData || {};
      if (chosen) return <WaitingScreen title={t('Categoria escolhida!', 'Category picked!')} subtitle={chosen} />;
      if (chooserTeamId === identity?.teamId && options) {
        return <CategoryPicker options={options} deadline={round.deadline} totalMs={round.durationMs} />;
      }
      return <WaitingScreen title={t(`${chooserName || 'Alguém'} está a escolher…`, `${chooserName || 'Someone'} is choosing…`)} subtitle={t('A categoria vem aí', 'The category is coming')} />;
    }

    case Phase.WHEEL:
      return <WheelSpinButton round={round} />;

    case Phase.DART: {
      const isThrower = you?.isThrower || round.phaseData?.throwerTeamId === identity?.teamId;
      if (isThrower) return <DartThrowButton round={round} />;
      const throwerName = round.phaseData?.throwerName;
      return (
        <WaitingScreen
          title={t(`${throwerName || 'Alguém'} tem o dardo`, `${throwerName || 'Someone'} has the dart`)}
          subtitle={t('O alvo anda a saltar na TV', 'The target is jumping around on the TV')}
        />
      );
    }

    case Phase.QUESTION: {
      const Controls = controlsFor(round.roundType);
      // rondas com sub-estados próprios gerem tudo no controlo
      const selfManaged = SELF_MANAGED.includes(round.roundType);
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
          <WaitingScreen title={t('Ninguém foi roubado', 'Nobody got robbed')} subtitle={t('O ladrão adormeceu', 'The thief fell asleep')} />
        ) : (
          <WaitingScreen title={t('Roubo consumado', 'Steal complete')} subtitle={t('Olha para a TV', 'Look at the TV')} />
        );
      }
      if (you?.canSteal || thiefTeamId === identity?.teamId) {
        return (
          <TargetPicker
            kind="victim"
            title={t(`Rouba ${amount} pontos!`, `Steal ${amount} points!`)}
            subtitle={t('Escolhe a vítima', 'Pick your victim')}
            deadline={round.deadline}
            totalMs={round.durationMs}
          />
        );
      }
      return (
        <WaitingScreen
          title={t(`${thiefName || 'O ladrão'} está a escolher…`, `${thiefName || 'The thief'} is choosing…`)}
          subtitle={t('Rezem para não serem vocês', "Pray it isn't you")}
        />
      );
    }

    case Phase.VOTE: {
      const done = round.phaseData?.done;
      if (done) {
        if (done.aborted) {
          return <WaitingScreen title={t('O batoteiro saiu do jogo', 'The cheater left the game')} subtitle={t('Sem caça nesta pergunta', 'No hunt on this question')} />;
        }
        if (done.batoteiroId === identity?.teamId) {
          const caught = done.caughtBy?.length > 0;
          return (
            <WaitingScreen
              title={caught ? t('Apanharam-te', 'You got caught') : t('Escapaste', 'You got away')}
              subtitle={
                caught
                  ? t('Foste desmascarado — sem bónus de fuga', 'You were unmasked — no escape bonus')
                  : done.bonus > 0
                    ? t(`+${done.bonus} pontos de batota limpa`, `+${done.bonus} points for clean cheating`)
                    : t('Ninguém votou em ti… nem em mais ninguém', 'Nobody voted for you… or for anyone else')
              }
            />
          );
        }
        const caughtIt = done.caughtBy?.includes(identity?.teamId);
        return (
          <WaitingScreen
            title={caughtIt ? t('Apanhaste o batoteiro', 'You caught the cheater') : t('Escapou-te', 'They got away')}
            subtitle={t(`Era ${done.batoteiroName}`, `It was ${done.batoteiroName}`)}
          />
        );
      }
      // o batoteiro não vota — só assiste à caça a si próprio
      if (batoteiroSecret || you?.amBatoteiro) {
        return (
          <WaitingScreen
            title={t('És o batoteiro — não votas', "You're the cheater — no vote for you")}
            subtitle={t('Cara de pau: eles estão a decidir se foste tu', "Poker face: they're deciding if it was you")}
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
        return <WaitingScreen title={t('💣 Caiu-te no colo!', '💣 It landed in your lap!')} subtitle={t('Prepara-te para a próxima pergunta…', 'Get ready for the next question…')} />;
      }
      return (
        <WaitingScreen
          title={t('Certa! 💣', 'Correct! 💣')}
          subtitle={t(`A bomba saltou para ${toName || 'outra equipa'}`, `The bomb jumped to ${toName || 'another team'}`)}
        />
      );
    }

    case Phase.MEDIA:
      return <WaitingScreen title={t('Olha para a TV', 'Look at the TV')} subtitle={t('Atenção ao que vai passar', "Watch closely what's coming")} />;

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
            <div className="text-[10px] uppercase tracking-widest text-white/40">{t('pontos', 'points')}</div>
          </div>
        </header>
      )}

      {game?.paused && (
        <div className="bg-accent/90 px-4 py-2 text-center font-bold text-stage-950">{t('⏸ Jogo em pausa', '⏸ Game paused')}</div>
      )}

      {/* em pausa o servidor recusa inputs: não deixar "gastar" um toque */}
      <main className={`flex flex-1 flex-col ${game?.paused ? 'pointer-events-none opacity-50' : ''}`}>
        {resolveView({ game, round, you, myTeam, teams, gameResult, identity, drain, batoteiroSecret, isHost })}
      </main>

      {isHost && <HostBar round={round} />}
    </div>
  );
}
