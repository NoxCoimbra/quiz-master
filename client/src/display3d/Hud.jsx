import { useEffect } from 'react';
import { ANSWER_LABELS, ROUND_META, teamColor } from '../config';
import { Phase } from '../net/protocol';
import { useShow, useStore } from '../state/store';
import { t } from '../i18n';
import { JoinCard } from '../display/scenes';
import { resolveScene, sceneKey } from '../display/resolveScene';
import { useServerTimer } from '../hooks/useServerTimer';
import { AWARDS } from '../profiles/awards';
import { RecordTicker } from '../profiles/RecordTicker';
import { soundManager } from '../sound/SoundManager';
import { MediaFrame } from '../ui/MediaFrame';
import { TimerRing } from '../ui/TimerRing';
import { nextAdvance, playMode } from './gameMode';
import { stageFor } from './rounds';
import { listNames } from './standings';
import { winnersOf } from '../state/winners';
import { THEME } from './theme';

// Camada DOM por cima do estúdio: todo o texto que se lê do sofá vive aqui, em
// letras de letreiro (.tv-sign) e fichas de cartolina (.tv-card) — ver show.css.
// As zonas livres têm de bater certo com as `region` do CameraRig/formation.js.

const PANEL = 'rounded-[2.2rem] border-[3px] border-stage-line bg-stage-950/95 shadow-2xl';
const ANSWER_BG = ['bg-answer-0', 'bg-answer-1', 'bg-answer-2', 'bg-answer-3'];

// Letreiro do topo: etiqueta + título, e o relógio à direita quando há prazo.
function SignHud({ kicker, title, round = null, children }) {
  const { length } = String(title || '');
  const size = length > 42 ? 'text-[clamp(1.4rem,2.3vw,3.4rem)]' : length > 30 ? 'text-[clamp(1.6rem,2.9vw,4.3rem)]' : 'text-[clamp(1.8rem,3.4vw,5rem)]';
  return (
    <div className="relative flex h-full flex-col items-center px-[3vw] py-[2vh]">
      <div key={`${kicker}|${title}`} className="flex max-w-[80vw] flex-col items-center gap-[0.6vh] tv-drop">
        <span className="tv-kicker px-6 py-1 text-[clamp(0.85rem,0.6vw+0.5rem,1.3rem)] font-extrabold uppercase tracking-[0.2em]">{kicker}</span>
        <h1 className={`tv-sign text-center font-display leading-[1.1] ${size}`}>{title}</h1>
      </div>
      {round?.deadline && (
        <div className="absolute right-[3vw] top-[2.5vh] rounded-full border-4 border-stage-line bg-stage-950 p-1.5 shadow-2xl tv-drop">
          <TimerRing deadline={round.deadline} totalMs={round.durationMs} size={96} />
        </div>
      )}
      {children}
    </div>
  );
}

function LobbyHud() {
  const teams = useStore((s) => s.teams);
  const game = useStore((s) => s.game);
  const mode = playMode(game);
  return (
    <div className="flex h-full w-[36vw] flex-col items-center justify-center gap-[2.4vh] pl-[3vw]">
      <JoinCard size={480} className="gap-3! p-6! ring-8 ring-accent-deep [&_svg]:size-[min(26vw,48vh)] tv-rise" urlClassName="text-xl font-bold" />
      <div key={teams.length} className="tv-kicker flex items-baseline gap-3 px-7 py-1.5 tv-drop">
        <span className="font-display text-4xl">
          {teams.length}
          <span className="text-2xl opacity-70">/{game?.maxTeams ?? 8}</span>
        </span>
        <span className="text-xl font-extrabold">{t('equipas prontas', 'teams ready')}</span>
      </div>
      {mode && (
        <div key={mode.label} className="tv-card -rotate-2 px-5 py-1.5 text-lg font-extrabold uppercase tracking-[0.12em] tv-drop" data-play-mode={game.playMode}>
          {mode.icon} {mode.label}
        </div>
      )}
      <div className="tv-record"><RecordTicker /></div>
    </div>
  );
}

function IntroHud({ round }) {
  const meta = ROUND_META[round.roundType] || {};
  const { name, tagline, rules = [] } = round.phaseData || {};
  const titleSize = (name?.length || 0) > 15 ? 'text-[clamp(1.9rem,3.5vw,5.4rem)]' : 'text-[clamp(2.2rem,4.2vw,6.4rem)]';
  const text = rules.length > 4 || rules.some((rule) => rule.length > 120) ? 'text-[clamp(1rem,1.25vw,1.9rem)]' : 'text-[clamp(1.1rem,1.55vw,2.4rem)]';
  return (
    <div className="ml-auto flex h-full w-[60vw] flex-col items-center justify-center gap-[2.6vh] pr-[4vw]">
      {/* à direita fica livre o canto do anel "segue em", que nesta cena está sempre lá */}
      <div className="flex w-full items-center justify-center gap-[2vw] pr-[7.5rem] tv-drop">
        <div className="relative size-[clamp(6rem,10vw,13rem)] shrink-0">
          <div className="tv-burst absolute inset-0 bg-accent" />
          <div className="absolute inset-0 flex items-center justify-center text-[clamp(2.6rem,4.4vw,6rem)]">{meta.icon || '★'}</div>
        </div>
        <div className="flex flex-col items-start gap-[1vh]">
          <span className="tv-kicker px-5 py-1 text-[clamp(0.85rem,0.9vw,1.3rem)] font-extrabold uppercase tracking-[0.25em]">{t('Nova ronda', 'New round')}</span>
          <h1 className={`tv-sign font-display leading-[1.02] ${titleSize}`}>{name}</h1>
        </div>
      </div>
      {tagline && <p className="tv-sign text-center font-display text-[clamp(1.1rem,1.7vw,2.6rem)] leading-tight tv-rise" style={{ '--color-accent-deep': 'transparent' }}>{tagline}</p>}
      <ul className="flex w-full flex-col gap-[1.5vh]">
        {rules.map((rule, i) => (
          <li key={i} className={`tv-card tv-deal flex items-center gap-5 px-6 py-[1.3vh] font-bold leading-snug ${text}`} style={{ '--tilt': `${[-0.7, 0.6, -0.4, 0.8][i % 4]}deg`, animationDelay: `${350 + i * 260}ms` }}>
            <span className="flex size-[1.9em] shrink-0 items-center justify-center rounded-full bg-accent-deep font-display text-white">{i + 1}</span>
            <span>{rule}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function CountdownHud({ round }) {
  const total = round.phaseData?.seconds || 3;
  const remaining = useServerTimer(round.deadline);
  const digit = Math.min(total, Math.max(1, Math.ceil(remaining / 1000) || total));
  useEffect(() => {
    soundManager.play('countdown');
  }, [digit]);
  return (
    <div className="flex h-full flex-col items-center pt-[4vh]">
      <span className="tv-kicker px-7 py-1 text-[clamp(1rem,1.2vw,1.8rem)] font-extrabold uppercase tracking-[0.3em] tv-drop">{t('Preparados?', 'Ready?')}</span>
      <div key={digit} className="tv-sign tv-digit font-display text-[46vh] leading-[0.95] animate-countdown-pop">{digit}</div>
    </div>
  );
}

function CategoryHud({ round, landed }) {
  const teams = useStore((s) => s.teams);
  const { chosen, chooserTeamId, chooserName } = round.phaseData || {};
  if (chosen) return <SignHud kicker={t('Tema escolhido', 'Topic chosen')} title={chosen} />;
  const name = teams.find((team) => team.teamId === chooserTeamId)?.name || chooserName;
  return landed
    ? <SignHud kicker={t('Escolhe no telemóvel', 'Pick on your phone')} title={t(`${name} escolhe o tema`, `${name} picks the topic`)} round={round} />
    : <SignHud kicker={t('Sorteio', 'Lucky draw')} title={t('Quem escolhe o tema?', 'Who picks the topic?')} round={round} />;
}

function StakesHud({ round }) {
  const teams = useStore((s) => s.teams);
  const answered = useStore((s) => s.answeredTeamIds);
  const { category, stakes = [], stakedTeamIds = [] } = round.phaseData || {};
  const locked = new Set([...answered, ...stakedTeamIds]).size;
  return (
    <SignHud kicker={t(`Aposta às escuras · ${round.questionNumber}/${round.totalQuestions}`, `Blind bet · ${round.questionNumber}/${round.totalQuestions}`)} title={category} round={round}>
      <div className="mt-auto flex items-center gap-[1.6vw]">
        {stakes.map((stake, i) => (
          <span
            key={stake}
            className={`flex size-[clamp(4rem,11vh,8rem)] items-center justify-center rounded-full border-[6px] border-dashed border-white font-display text-[clamp(1.4rem,3.4vh,2.6rem)] shadow-[0_7px_0_rgb(0_0_0/0.35)] tv-rise ${ANSWER_BG[i % 4]}`}
            style={{ color: THEME.answerText[i % 4], animationDelay: `${300 + i * 110}ms` }}
          >
            {stake}
          </span>
        ))}
        <span key={locked} className="tv-card ml-[1vw] px-6 py-2 text-[clamp(1.1rem,1.4vw,2.1rem)] font-extrabold tv-drop">
          🔒 {locked}/{teams.length} {t('cofres fechados', 'safes locked')}
        </span>
      </div>
    </SignHud>
  );
}

function StealHud({ round }) {
  const teams = useStore((s) => s.teams);
  const { thiefTeamId, thiefName, amount, done } = round.phaseData || {};
  const nameOf = (id) => teams.find((team) => team.teamId === id)?.name || '?';
  const thief = teams.some((team) => team.teamId === thiefTeamId) ? nameOf(thiefTeamId) : thiefName;
  if (done?.reason === 'sem_pontos') return <SignHud kicker={t(`${thief} vinha roubar…`, `${thief} came to steal…`)} title={t('Mas ninguém tem pontos!', 'But nobody has any points!')} />;
  if (done?.skipped) return <SignHud kicker={t('O roubo falhou', 'The heist failed')} title={t('Ninguém foi roubado', 'Nobody got robbed')} />;
  if (done) return <SignHud kicker={t('Mãos ao ar!', 'Hands up!')} title={t(`${thief} roubou ${done.amount} a ${nameOf(done.victimId)}`, `${thief} stole ${done.amount} from ${nameOf(done.victimId)}`)} />;
  return <SignHud kicker={t(`A escolher a vítima · até ${amount} pontos`, `Picking a victim · up to ${amount} points`)} title={t(`A quem é que ${thief} vai roubar?`, `Who will ${thief} rob?`)} round={round} />;
}

// Linha entre os pódios e as respostas: o que é próprio de cada ronda.
function RoundNote({ round }) {
  const teams = useStore((s) => s.teams);
  const liveQueue = useStore((s) => s.buzzQueue);
  const data = round.phaseData || {};
  const nameOf = (id) => teams.find((team) => team.teamId === id)?.name;
  const isReveal = round.phase === Phase.REVEAL;
  let note = null;

  if (round.roundType === 'fastFinger' && isReveal) {
    note = data.ranking?.length
      ? data.ranking.slice(0, 3).map((entry, i) => (
          <span key={entry.teamId} className="flex items-center gap-2">
            <span>{['🥇', '🥈', '🥉'][i]}</span>
            <span className="font-bold text-white">{entry.name}</span>
            <span className="text-white/60">{(entry.ms / 1000).toFixed(2)}s</span>
          </span>
        ))
      : t('Ninguém acertou! 😬', 'Nobody got it! 😬');
  } else if (round.roundType === 'pointThief' && isReveal) {
    const thief = nameOf(data.thiefTeamId);
    note = thief
      ? t(`🥷 ${thief} acertou — vai roubar!`, `🥷 ${thief} got it — time to steal!`)
      : t('Ninguém acertou — ninguém rouba', 'Nobody got it — nobody steals');
  } else if (round.roundType === 'pointThief' && !isReveal) {
    const queueState = liveQueue || data.queueState || {};
    const active = nameOf(queueState.activeTeamId);
    note = active
      ? t(`${active} a responder · +${queueState.currentValue} e rouba ${queueState.stealPoints}`, `${active} answering · +${queueState.currentValue} and steals ${queueState.stealPoints}`)
      : t('🔴 Carreguem no botão vermelho!', '🔴 Hit the red button!');
  }

  if (!note) return null;
  return (
    <div className="flex items-center gap-x-8 flex-wrap justify-center self-center rounded-full border border-accent/60 bg-stage-950/90 px-7 py-2 font-display text-[clamp(1.1rem,1vw+0.5rem,1.7rem)] text-accent animate-pop-in">
      {note}
    </div>
  );
}

function Answers({ options, correct, stacked }) {
  const long = options.some((option) => String(option).length > 55);
  const text = long ? 'text-[clamp(1rem,0.8vw+0.5rem,1.5rem)]' : 'text-[clamp(1.25rem,1.2vw+0.6rem,2.1rem)]';
  return (
    <div className={`grid w-full gap-3 ${stacked ? 'grid-cols-1' : 'grid-cols-2 2xl:gap-4'}`}>
      {options.map((option, i) => {
        const isCorrect = correct === i;
        const dim = correct !== null && !isCorrect;
        return (
          <div
            key={i}
            className={`flex items-center gap-4 rounded-2xl px-5 py-[1.1vh] font-bold leading-tight shadow-lg transition-all duration-500 ${text} ${ANSWER_BG[i % 4]} ${
              isCorrect ? 'ring-4 ring-white shadow-[0_0_44px_rgba(34,197,94,0.8)]' : ''
            } ${dim ? 'opacity-35 saturate-0' : ''}`}
            style={{ color: THEME.answerText[i % 4] }}
          >
            <span className="flex size-[1.7em] shrink-0 items-center justify-center rounded-xl bg-black/25 font-display">
              {isCorrect ? '✓' : ANSWER_LABELS[i % ANSWER_LABELS.length]}
            </span>
            <span>{option}</span>
          </div>
        );
      })}
    </div>
  );
}

function QuestionHud({ round }) {
  // em REVEAL a pergunta já não vem no phaseData — usa-se a última conhecida
  const lastQuestion = useStore((s) => s.lastQuestion);
  const question = round.phaseData?.question || lastQuestion;
  const isReveal = round.phase === Phase.REVEAL;
  const media = question?.media;
  const visualMedia = media && media.type !== 'audio';
  const long = (question?.text?.length || 0) > 120;
  const answers = question?.options && (
    <Answers options={question.options} correct={isReveal ? round.phaseData.correct : null} stacked={visualMedia} />
  );

  return (
    <div className="flex h-full flex-col gap-[1.5vh] px-[3vw] py-[2.5vh]">
      <div className={`${PANEL} flex items-center gap-6 px-8 py-[1.6vh] animate-slide-up`}>
        <div className="min-w-0 flex-1">
          <div className="text-[clamp(0.8rem,0.5vw+0.5rem,1.15rem)] font-bold uppercase tracking-[0.2em] text-accent">
            {t('Pergunta', 'Question')} {round.questionNumber}/{round.totalQuestions}
            {question?.category ? ` · ${question.category}` : ''}
          </div>
          <h1 className={`font-display leading-[1.12] text-white ${long ? 'text-[clamp(1.25rem,1.35vw+0.6rem,2.3rem)]' : 'text-[clamp(1.5rem,1.9vw+0.7rem,3.1rem)]'}`}>
            {question?.text}
          </h1>
        </div>
        {media?.type === 'audio' && <MediaFrame media={media} />}
        {/* reserva sempre o espaço: o texto não salta no reveal */}
        <div className="size-[104px] shrink-0">
          {!isReveal && round.deadline && <TimerRing deadline={round.deadline} totalMs={round.durationMs} size={104} />}
        </div>
      </div>

      {visualMedia ? (
          <div className="flex h-[44vh] items-center justify-center gap-[2vw]">
            <div className="flex h-full min-w-0 flex-1 items-center justify-center animate-pop-in">
              <MediaFrame media={media} sizing="max-h-[44vh] max-w-full" className="border-4 border-white/80 bg-stage-950 shadow-2xl" />
            </div>
            <div className="flex w-[42vw] shrink-0 flex-col gap-[1.5vh]">
              {answers}
              <RoundNote round={round} />
            </div>
          </div>
      ) : (
        <div className="mt-auto flex flex-col gap-[1.5vh] animate-slide-up">
          <RoundNote round={round} />
          {answers}
        </div>
      )}
    </div>
  );
}

// Prémios da noite e conquistas (gameResult.highlights) em fichas de cartolina.
function AwardCards({ gameResult, className = '', max = 3 }) {
  const teams = useStore((s) => s.teams);
  const { awards = [], unlocks = [] } = gameResult?.highlights || {};
  const teamOf = (id) => teams.find((team) => team.teamId === id);
  const cards = [
    ...awards.filter((a) => AWARDS[a.id] && teamOf(a.teamId)).map((a) => ({
      key: a.id, icon: AWARDS[a.id].icon, title: AWARDS[a.id].title, team: teamOf(a.teamId), detail: AWARDS[a.id].format(a.value),
    })),
    ...unlocks.filter((u) => teamOf(u.teamId)).map((u) => ({
      key: `${u.teamId}-${u.id}`, icon: u.icon, title: u.name, team: teamOf(u.teamId), detail: t('conquista nova', 'new achievement'),
    })),
  ].slice(0, max);
  return (
    <ul className={className}>
      {cards.map((card, i) => (
        <li key={card.key} className="tv-card tv-deal flex min-w-0 items-center gap-3 px-4 py-[1.1vh]" style={{ '--tilt': `${i % 2 ? 0.9 : -0.9}deg`, animationDelay: `${900 + i * 260}ms` }}>
          <span className="text-[clamp(1.8rem,2.4vw,3.4rem)] leading-none" aria-hidden="true">{card.icon}</span>
          <span className="min-w-0 leading-tight">
            <span className="block truncate text-[clamp(0.8rem,0.95vw,1.4rem)] font-extrabold uppercase opacity-70">{card.title}</span>
            <span className="block truncate font-display text-[clamp(1rem,1.3vw,2rem)]" style={{ color: `color-mix(in srgb, ${teamColor(card.team.colorId)} 62%, black)` }}>{card.team.name}</span>
            <span className="block truncate text-[clamp(0.8rem,0.95vw,1.4rem)] font-bold">{card.detail}</span>
          </span>
        </li>
      ))}
    </ul>
  );
}

// Vitória no estúdio: a classificação está nos pódios, aqui só o nome e os prémios.
function VictoryHud({ gameResult }) {
  const winners = winnersOf(gameResult);
  const [kicker, title] =
    winners.length === 0 ? [t('Fim do jogo', 'Game over'), t('Obrigado a todos!', 'Thank you all!')]
    : winners.length === 1 ? [t('Campeões da noite', 'Champions of the night'), winners[0].name]
    : [t('Empate no topo!', 'Tie at the top!'), winners.length > 3 ? t(`${winners.length} equipas campeãs`, `${winners.length} champion teams`) : listNames(winners.map((team) => team.name), t('e', 'and'))];
  return (
    <SignHud kicker={kicker} title={title}>
      <AwardCards gameResult={gameResult} max={5} className="mt-auto flex w-full justify-center gap-[1.2vw] [&>li]:min-w-[17vw] [&>li]:max-w-[24vw]" />
    </SignHud>
  );
}

// Vitória no palco da finale: o vencedor está à direita; à esquerda, os lugares e os prémios.
function StageVictoryHud({ gameResult, winnerId }) {
  const teams = useStore((s) => s.teams);
  // podem acabar todos a zero: o vencedor (que o servidor diz qual é) vai sempre à cabeça
  const board = [...(gameResult?.finalLeaderboard || teams)].sort((a, b) => (b.teamId === winnerId) - (a.teamId === winnerId) || b.score - a.score);
  const winner = gameResult?.winner ?? board.find((team) => team.teamId === winnerId);
  const small = board.length > 5;
  return (
    <div className="flex h-full w-[58vw] flex-col gap-[2vh] px-[3vw] py-[3vh]">
      <div className="flex items-center gap-[1.5vw] tv-drop">
        <div className="flex flex-col items-start gap-[0.8vh]">
          <span className="tv-kicker px-6 py-1 text-[clamp(0.9rem,1vw,1.5rem)] font-extrabold uppercase tracking-[0.22em]">{t('Campeões da noite', 'Champions of the night')}</span>
          <h1 className="tv-sign font-display text-[clamp(2.2rem,4.4vw,6.6rem)] leading-[1.02]">{winner?.name ?? t('Empate no topo!', 'Tie at the top!')}</h1>
        </div>
      </div>
      <div className="flex min-h-0 flex-1 items-center gap-[2vw]">
        <ol className="flex w-[27vw] flex-col gap-[1vh]">
          {board.map((team, i) => (
            <li
              key={team.teamId}
              className={`tv-deal flex items-center gap-4 rounded-full border-4 border-white/85 px-4 font-extrabold text-white shadow-[0_6px_0_rgb(0_0_0/0.35)] [text-shadow:0_2px_5px_rgb(0_0_0/0.65)] ${small ? 'py-[0.5vh] text-[clamp(1.05rem,1.4vw,2.1rem)]' : 'py-[1vh] text-[clamp(1.2rem,1.7vw,2.6rem)]'}`}
              style={{ backgroundColor: teamColor(team.colorId), animationDelay: `${300 + (board.length - 1 - i) * 130}ms` }}
            >
              <span className="w-[1.6em] text-center font-display text-[1.15em]">{i === 0 ? '🏆' : `${i + 1}º`}</span>
              <span className="min-w-0 flex-1 truncate">{team.name}</span>
              <span className="font-display text-[1.15em]">{team.score}</span>
            </li>
          ))}
        </ol>
        <AwardCards gameResult={gameResult} max={5} className="flex w-[22vw] flex-col gap-[1.6vh]" />
      </div>
    </div>
  );
}

// Modo espetáculo: se o servidor disser quando avança sozinho, um anel discreto
// no canto conta o que falta. Nas fases com relógio próprio não aparece.
function NextRing({ game, round }) {
  const next = nextAdvance(useShow());
  const remaining = useServerTimer(next?.deadline);
  if (!next || game?.paused || round?.deadline || remaining <= 0) return null;
  // no lugar do relógio da fase, que nestes momentos está vazio
  return (
    <div
      className="absolute right-[calc(3vw+2.2rem)] top-[3.4vh] flex size-[5.2rem] items-center justify-center rounded-full opacity-85 tv-drop"
      style={{ background: `conic-gradient(var(--color-accent) ${Math.min(1, remaining / next.durationMs) * 360}deg, var(--color-stage-700) 0)` }}
      data-next-ring
    >
      <div className="flex size-[4.4rem] flex-col items-center justify-center rounded-full bg-stage-950 leading-none text-white">
        <span className="text-[0.72rem] font-extrabold uppercase">{t('segue em', 'next in')}</span>
        <span className="font-display text-2xl tabular-nums">{Math.ceil(remaining / 1000)}</span>
      </div>
    </div>
  );
}

// Cena 2D existente num ecrã emoldurado: só para uma ronda futura que ainda não
// tenha cena própria. As de hoje têm todas — o aviso denuncia uma regressão.
function FallbackPanel({ label, children }) {
  useEffect(() => {
    console.warn(`[tv3d] cena 2D de recurso: ${label}`);
  }, [label]);
  return (
    <div
      className="absolute inset-0 origin-[98%_50%] overflow-hidden rounded-[2rem] bg-stage-950/97 shadow-2xl ring-4 ring-accent/70"
      style={{ transform: 'scale(0.84)' }}
    >
      {children}
    </div>
  );
}

function HudScene({ show, game, round, gameResult }) {
  const summary = useStore((s) => s.lastRoundSummary);
  const roundName = useStore((s) => s.catalog.find((r) => r.type === s.round?.roundType)?.name);
  switch (show.scene) {
    case 'lobby':
      return <LobbyHud />;
    case 'intro':
      return <IntroHud round={round} />;
    case 'countdown':
      return <CountdownHud round={round} />;
    case 'category':
      return <CategoryHud round={round} landed={show.landed} />;
    case 'stakes':
      return <StakesHud round={round} />;
    case 'steal':
      return <StealHud round={round} />;
    case 'question':
      return <QuestionHud round={round} />;
    case 'stage': {
      const StageHud = stageFor(round.roundType).Hud;
      return <StageHud round={round} />;
    }
    case 'recap':
      return <SignHud kicker={roundName || t('Fim da ronda', 'End of round')} title={t('Os pares que apareceram', 'The pairs that showed up')} />;
    case 'scoreboard':
      return <SignHud kicker={roundName || t('Fim da ronda', 'End of round')} title={t('Pontos da ronda', 'Round points')} />;
    case 'intermission':
      return <SignHud kicker={summary?.name ? t(`Fim de "${summary.name}"`, `End of "${summary.name}"`) : t('Intervalo', 'Break')} title={t('Classificação geral', 'Overall standings')} />;
    case 'victory':
      return show.stageType ? <StageVictoryHud gameResult={gameResult} winnerId={show.focusTeamId} /> : <VictoryHud gameResult={gameResult} />;
    default:
      return <FallbackPanel label={`${round?.roundType}/${round?.phase}`}>{resolveScene({ game, round, gameResult })}</FallbackPanel>;
  }
}

export function Hud({ show, game, round, gameResult }) {
  const { scene } = show;
  // pergunta → reveal partilham key: o media não recomeça e as respostas transitam
  // o HUD de um palco de ronda fica montado a ronda toda: é ele que anima as suas transições
  const key =
    scene === 'question' ? `question-${round.roundType}-${round.questionNumber}`
    : scene === 'stage' ? `stage-${round.roundType}`
    : scene === 'victory' ? 'victory'
    : `${scene}-${sceneKey({ game, round })}`;
  return (
    <div className="fixed inset-0 z-10">
      <div key={key} className="absolute inset-0">
        <HudScene show={show} game={game} round={round} gameResult={gameResult} />
      </div>
      {scene !== 'victory' && <NextRing game={game} round={round} />}
    </div>
  );
}
