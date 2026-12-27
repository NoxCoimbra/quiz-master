import { useEffect, useState } from 'react';
import { Phase } from '../../net/protocol';
import { sendAnswer, sendPick } from '../../net/socket';
import { useStore } from '../../state/store';
import { useServerTimer } from '../../hooks/useServerTimer';
import { haptics } from '../../lib/haptics';
import { teamColor } from '../../config';
import { AnswerButton } from '../../ui/AnswerButton';
import { TimerRing } from '../../ui/TimerRing';
import { PhoneScreen } from '../screens';
import { t } from '../../i18n';

const tilesLabel = (n) => t(`${n} ${n === 1 ? 'casa' : 'casas'}`, `${n} ${n === 1 ? 'tile' : 'tiles'}`);
const seconds = (ms) => (Math.max(0, ms) / 1000).toFixed(1);

// Relógio de um duelista. Só o de quem tem a vez corre (pelo prazo do servidor).
function Clock({ name, color, ms, deadline, running, mine }) {
  const live = useServerTimer(running ? deadline : null);
  const value = running ? live : ms;
  return (
    <div
      className={`flex min-w-0 flex-1 flex-col items-center rounded-2xl border-4 px-2 py-2 transition-opacity ${running ? 'bg-stage-800' : 'bg-stage-900 opacity-60'}`}
      style={{ borderColor: color }}
    >
      <div className="w-full truncate text-center text-xs font-bold uppercase tracking-widest text-white/60">
        {mine ? t('Tu', 'You') : name}
      </div>
      <div className={`font-display text-3xl tabular-nums ${running && value <= 5000 ? 'text-danger' : 'text-white'}`}>{seconds(value)}</div>
    </div>
  );
}

// Botão grande na cor de uma equipa (escolher o vizinho, apostar).
function TeamButton({ team, title, subtitle, onClick }) {
  return (
    <button
      onClick={onClick}
      className="flex min-h-20 w-full flex-col items-start justify-center rounded-2xl px-5 py-3 text-left text-white shadow-lg transition-transform active:scale-95"
      style={{ backgroundColor: teamColor(team?.colorId) }}
    >
      <span className="font-display text-xl leading-tight [text-shadow:0_2px_4px_rgba(0,0,0,0.45)]">{title}</span>
      {subtitle && <span className="text-sm font-bold text-white/90 [text-shadow:0_1px_3px_rgba(0,0,0,0.45)]">{subtitle}</span>}
    </button>
  );
}

function Duel({ round, myId, teamOf, myBet }) {
  const { duel } = round.phaseData;
  const { challengerTeamId, defenderTeamId, activeTeamId, item, last } = duel;
  const inDuel = myId === challengerTeamId || myId === defenderTeamId;
  const isActive = myId === activeTeamId;
  const nameOf = (id) => (id === challengerTeamId ? duel.challengerName : duel.defenderName);

  // vibra quando a vez chega e quando a minha última resposta foi julgada
  useEffect(() => {
    if (!inDuel) return;
    if (last?.teamId === myId) (last.correct ? haptics.correct : haptics.wrong)();
    else if (isActive) haptics.yourTurn();
  }, [item.id, inDuel, isActive, last, myId]);

  if (!inDuel) {
    return (
      <PhoneScreen
        title={t('Duelo em curso — olha para a TV', 'Duel in progress — watch the TV')}
        subtitle={myBet ? t(`Apostaste em ${nameOf(myBet)}`, `You bet on ${nameOf(myBet)}`) : t('Não apostaste neste duelo', "You didn't bet on this duel")}
        tone={myBet ? 'accent' : 'muted'}
      />
    );
  }

  const clocks = (
    <div className="flex gap-3">
      {[challengerTeamId, defenderTeamId].map((id) => (
        <Clock
          key={id}
          name={nameOf(id)}
          color={teamColor(teamOf(id)?.colorId)}
          ms={duel.clocks[id]}
          deadline={round.deadline}
          running={id === activeTeamId}
          mine={id === myId}
        />
      ))}
    </div>
  );
  const mineLast = last && last.teamId === myId ? last : null;

  if (!isActive) {
    return (
      <div className="flex flex-1 flex-col justify-center gap-6 p-6 animate-scene-in">
        {clocks}
        <div className="text-center">
          {mineLast?.correct && <div className="font-display text-3xl text-success animate-pop-in">{t('Certo!', 'Correct!')}</div>}
          <h2 className="font-display text-2xl text-white">{t(`Vez de ${nameOf(activeTeamId)}`, `${nameOf(activeTeamId)}'s turn`)}</h2>
          <p className="text-white/60">{t('O teu relógio está parado', 'Your clock is stopped')}</p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-1 flex-col justify-center gap-3 p-5">
      {clocks}
      <div className="min-h-6 text-center text-sm font-bold">
        {mineLast && !mineLast.correct ? (
          <span className="text-danger">{t(`Errado — era ${mineLast.correctText}`, `Wrong — it was ${mineLast.correctText}`)}</span>
        ) : (
          <span className="uppercase tracking-widest text-white/40">{duel.topic}</span>
        )}
      </div>
      <h2 key={item.id} className="text-center font-display text-3xl leading-tight text-accent animate-pop-in">{item.prompt}</h2>
      <div key={`o-${item.id}-${duel.itemNumber}`} className="flex flex-col gap-2.5">
        {item.options.map((option, i) => (
          <AnswerButton
            key={option}
            index={i}
            label={option}
            size="md"
            onClick={() => {
              haptics.lockIn();
              sendAnswer(i);
            }}
          />
        ))}
      </div>
    </div>
  );
}

function Result({ data, myId }) {
  const { result } = data;
  const won = myId === result.winnerTeamId;
  const lost = myId === result.loserTeamId;
  const betOn = result.betOn?.[myId];
  const wonBet = result.betWinners?.includes(myId);

  useEffect(() => {
    if (won || wonBet) haptics.correct();
    else if (lost || betOn) haptics.wrong();
  }, [won, lost, wonBet, betOn]);

  if (won) {
    return (
      <PhoneScreen
        title={result.tilesWon > 0 ? t(`Conquistaste ${tilesLabel(result.tilesWon)}!`, `You conquered ${tilesLabel(result.tilesWon)}!`) : t('Ganhaste o duelo!', 'You won the duel!')}
        subtitle={result.newTopic ? t(`O teu tema agora: ${result.newTopic}`, `Your topic now: ${result.newTopic}`) : null}
        tone="success"
        animate="animate-pop-in"
      />
    );
  }
  if (lost) {
    return (
      <PhoneScreen
        title={t('Perdeste o território', 'You lost your territory')}
        subtitle={t(`${result.winnerName} ficou com tudo — mas ainda podes apostar nos duelos`, `${result.winnerName} took it all — but you can still bet on duels`)}
        tone="danger"
        animate="animate-shake"
      />
    );
  }
  if (!betOn) {
    return <PhoneScreen title={t(`${result.winnerName} ganhou o duelo`, `${result.winnerName} won the duel`)} subtitle={t('Não apostaste', "You didn't bet")} tone="muted" />;
  }
  return wonBet ? (
    <PhoneScreen title={t('Aposta certa!', 'Good bet!')} subtitle={t(`${result.winnerName} ganhou o duelo`, `${result.winnerName} won the duel`)} tone="success" animate="animate-pop-in">
      <div className="font-display text-4xl text-success">+{result.betPoints}</div>
    </PhoneScreen>
  ) : (
    <PhoneScreen title={t('Aposta falhada', 'Bet lost')} subtitle={t(`Ganhou ${result.winnerName}`, `${result.winnerName} won`)} tone="danger" />
  );
}

function Final({ data, myId }) {
  const mine = data.territory?.find((row) => row.teamId === myId);
  if (!mine || mine.tiles === 0) {
    return <PhoneScreen title={t('Ficaste sem território', 'You ended with no territory')} subtitle={t('Olha para a TV', 'Look at the TV')} tone="muted" />;
  }
  return (
    <PhoneScreen
      title={t(`O teu território: ${tilesLabel(mine.tiles)}`, `Your territory: ${tilesLabel(mine.tiles)}`)}
      subtitle={mine.biggest ? t(`Maior território: +${data.biggestBonus} de bónus`, `Biggest territory: +${data.biggestBonus} bonus`) : null}
      tone="success"
      animate="animate-pop-in"
    >
      <div className="font-display text-4xl text-success">+{mine.delta}</div>
    </PhoneScreen>
  );
}

// O Território no telemóvel. Os papéis (desafiador, duelista, quem tem a vez)
// vêm sempre do phaseData + o meu teamId; a única memória local é em quem apostei.
export function TheFloorControls({ round, you, teams = [], myId }) {
  const data = round.phaseData || {};
  const [localBet, setLocalBet] = useState(null); // { duelNumber, teamId }
  // quem apostou: chega aposta a aposta (answeredTeamIds); bettorIds = as do início da fase
  const answeredTeamIds = useStore((s) => s.answeredTeamIds);
  const hasBet = (data.bettorIds || []).includes(myId) || answeredTeamIds.includes(myId);
  const teamOf = (id) => teams.find((team) => team.teamId === id);
  const myTiles = (data.grid?.tiles || []).filter((owner) => owner === myId).length;
  // sem memória local (página recarregada a meio): vale o `you` do resync, mas
  // só se o servidor confirma que apostei NESTE duelo — o `you` não refresca por fase
  const duelists = data.duel ? [data.duel.challengerTeamId, data.duel.defenderTeamId] : [data.challengerTeamId, data.defenderTeamId];
  const synced = hasBet && duelists.includes(you?.bet) ? you.bet : null;
  const myBet = localBet?.duelNumber === data.duelNumber ? localBet.teamId : synced;

  if (round.phase === Phase.REVEAL) return data.final ? <Final data={data} myId={myId} /> : data.result ? <Result data={data} myId={myId} /> : null;
  if (round.phase === Phase.DUEL) return data.duel ? <Duel round={round} myId={myId} teamOf={teamOf} myBet={myBet} /> : null;
  if (round.phase !== Phase.DUEL_PICK) return null;

  const { challengerTeamId, challengerName, defenderTeamId, defenderName, neighbours = [] } = data;

  if (data.state === 'choose') {
    if (myId !== challengerTeamId) {
      return (
        <PhoneScreen
          title={t(`${challengerName} está a escolher quem desafia`, `${challengerName} is choosing who to challenge`)}
          subtitle={
            myTiles > 0
              ? t(`O teu território: ${tilesLabel(myTiles)} · ${data.topics?.[myId] || ''}`, `Your territory: ${tilesLabel(myTiles)} · ${data.topics?.[myId] || ''}`)
              : t('Já não tens território, mas vais poder apostar', 'You have no territory left, but you will get to bet')
          }
        />
      );
    }
    return (
      <div className="flex flex-1 flex-col justify-center gap-4 p-6 animate-scene-in">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-xl text-accent">{t('Quem desafias?', 'Who do you challenge?')}</h2>
            <p className="text-sm text-white/60">{t('Joga-se no tema DELES', 'You play on THEIR topic')}</p>
          </div>
          {round.deadline && <TimerRing deadline={round.deadline} totalMs={round.durationMs} size={56} />}
        </div>
        <div className="flex flex-col gap-3">
          {neighbours.map((n) => (
            <TeamButton
              key={n.teamId}
              team={teamOf(n.teamId)}
              title={n.name}
              subtitle={`${n.topic} · ${tilesLabel(n.tiles)}`}
              onClick={() => {
                haptics.lockIn();
                sendPick('challenge', n.teamId);
              }}
            />
          ))}
        </div>
      </div>
    );
  }

  // matchup: os duelistas preparam-se, os outros apostam
  if (myId === challengerTeamId || myId === defenderTeamId) {
    const starts = myId === challengerTeamId;
    return (
      <PhoneScreen
        title={t(`Duelo! Tema: ${data.topic}`, `Duel! Topic: ${data.topic}`)}
        subtitle={starts ? t(`Contra ${defenderName} — começas tu`, `Against ${defenderName} — you go first`) : t(`Contra ${challengerName} — começa ${challengerName}`, `Against ${challengerName} — ${challengerName} goes first`)}
        tone="accent"
        animate="animate-pop-in"
      >
        {round.deadline && <TimerRing deadline={round.deadline} totalMs={round.durationMs} size={72} />}
      </PhoneScreen>
    );
  }
  if (myBet) {
    const name = myBet === challengerTeamId ? challengerName : defenderName;
    const registered = hasBet;
    return (
      <PhoneScreen
        title={t(`Apostaste em ${name}`, `You bet on ${name}`)}
        subtitle={registered ? t('Aposta registada — o duelo vai começar', 'Bet locked in — the duel is about to start') : t('A registar…', 'Locking in…')}
        tone="success"
        animate="animate-pop-in"
      />
    );
  }
  return (
    <div className="flex flex-1 flex-col justify-center gap-4 p-6 animate-scene-in">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-xl text-accent">{t('Quem ganha o duelo?', 'Who wins the duel?')}</h2>
          <p className="text-sm text-white/60">{t(`Tema: ${data.topic}`, `Topic: ${data.topic}`)}</p>
        </div>
        {round.deadline && <TimerRing deadline={round.deadline} totalMs={round.durationMs} size={56} />}
      </div>
      {[
        [challengerTeamId, challengerName, t('desafia', 'challenger')],
        [defenderTeamId, defenderName, t('defende o seu tema', 'defends their topic')],
      ].map(([id, name, role]) => (
        <TeamButton
          key={id}
          team={teamOf(id)}
          title={name}
          subtitle={role}
          onClick={() => {
            haptics.lockIn();
            setLocalBet({ duelNumber: data.duelNumber, teamId: id });
            sendPick('bet', id);
          }}
        />
      ))}
    </div>
  );
}
