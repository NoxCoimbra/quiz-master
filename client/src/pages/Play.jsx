import { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useStore, useGame, useRound, useYou, useMyTeam, useIsHost } from '../state/store';
import { Phase } from '../net/protocol';
import { useHello } from '../hooks/useHello';
import { useWakeLock } from '../hooks/useWakeLock';
import { ConnectionBanner } from '../ui/ConnectionBanner';
import { TeamAvatar } from '../ui/TeamAvatar';
import { ScoreCue } from '../play/ScoreCue';
import { ScoreNumber } from '../ui/ScoreNumber';
import { controlsFor, ROUND_VIEWS, SELF_MANAGED } from '../play/controls';
import { SaltoHeaderScore } from '../play/controls/SaltoControls';
import { usePause } from '../hooks/usePause';
import { PauseKey, PausedBanner } from '../show/PauseControls';
import { TeamSoundBar } from '../play/TeamSoundBar';
import { HostBar, HostRoundPicker } from '../play/HostControls';
import { TargetPicker } from '../play/controls/TargetPicker';
import { BatoteiroVote } from '../play/controls/BatoteiroControls';
import { StakePicker } from '../play/controls/StakePicker';
import { WheelSpinButton } from '../play/controls/WheelSpinButton';
import { DartThrowButton } from '../play/controls/DartThrowButton';
import {
  WaitingScreen,
  CountdownScreen,
  SpectatorScreen,
  LockedInScreen,
  RevealScreen,
  CategoryPicker,
  StandingScreen,
  ResultScreen,
  EliminatedScreen,
} from '../play/screens';
import { ROUND_META, teamColor } from '../config';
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
  const teamOf = (id) => teams.find((team) => team.teamId === id);
  if (gameResult) return <ResultScreen gameResult={gameResult} myTeamId={identity?.teamId} />;
  if (!game || game.phase === 'lobby') {
    // o anfitrião arranca o jogo do telemóvel — sem página de admin
    if (isHost) return <HostRoundPicker title={t('Escolhe a primeira ronda', 'Choose the first round')} />;
    return <WaitingScreen title={t('Estão dentro!', "You're in!")} subtitle={t('Olha para a TV — o jogo vai começar', 'Look at the TV — the game is about to start')} mood="win" />;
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
      return <WaitingScreen title={t('Nova ronda!', 'New round!')} subtitle={t('Regras na TV — preparem-se', 'Rules on the TV — get ready')} mood="wait" badge={ROUND_META[round.roundType]?.icon || '🎲'} />;

    case Phase.COUNTDOWN:
      return <CountdownScreen deadline={round.deadline} seconds={round.phaseData?.seconds} />;

    case Phase.CATEGORY_PICK: {
      const { chooserTeamId, chooserName, options, chosen } = round.phaseData || {};
      if (chosen) return <WaitingScreen title={t('Categoria escolhida!', 'Category picked!')} subtitle={chosen} tone="accent" team={teamOf(chooserTeamId)} />;
      if (chooserTeamId === identity?.teamId && options) {
        return <CategoryPicker options={options} deadline={round.deadline} totalMs={round.durationMs} />;
      }
      return <SpectatorScreen team={teamOf(chooserTeamId)} title={t(`${chooserName || 'Alguém'} está a escolher…`, `${chooserName || 'Someone'} is choosing…`)} subtitle={t('A categoria vem aí', 'The category is coming')} />;
    }

    case Phase.WHEEL:
      return <WheelSpinButton round={round} />;

    case Phase.DART: {
      const isThrower = you?.isThrower || round.phaseData?.throwerTeamId === identity?.teamId;
      if (isThrower) return <DartThrowButton round={round} />;
      const throwerName = round.phaseData?.throwerName;
      return (
        <SpectatorScreen
          team={teamOf(round.phaseData?.throwerTeamId)}
          badge="🎯"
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
        return <LockedInScreen deadline={round.deadline} totalMs={round.durationMs} exclude={[round.phaseData?.describerTeamId, ...(drain?.eliminatedAll || [])]} />;
      }
      // reflexo: o botão é sempre o mesmo — não remonta por pergunta
      const key = round.roundType === 'reflex' ? 'reflex' : `${round.roundType}-${round.questionNumber}`;
      return <Controls key={key} round={round} you={you} myTeam={myTeam} />;
    }

    case Phase.REVEAL:
      return <RevealScreen reveal={round.phaseData} myTeamId={identity?.teamId} />;

    case Phase.STEAL_PICK: {
      const { thiefName, thiefTeamId, done, amount, candidates = [] } = round.phaseData || {};
      if (done) {
        if (done.reason === 'sem_pontos') {
          return <WaitingScreen title={t('Não há nada para roubar', 'Nothing to steal')} subtitle={t('Mais ninguém tem pontos', 'Nobody else has any points')} tone="muted" />;
        }
        if (done.skipped) {
          return <WaitingScreen title={t('Ninguém foi roubado', 'Nobody got robbed')} subtitle={t('O ladrão adormeceu', 'The thief fell asleep')} tone="muted" />;
        }
        const thief = teamOf(done.thiefId)?.name || thiefName;
        const victim = teamOf(done.victimId)?.name || '';
        if (done.victimId === identity?.teamId) {
          return <WaitingScreen title={t(`Roubaram-te ${done.amount} pontos!`, `You were robbed of ${done.amount} points!`)} subtitle={t(`Foi ${thief}`, `It was ${thief}`)} tone="danger" badge="🥷" haptic="wrong" animate="animate-shake" />;
        }
        if (done.thiefId === identity?.teamId) {
          return <WaitingScreen title={t(`Roubaste ${done.amount} pontos!`, `You stole ${done.amount} points!`)} subtitle={t(`Pobre ${victim}…`, `Poor ${victim}…`)} tone="success" badge="🥷" confetti haptic="correct" />;
        }
        return <WaitingScreen title={t('Roubo consumado', 'Steal complete')} subtitle={t(`${thief} roubou ${done.amount} a ${victim}`, `${thief} stole ${done.amount} from ${victim}`)} team={teamOf(done.thiefId)} mood="wait" badge="🥷" />;
      }
      if (you?.canSteal || thiefTeamId === identity?.teamId) {
        return (
          <TargetPicker
            kind="victim"
            title={t(`Rouba ${amount} pontos!`, `Steal ${amount} points!`)}
            subtitle={t('Escolhe a vítima', 'Pick your victim')}
            deadline={round.deadline}
            totalMs={round.durationMs}
            excludeTeamIds={teams.filter((team) => !candidates.some((c) => c.teamId === team.teamId)).map((team) => team.teamId)}
          />
        );
      }
      return (
        <SpectatorScreen
          team={teamOf(thiefTeamId)}
          badge="🥷"
          title={t(`${thiefName || 'O ladrão'} está a escolher…`, `${thiefName || 'The thief'} is choosing…`)}
          subtitle={t('Rezem para não serem vocês', "Pray it isn't you")}
        />
      );
    }

    case Phase.VOTE: {
      const done = round.phaseData?.done;
      if (done) {
        if (done.aborted) {
          return <WaitingScreen title={t('O batoteiro saiu do jogo', 'The cheater left the game')} subtitle={t('Sem caça nesta pergunta', 'No hunt on this question')} tone="muted" />;
        }
        if (done.batoteiroId === identity?.teamId) {
          const caught = done.caughtBy?.length > 0;
          return (
            <WaitingScreen
              tone={caught ? 'danger' : 'success'}
              badge="🕵️"
              confetti={!caught}
              haptic={caught ? 'wrong' : 'correct'}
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
            team={teamOf(done.batoteiroId)}
            tone={caughtIt ? 'success' : 'muted'}
            mood={caughtIt ? 'lose' : 'win'}
            badge={caughtIt ? undefined : '🕵️'}
            confetti={caughtIt}
            haptic={caughtIt ? 'correct' : undefined}
            title={caughtIt ? t('Apanhaste o batoteiro', 'You caught the cheater') : t('Escapou-te', 'They got away')}
            subtitle={t(`Era ${done.batoteiroName}`, `It was ${done.batoteiroName}`)}
          />
        );
      }
      // o batoteiro não vota — só assiste à caça a si próprio
      if (batoteiroSecret || you?.amBatoteiro) {
        return (
          <WaitingScreen
            mood="wait"
            badge="🕵️"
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
        return <WaitingScreen tone="danger" mood="wait" badge="💣" haptic="yourTurn" title={t('Caiu-te no colo!', 'It landed in your lap!')} subtitle={t('Prepara-te para a próxima pergunta…', 'Get ready for the next question…')} />;
      }
      return (
        <WaitingScreen
          team={teamOf(toId)}
          mood="wait"
          badge="💣"
          title={t('Certa!', 'Correct!')}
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
  const pause = usePause();

  // sem identidade (ou identidade morta) → voltar ao registo
  useEffect(() => {
    if (!identity && connection === 'online') navigate('/join', { replace: true });
  }, [identity, connection, navigate]);

  // vindo do registo a página ainda está rolada para baixo
  useEffect(() => window.scrollTo(0, 0), []);

  if (!identity) return null;

  return (
    // viewport-fit=cover está ligado no index.html: sem estes insets o notch/
    // barra do iPhone tapa o cabeçalho e os botões de resposta
    <div className="app flex min-h-dvh flex-col pb-[env(safe-area-inset-bottom)] pl-[env(safe-area-inset-left)] pr-[env(safe-area-inset-right)] pt-[env(safe-area-inset-top)]">
      <ConnectionBanner />
      {/* genérico entre fases — mas não a tapar uma pergunta: aí contam os segundos */}
      {![Phase.QUESTION, Phase.DUEL].includes(round?.phase) && (
        <div key={gameResult ? 'fim' : `${game?.phase}-${round?.roundType}-${round?.phase}`} className="wipe" aria-hidden="true" />
      )}

      {myTeam && (
        <header className="wood relative z-20 flex items-center gap-3 border-b-[5px] px-3 py-2 shadow-lg short:py-1" style={{ borderColor: teamColor(myTeam.colorId) }}>
          <TeamAvatar team={myTeam} size="md" />
          <div className="min-w-0 flex-1">
            <div className="line-clamp-2 font-display text-base leading-tight [overflow-wrap:anywhere] sm:text-lg text-cream [text-shadow:0_2px_0_rgb(0_0_0/0.35)]">{myTeam.name}</div>
            {round && (
              <div className="truncate text-sm font-bold text-cream/90">
                {round.phaseData?.name || ''}
              </div>
            )}
          </div>
          <div className="screen relative flex shrink-0 items-baseline gap-1.5 rounded-xl border-2 border-cream/70 px-3 py-1">
            {round?.roundType === 'salto' && round.phase === Phase.REVEAL ? (
              <SaltoHeaderScore round={round} team={myTeam} className="font-display text-2xl leading-none text-accent" />
            ) : (
              <ScoreNumber value={myTeam.score} className="font-display text-2xl leading-none text-accent" />
            )}
            <span className="text-xs font-bold text-cream/85">{t('pts', 'pts')}</span>
            <ScoreCue teamId={myTeam.teamId} />
          </div>
          <PauseKey pause={pause} />
        </header>
      )}

      <PausedBanner pause={pause} />

      {/* em pausa o servidor recusa inputs: não deixar "gastar" um toque */}
      <main className={`flex flex-1 flex-col ${game?.paused ? 'pointer-events-none opacity-50' : ''}`}>
        {game?.phase === 'lobby' && <TeamSoundBar />}
        {resolveView({ game, round, you, myTeam, teams, gameResult, identity, drain, batoteiroSecret, isHost })}
      </main>

      {isHost && <HostBar round={round} />}
    </div>
  );
}
