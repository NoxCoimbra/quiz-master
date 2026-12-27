import { Phase } from '../../net/protocol';
import { useStore } from '../../state/store';
import { useServerTimer } from '../../hooks/useServerTimer';
import { ANSWER_LABELS, teamColor } from '../../config';
import { t } from '../../i18n';
import { StageShell, SceneHeader } from '../StageShell';
import { TimerRing } from '../../ui/TimerRing';
import { TeamAvatar } from '../../ui/TeamAvatar';

// O Território (TV clássica): o mapa em grelha nas cores das equipas; no duelo,
// os dois relógios lado a lado com a pergunta ao meio.

const ANSWER_BG = ['bg-answer-0', 'bg-answer-1', 'bg-answer-2', 'bg-answer-3'];
const EMPTY = '#1b2430'; // casa sem dono (equipa removida)
const KEYFRAMES = `
@keyframes tf-pulse { 0%, 100% { filter: brightness(1); transform: scale(1); } 50% { filter: brightness(1.35); transform: scale(1.04); } }
@keyframes tf-conquer {
  0% { background-color: var(--tf-from); transform: rotateY(0deg); }
  49% { background-color: var(--tf-from); transform: rotateY(90deg); }
  51% { background-color: var(--tf-to); transform: rotateY(90deg); }
  100% { background-color: var(--tf-to); transform: rotateY(0deg); }
}`;

const tilesLabel = (n) => t(`${n} ${n === 1 ? 'casa' : 'casas'}`, `${n} ${n === 1 ? 'tile' : 'tiles'}`);
const seconds = (ms) => (Math.max(0, ms) / 1000).toFixed(1);

// Onde pôr a etiqueta de cada território: no centro da casa mais próxima do
// centróide (empate → a de baixo), para nunca cair em cima de uma fronteira.
function labelSpots(grid) {
  const spots = {};
  const byTeam = {};
  grid.tiles.forEach((owner, i) => {
    if (owner) (byTeam[owner] ||= []).push({ x: (i % grid.cols) + 0.5, y: Math.floor(i / grid.cols) + 0.5 });
  });
  for (const [teamId, cells] of Object.entries(byTeam)) {
    const cx = cells.reduce((sum, cell) => sum + cell.x, 0) / cells.length;
    const cy = cells.reduce((sum, cell) => sum + cell.y, 0) / cells.length;
    const score = (cell) => Math.hypot(cell.x - cx, cell.y - cy) - cell.y * 0.001;
    spots[teamId] = [...cells].sort((p, q) => score(p) - score(q))[0];
  }
  return spots;
}

// highlight: { pulse: [teamId], ring: [teamId], show: [teamId], dimOthers } · conquest: { tiles, fromColor }
function Board({ grid, topics, teams, highlight = {}, conquest = null, mini = false }) {
  const teamOf = (id) => teams.find((team) => team.teamId === id);
  const colorOf = (id) => (id && teamOf(id) ? teamColor(teamOf(id).colorId) : EMPTY);
  const spots = labelSpots(grid);
  const lit = [...(highlight.pulse || []), ...(highlight.ring || []), ...(highlight.show || [])];

  return (
    <div
      className={`relative shrink-0 ${mini ? 'w-[min(20vw,30vh)]' : 'w-[min(54vw,96vh)]'}`}
      style={{ aspectRatio: `${grid.cols * 1.6} / ${grid.rows}`, perspective: '900px' }}
    >
      <div className={`grid size-full ${mini ? 'gap-0.5' : 'gap-1.5'}`} style={{ gridTemplateColumns: `repeat(${grid.cols}, 1fr)`, gridTemplateRows: `repeat(${grid.rows}, 1fr)` }}>
        {grid.tiles.map((owner, i) => {
          const order = conquest ? conquest.tiles.indexOf(i) : -1;
          const style = { backgroundColor: colorOf(owner) };
          if (order >= 0) {
            Object.assign(style, {
              '--tf-from': conquest.fromColor,
              '--tf-to': colorOf(owner),
              animation: `tf-conquer 0.7s ease-in-out ${0.8 + order * 0.35}s both`,
            });
          } else if (highlight.pulse?.includes(owner)) {
            style.animation = 'tf-pulse 1.1s ease-in-out infinite';
          }
          const dim = highlight.dimOthers && owner && !lit.includes(owner);
          return (
            <div
              key={i}
              className={`${mini ? 'rounded-sm' : 'rounded-xl'} transition-opacity duration-500 ${dim ? 'opacity-30' : ''} ${
                highlight.ring?.includes(owner) ? 'outline-4 -outline-offset-4 outline-white' : ''
              } ${owner ? '' : 'border-2 border-dashed border-white/10'}`}
              style={style}
            />
          );
        })}
      </div>
      {!mini &&
        Object.entries(spots).map(([teamId, spot]) => {
          const team = teamOf(teamId);
          if (!team) return null;
          const dim = highlight.dimOthers && !lit.includes(teamId);
          return (
            <div
              key={teamId}
              className={`pointer-events-none absolute flex w-[23%] -translate-x-1/2 -translate-y-1/2 flex-col items-center rounded-xl bg-stage-950/80 px-2 py-1 text-center transition-all duration-700 ${dim ? 'opacity-40' : ''}`}
              style={{ left: `${(spot.x / grid.cols) * 100}%`, top: `${(spot.y / grid.rows) * 100}%` }}
            >
              <div className="w-full truncate font-display text-[clamp(0.85rem,1vw+0.3rem,1.5rem)] leading-tight text-white">{team.name}</div>
              <div className="w-full truncate text-[clamp(0.65rem,0.6vw+0.3rem,1rem)] font-bold leading-tight text-accent">{topics[teamId]}</div>
            </div>
          );
        })}
    </div>
  );
}

function TeamChip({ team, children }) {
  if (!team) return null;
  return (
    <div className="flex items-center gap-2 rounded-full border-2 border-stage-line bg-stage-900/80 py-1 pl-1 pr-4">
      <TeamAvatar team={team} size="sm" />
      <span className="max-w-44 truncate font-bold">{team.name}</span>
      {children}
    </div>
  );
}

function Side({ children }) {
  return <div className="flex min-w-0 flex-1 flex-col items-center justify-center gap-5 text-center">{children}</div>;
}

// Um duelista com o seu relógio. Só corre o de quem tem a vez.
function Duelist({ team, name, role, ms, deadline, active }) {
  const live = useServerTimer(active ? deadline : null);
  const value = active ? live : ms;
  const color = teamColor(team?.colorId);
  return (
    <div
      className={`flex w-[22%] shrink-0 flex-col items-center gap-3 rounded-3xl border-[6px] bg-stage-900/80 px-4 py-6 transition-all duration-300 ${active ? '' : 'opacity-55'}`}
      style={{ borderColor: color, boxShadow: active ? `0 0 50px ${color}` : 'none' }}
    >
      {team && <TeamAvatar team={team} size="lg" />}
      <div className="w-full truncate text-center font-display text-3xl text-white">{name}</div>
      <div className="text-sm font-bold uppercase tracking-widest text-white/50">{role}</div>
      <div className={`font-display text-[clamp(3rem,6vw,7rem)] leading-none tabular-nums ${active && value <= 5000 ? 'text-danger' : 'text-white'}`}>{seconds(value)}</div>
      <div className={`rounded-full px-4 py-1 text-sm font-black uppercase tracking-widest ${active ? 'bg-accent text-stage-950' : 'text-transparent'}`}>
        {t('A responder', 'Answering')}
      </div>
    </div>
  );
}

function DuelView({ round, teams }) {
  const { duel } = round.phaseData;
  const teamOf = (id) => teams.find((team) => team.teamId === id);
  const nameOf = (id) => (id === duel.challengerTeamId ? duel.challengerName : duel.defenderName);
  const { item, last } = duel;
  const side = (id, role) => (
    <Duelist team={teamOf(id)} name={nameOf(id)} role={role} ms={duel.clocks[id]} deadline={round.deadline} active={id === duel.activeTeamId} />
  );
  return (
    <div className="flex w-full items-center justify-center gap-8 px-8 py-6">
      {side(duel.challengerTeamId, t('desafia', 'challenger'))}
      <div className="flex min-w-0 flex-1 flex-col items-center gap-5">
        <div className="text-lg font-bold uppercase tracking-[0.2em] text-accent">{duel.topic}</div>
        <h1 key={`${item.id}-${duel.itemNumber}`} className="text-center font-display text-[clamp(2.2rem,4.4vw,5rem)] leading-tight text-white animate-pop-in">
          {item.prompt}
        </h1>
        <div className="grid w-full grid-cols-2 gap-4">
          {item.options.map((option, i) => (
            <div key={i} className={`flex min-h-20 items-center gap-4 rounded-2xl px-5 py-3 text-2xl font-bold text-white shadow-lg ${ANSWER_BG[i]}`}>
              <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-black/25 font-display">{ANSWER_LABELS[i]}</span>
              <span className="leading-tight">{option}</span>
            </div>
          ))}
        </div>
        <div className="min-h-12">
          {last && (
            <div
              key={duel.itemNumber}
              className={`rounded-full px-6 py-2 text-xl font-bold text-white animate-pop-in ${last.correct ? 'bg-success' : 'bg-danger'}`}
            >
              {last.correct
                ? t(`✓ ${nameOf(last.teamId)} acertou: ${last.correctText}`, `✓ ${nameOf(last.teamId)} got it: ${last.correctText}`)
                : t(`✗ ${nameOf(last.teamId)} errou (−${duel.wrongPenaltySec} s) — era ${last.correctText}`, `✗ ${nameOf(last.teamId)} missed (−${duel.wrongPenaltySec} s) — it was ${last.correctText}`)}
            </div>
          )}
        </div>
      </div>
      {side(duel.defenderTeamId, t('defende', 'defender'))}
    </div>
  );
}

export function TheFloorScene({ round }) {
  const teams = useStore((s) => s.teams);
  const answeredTeamIds = useStore((s) => s.answeredTeamIds);
  const data = round.phaseData || {};
  const { grid, topics = {} } = data;
  const teamOf = (id) => teams.find((team) => team.teamId === id);
  if (!grid) return null;

  const isPick = round.phase === Phase.DUEL_PICK;
  const isDuel = round.phase === Phase.DUEL && data.duel;
  const result = round.phase === Phase.REVEAL && !data.final ? data.result : null;
  const isFinal = round.phase === Phase.REVEAL && data.final;

  let label = t(`O Território · duelo ${data.duelNumber}/${data.maxDuels}`, `The Territory · duel ${data.duelNumber}/${data.maxDuels}`);
  if (isFinal) label = t('O Território · contas finais', 'The Territory · final count');
  const header = (
    <SceneHeader label={label} right={isPick && round.deadline ? <TimerRing deadline={round.deadline} totalMs={round.durationMs} size={92} /> : null} />
  );

  if (isDuel) {
    return (
      <StageShell header={header}>
        <style>{KEYFRAMES}</style>
        <DuelView round={round} teams={teams} />
        <Board grid={grid} topics={topics} teams={teams} mini highlight={{ ring: [data.duel.activeTeamId], show: [data.duel.challengerTeamId, data.duel.defenderTeamId], dimOthers: true }} />
      </StageShell>
    );
  }

  let highlight = {};
  let conquest = null;
  let side = null;

  if (isPick && data.state === 'choose') {
    highlight = { pulse: [data.challengerTeamId], ring: data.neighbours.map((n) => n.teamId), dimOthers: true };
    side = (
      <Side>
        <div className="text-lg font-bold uppercase tracking-[0.2em] text-white/50">{t('Sorteio', 'The draw')}</div>
        <h1 className="font-display text-[clamp(2rem,3.4vw,4rem)] leading-tight text-white animate-pop-in">
          {t(`${data.challengerName} escolhe quem desafia`, `${data.challengerName} picks who to challenge`)}
        </h1>
        <div className="flex w-full max-w-md flex-col gap-2">
          {data.neighbours.map((n) => (
            <div key={n.teamId} className="flex items-center gap-3 rounded-2xl border-l-8 bg-stage-900/80 px-4 py-2 text-left" style={{ borderColor: teamColor(teamOf(n.teamId)?.colorId) }}>
              <div className="min-w-0 flex-1">
                <div className="truncate text-xl font-bold text-white">{n.name}</div>
                <div className="truncate text-accent">{n.topic}</div>
              </div>
              <div className="shrink-0 text-white/60">{tilesLabel(n.tiles)}</div>
            </div>
          ))}
        </div>
      </Side>
    );
  } else if (isPick) {
    // as apostas chegam uma a uma (answeredTeamIds); bettorIds = as que já havia no início da fase
    const bettors = [...new Set([...(data.bettorIds || []), ...answeredTeamIds])].map(teamOf).filter(Boolean);
    highlight = { pulse: [data.challengerTeamId, data.defenderTeamId], dimOthers: true };
    side = (
      <Side>
        <div className="text-lg font-bold uppercase tracking-[0.2em] text-white/50">{t('Duelo', 'Duel')}</div>
        <h1 className="flex max-w-full flex-col items-center font-display text-[clamp(2rem,3.4vw,4rem)] leading-tight animate-pop-in">
          <span className="max-w-full truncate" style={{ color: teamColor(teamOf(data.challengerTeamId)?.colorId) }}>{data.challengerName}</span>
          <span className="text-[0.6em] text-white/60">{t('desafia', 'challenges')}</span>
          <span className="max-w-full truncate" style={{ color: teamColor(teamOf(data.defenderTeamId)?.colorId) }}>{data.defenderName}</span>
        </h1>
        <div className="rounded-2xl border-2 border-accent bg-stage-900/80 px-6 py-3">
          <div className="text-sm font-bold uppercase tracking-widest text-white/50">{t('Tema', 'Topic')}</div>
          <div className="font-display text-3xl text-accent">{data.topic}</div>
        </div>
        <div className="flex flex-col items-center gap-2">
          <div className="text-sm font-bold uppercase tracking-widest text-white/50">
            {t('Os outros apostam no vencedor', 'Everyone else bets on the winner')}
          </div>
          <div className="flex min-h-12 flex-wrap justify-center gap-2">
            {bettors.map((team) => (
              <TeamChip key={team.teamId} team={team}>
                <span className="font-black text-accent">✓</span>
              </TeamChip>
            ))}
          </div>
        </div>
      </Side>
    );
  } else if (result) {
    const loser = teamOf(result.loserTeamId);
    conquest = { tiles: result.tiles || [], fromColor: loser ? teamColor(loser.colorId) : EMPTY };
    highlight = { ring: [result.winnerTeamId] };
    const betWinners = (result.betWinners || []).map(teamOf).filter(Boolean);
    const anyBets = Object.keys(result.betOn || {}).length > 0;
    side = (
      <Side>
        <div className="rounded-full bg-accent px-8 py-3 font-display text-[clamp(1.6rem,2.4vw,3rem)] text-stage-950 animate-pop-in">
          {t(`${result.winnerName} ganha o duelo!`, `${result.winnerName} wins the duel!`)}
        </div>
        <div className="text-2xl text-white">
          {result.tilesWon > 0
            ? t(`Conquista ${tilesLabel(result.tilesWon)} a ${result.loserName}`, `Takes ${tilesLabel(result.tilesWon)} from ${result.loserName}`)
            : t(`${result.loserName} ficou pelo caminho`, `${result.loserName} is out`)}
        </div>
        <div className="flex gap-6 text-xl text-white/70">
          <span>{result.winnerName}: <b className="tabular-nums text-white">{seconds(result.clocks[result.winnerTeamId])} s</b></span>
          <span>{result.loserName}: <b className="tabular-nums text-danger">{seconds(result.clocks[result.loserTeamId])} s</b></span>
        </div>
        {result.newTopic && (
          <div className="text-lg text-white/60">
            {t(`Tema de ${result.winnerName} agora:`, `${result.winnerName}'s topic now:`)} <b className="text-accent">{result.newTopic}</b>
          </div>
        )}
        <div className="flex flex-col items-center gap-2">
          <div className="text-sm font-bold uppercase tracking-widest text-white/50">
            {betWinners.length > 0
              ? t(`Apostaram bem (+${result.betPoints})`, `Good bets (+${result.betPoints})`)
              : anyBets
                ? t('Ninguém acertou na aposta', 'Nobody won their bet')
                : t('Ninguém apostou', 'Nobody placed a bet')}
          </div>
          <div className="flex flex-wrap justify-center gap-2">
            {betWinners.map((team) => (
              <TeamChip key={team.teamId} team={team}>
                <span className="font-black text-success">+{result.betPoints}</span>
              </TeamChip>
            ))}
          </div>
        </div>
      </Side>
    );
  } else if (isFinal) {
    highlight = { pulse: data.territory.filter((row) => row.biggest).map((row) => row.teamId) };
    side = (
      <Side>
        <h1 className="font-display text-[clamp(1.8rem,3vw,3.4rem)] text-white">{t('Territórios finais', 'Final territories')}</h1>
        <div className="flex w-full max-w-lg flex-col gap-1.5">
          {data.territory.map((row) => {
            const team = teamOf(row.teamId);
            if (!team) return null;
            return (
              <div key={row.teamId} className={`flex items-center gap-3 rounded-2xl border-l-8 bg-stage-900/80 px-3 py-1.5 text-left ${row.tiles === 0 ? 'opacity-50' : ''}`} style={{ borderColor: teamColor(team.colorId) }}>
                <TeamAvatar team={team} size="sm" />
                <div className="min-w-0 flex-1">
                  <div className="truncate text-xl font-bold text-white">{team.name}</div>
                  {row.biggest && <div className="text-sm font-bold text-accent">{t(`Maior território +${data.biggestBonus}`, `Biggest territory +${data.biggestBonus}`)}</div>}
                </div>
                <div className="shrink-0 text-white/60">{tilesLabel(row.tiles)}</div>
                <div className={`w-16 shrink-0 text-right text-2xl ${row.delta > 0 ? 'font-display text-success' : 'text-white/30'}`}>{row.delta > 0 ? `+${row.delta}` : '—'}</div>
              </div>
            );
          })}
        </div>
      </Side>
    );
  }

  return (
    <StageShell header={header}>
      <style>{KEYFRAMES}</style>
      <div className="flex w-full items-center gap-8">
        <Board grid={grid} topics={topics} teams={teams} highlight={highlight} conquest={conquest} />
        {side}
      </div>
    </StageShell>
  );
}
