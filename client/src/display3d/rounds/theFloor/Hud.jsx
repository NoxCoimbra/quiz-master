import { Phase } from '../../../net/protocol';
import { useStore } from '../../../state/store';
import { useServerTimer } from '../../../hooks/useServerTimer';
import { ANSWER_LABELS, teamColor } from '../../../config';
import { t } from '../../../i18n';
import { THEME } from '../../theme';
import { Banner, PANEL, QuestionBar } from '../hud';

// O Território: barra em cima nas fases de mapa (escolha, apostas, resultado);
// painel à direita no duelo (relógios, pergunta, opções) e nas contas finais.
// As zonas livres batem certo com as `region` do index.js.

const ANSWER_BG = ['bg-answer-0', 'bg-answer-1', 'bg-answer-2', 'bg-answer-3'];
const CHIP = 'rounded-full border border-stage-line bg-stage-950/92 px-5 py-1.5 text-[clamp(0.95rem,0.7vw+0.5rem,1.45rem)] text-white';
const SIDE_PANEL = 'ml-auto flex h-full w-[40vw] flex-col justify-center gap-[1.6vh]';

const tilesLabel = (n) => t(`${n} ${n === 1 ? 'casa' : 'casas'}`, `${n} ${n === 1 ? 'tile' : 'tiles'}`);
const seconds = (ms) => (Math.max(0, ms) / 1000).toFixed(1);

// Barra do topo, marcada para as etiquetas do palco não passarem por baixo dela.
function TopBar(props) {
  return (
    <div data-tag-keepout="top">
      <QuestionBar {...props} />
    </div>
  );
}

function Dot({ color }) {
  return <span className="inline-block size-[0.8em] shrink-0 rounded-full border-2 border-white/80" style={{ backgroundColor: color }} />;
}

function Clock({ name, color, ms, deadline, active }) {
  const live = useServerTimer(active ? deadline : null);
  const value = active ? live : ms;
  return (
    <div
      className={`${PANEL} flex min-w-0 flex-1 flex-col items-center px-3 py-[1vh] transition-all duration-300 ${active ? '' : 'opacity-60'}`}
      style={{ borderColor: color, boxShadow: active ? `0 0 34px ${color}` : undefined }}
    >
      <div className="flex w-full items-center justify-center gap-2 text-[clamp(1rem,0.9vw+0.5rem,1.7rem)] font-bold text-white">
        <Dot color={color} />
        <span className="truncate">{name}</span>
      </div>
      <div className={`font-display text-[clamp(2.4rem,3.6vw+0.5rem,5.2rem)] leading-none tabular-nums ${active && value <= 5000 ? 'text-danger' : 'text-white'}`}>
        {seconds(value)}
      </div>
    </div>
  );
}

function DuelPanel({ round, colorOf }) {
  const { duel } = round.phaseData;
  const { item, last } = duel;
  const nameOf = (id) => (id === duel.challengerTeamId ? duel.challengerName : duel.defenderName);
  return (
    <div data-tag-keepout="panel" className={SIDE_PANEL}>
      <div className="flex gap-[1vw]">
        {[duel.challengerTeamId, duel.defenderTeamId].map((id) => (
          <Clock key={id} name={nameOf(id)} color={colorOf(id)} ms={duel.clocks[id]} deadline={round.deadline} active={id === duel.activeTeamId} />
        ))}
      </div>
      <div className={`${PANEL} flex flex-col gap-[1.2vh] px-[1.6vw] py-[1.8vh]`}>
        <div className="text-[clamp(0.8rem,0.5vw+0.5rem,1.15rem)] font-bold uppercase tracking-[0.2em] text-accent">
          {t(`Tema: ${duel.topic}`, `Topic: ${duel.topic}`)}
        </div>
        <h1 key={`${item.id}-${duel.itemNumber}`} className="font-display text-[clamp(1.7rem,2.3vw+0.7rem,3.6rem)] leading-[1.1] text-white animate-pop-in">
          {item.prompt}
        </h1>
        <div className="flex flex-col gap-[0.9vh]">
          {item.options.map((option, i) => (
            <div
              key={i}
              className={`flex items-center gap-4 rounded-2xl px-4 py-[0.9vh] text-[clamp(1.15rem,1.1vw+0.55rem,1.95rem)] font-bold ${ANSWER_BG[i]}`}
              style={{ color: THEME.answerText[i] }}
            >
              <span className="flex size-[1.9em] shrink-0 items-center justify-center rounded-xl bg-black/25 font-display">{ANSWER_LABELS[i]}</span>
              <span className="leading-tight">{option}</span>
            </div>
          ))}
        </div>
      </div>
      <div className="min-h-[5.5vh]">
        {last && (
          <div
            key={duel.itemNumber}
            className={`w-fit max-w-full rounded-full px-6 py-2 text-[clamp(1rem,0.9vw+0.5rem,1.6rem)] font-bold text-white animate-pop-in ${last.correct ? 'bg-success' : 'bg-danger'}`}
          >
            {last.correct
              ? t(`✓ ${nameOf(last.teamId)} acertou: ${last.correctText}`, `✓ ${nameOf(last.teamId)} got it: ${last.correctText}`)
              : t(`✗ ${nameOf(last.teamId)} errou (−${duel.wrongPenaltySec} s) — era ${last.correctText}`, `✗ ${nameOf(last.teamId)} missed (−${duel.wrongPenaltySec} s) — it was ${last.correctText}`)}
          </div>
        )}
      </div>
    </div>
  );
}

function FinalPanel({ data, teams, colorOf }) {
  return (
    <div data-tag-keepout="panel" className={SIDE_PANEL}>
      <div className={`${PANEL} flex flex-col gap-[1vh] px-[1.6vw] py-[2vh]`}>
        <div className="text-[clamp(0.8rem,0.5vw+0.5rem,1.15rem)] font-bold uppercase tracking-[0.2em] text-accent">
          {t(`+${data.tilePoints} por casa · maior território +${data.biggestBonus}`, `+${data.tilePoints} per tile · biggest territory +${data.biggestBonus}`)}
        </div>
        <h1 className="font-display text-[clamp(1.6rem,2vw+0.7rem,3.2rem)] leading-tight text-white">{t('Territórios finais', 'Final territories')}</h1>
        <div className="flex flex-col gap-[0.6vh]">
          {data.territory.map((row) => {
            const team = teams.find((other) => other.teamId === row.teamId);
            if (!team) return null;
            return (
              <div
                key={row.teamId}
                className={`flex items-center gap-3 rounded-xl bg-stage-900 px-4 py-[0.7vh] text-[clamp(1.05rem,1vw+0.5rem,1.8rem)] ${row.tiles === 0 ? 'opacity-50' : ''}`}
              >
                <Dot color={colorOf(row.teamId)} />
                <span className="min-w-0 flex-1 truncate font-bold text-white">
                  {team.name}
                  {row.biggest && <span className="ml-2 text-accent">★</span>}
                </span>
                <span className="shrink-0 text-white/65">{tilesLabel(row.tiles)}</span>
                <span className={`w-[4.2em] shrink-0 text-right ${row.delta > 0 ? 'font-display text-success' : 'text-white/30'}`}>{row.delta > 0 ? `+${row.delta}` : '—'}</span>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

export function TheFloorHud({ round }) {
  const teams = useStore((s) => s.teams);
  const answeredTeamIds = useStore((s) => s.answeredTeamIds);
  const data = round.phaseData || {};
  const colorOf = (id) => teamColor(teams.find((team) => team.teamId === id)?.colorId);
  const nameOf = (id) => teams.find((team) => team.teamId === id)?.name;
  const kicker = t(`Duelo ${data.duelNumber}/${data.maxDuels}`, `Duel ${data.duelNumber}/${data.maxDuels}`);
  const shell = 'flex h-full flex-col gap-[1.5vh] px-[3vw] py-[2.5vh]';

  if (round.phase === Phase.DUEL && data.duel) {
    return (
      <div className={shell}>
        <div data-tag-keepout="panel" className="absolute left-[3vw] top-[2.5vh] rounded-full border border-accent/60 bg-stage-950/92 px-5 py-1.5 text-[clamp(0.85rem,0.6vw+0.5rem,1.25rem)] font-bold uppercase tracking-[0.2em] text-accent">
          {kicker}
        </div>
        <DuelPanel round={round} colorOf={colorOf} />
      </div>
    );
  }

  if (round.phase === Phase.REVEAL && data.final) {
    return (
      <div className={shell}>
        <FinalPanel data={data} teams={teams} colorOf={colorOf} />
      </div>
    );
  }

  if (round.phase === Phase.REVEAL && data.result) {
    const { result } = data;
    const winners = (result.betWinners || []).map(nameOf).filter(Boolean);
    const anyBets = Object.keys(result.betOn || {}).length > 0;
    return (
      <div className={shell}>
        <TopBar
          kicker={t(`${kicker} · resultado`, `${kicker} · result`)}
          text={
            result.tilesWon > 0
              ? t(`${result.winnerName} conquista ${tilesLabel(result.tilesWon)} a ${result.loserName}!`, `${result.winnerName} takes ${tilesLabel(result.tilesWon)} from ${result.loserName}!`)
              : t(`${result.winnerName} ganha o duelo!`, `${result.winnerName} wins the duel!`)
          }
          round={round}
          showTimer={false}
        />
        <div data-tag-keepout="top" className="flex flex-wrap items-center gap-3">
          <Banner tone={winners.length ? 'success' : 'accent'}>
            {winners.length
              ? t(`Apostaram bem (+${result.betPoints}): ${winners.join(', ')}`, `Good bets (+${result.betPoints}): ${winners.join(', ')}`)
              : anyBets
                ? t('Ninguém acertou na aposta', 'Nobody won their bet')
                : t('Ninguém apostou', 'Nobody placed a bet')}
          </Banner>
          {result.newTopic && (
            <div className={CHIP}>
              {t(`Tema de ${result.winnerName} agora:`, `${result.winnerName}'s topic now:`)} <b className="text-accent">{result.newTopic}</b>
            </div>
          )}
        </div>
      </div>
    );
  }

  if (round.phase !== Phase.DUEL_PICK) return null;

  if (data.state === 'choose') {
    return (
      <div className={shell}>
        <TopBar
          kicker={t(`${kicker} · sorteio`, `${kicker} · the draw`)}
          text={t(`${data.challengerName} escolhe quem desafia`, `${data.challengerName} picks who to challenge`)}
          round={round}
        />
        <div data-tag-keepout="top" className="flex flex-wrap items-center gap-3">
          {(data.neighbours || []).map((n) => (
            <div key={n.teamId} className={`${CHIP} flex items-center gap-2`}>
              <Dot color={colorOf(n.teamId)} />
              <b>{n.name}</b>
              <span className="text-accent">{n.topic}</span>
              <span className="text-white/55">{tilesLabel(n.tiles)}</span>
            </div>
          ))}
        </div>
      </div>
    );
  }

  // as apostas chegam uma a uma (answeredTeamIds); bettorIds = as que já havia no início da fase
  const bettors = [...new Set([...(data.bettorIds || []), ...answeredTeamIds])].map(nameOf).filter(Boolean);
  return (
    <div className={shell}>
      <TopBar
        kicker={t(`${kicker} · joga-se no tema de ${data.defenderName}`, `${kicker} · played on ${data.defenderName}'s topic`)}
        text={t(`${data.challengerName} desafia ${data.defenderName}`, `${data.challengerName} challenges ${data.defenderName}`)}
        round={round}
      />
      <div data-tag-keepout="top" className="flex flex-wrap items-center gap-3">
        <Banner>{t(`Tema: ${data.topic}`, `Topic: ${data.topic}`)}</Banner>
        <div className={CHIP}>
          {bettors.length
            ? t(`Já apostaram: ${bettors.join(', ')}`, `Bets in: ${bettors.join(', ')}`)
            : t('Os outros apostam no vencedor — nos telemóveis', 'Everyone else: bet on the winner — on your phones')}
        </div>
      </div>
    </div>
  );
}
