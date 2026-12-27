import { ANSWER_LABELS, ROUND_META } from '../config';
import { Phase } from '../net/protocol';
import { useStore } from '../state/store';
import { t } from '../i18n';
import { CountdownScene, JoinCard } from '../display/scenes';
import { LeaderboardBars } from '../display/LeaderboardBars';
import { resolveScene, sceneKey } from '../display/resolveScene';
import { Card, SceneTitle } from '../ui/primitives';
import { MediaFrame } from '../ui/MediaFrame';
import { TimerRing } from '../ui/TimerRing';
import { stageFor } from './rounds';
import { THEME } from './theme';

// Camada DOM por cima do estúdio: todo o texto que se lê do sofá vive aqui.
// As zonas livres têm de bater certo com as `region` do CameraRig.

const PANEL = 'rounded-[2.2rem] border-[3px] border-stage-line bg-stage-950/95 shadow-2xl';
const ANSWER_BG = ['bg-answer-0', 'bg-answer-1', 'bg-answer-2', 'bg-answer-3'];

function LobbyHud() {
  const teams = useStore((s) => s.teams);
  const game = useStore((s) => s.game);
  return (
    <div className="flex h-full w-[36vw] flex-col items-center justify-center gap-8 pl-[3vw] animate-slide-up">
      <JoinCard size={480} className="[&_svg]:size-[min(26vw,44vh)]" urlClassName="text-xl font-bold" />
      <div className={`${PANEL} flex items-baseline gap-3 px-6 py-3`}>
        <span className="font-display text-5xl text-accent">
          {teams.length}
          <span className="text-2xl text-white/50">/{game?.maxTeams ?? 8}</span>
        </span>
        <span className="text-xl text-white/80">{t('equipas prontas', 'teams ready')}</span>
      </div>
    </div>
  );
}

function IntroHud({ round }) {
  const meta = ROUND_META[round.roundType] || {};
  const { name, tagline, rules = [] } = round.phaseData || {};
  return (
    <div className="ml-auto flex h-full w-[56vw] flex-col items-center justify-center gap-7 pr-[4vw]">
      <div className="flex items-center gap-3 rounded-full border border-accent/50 bg-stage-950/95 px-6 py-2 animate-pop-in">
        <span className="text-3xl">{meta.icon || '·'}</span>
        <span className="font-bold uppercase tracking-[0.3em] text-accent">{t('Nova ronda', 'New round')}</span>
      </div>
      <div className={`${PANEL} px-8 py-5`}>
        <SceneTitle title={name} subtitle={tagline} />
      </div>
      <Card className="w-full bg-stage-950/95 animate-slide-up" style={{ animationDelay: '200ms' }}>
        <ul className="flex flex-col gap-4">
          {rules.map((rule, i) => (
            <li key={i} className="flex items-start gap-4 text-[clamp(1.1rem,1.3vw+0.35rem,2rem)] leading-snug">
              <span className="text-accent">▸</span>
              <span>{rule}</span>
            </li>
          ))}
        </ul>
      </Card>
    </div>
  );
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

function StandingsHud({ kicker, title, teams, avatarUrl = null }) {
  return (
    <div className="flex h-full w-[52vw] flex-col items-center justify-center gap-6 pl-[3vw]">
      <div className={`${PANEL} flex items-center gap-6 px-8 py-4`}>
        {avatarUrl && <img src={avatarUrl} alt="" className="size-24 rounded-2xl border-4 border-accent object-cover" />}
        <SceneTitle kicker={kicker} title={title} />
      </div>
      <div className={`${PANEL} flex w-full justify-center p-6 2xl:[zoom:1.15]`}>
        <LeaderboardBars teams={teams} staggered />
      </div>
    </div>
  );
}

// Cena 2D existente num ecrã emoldurado. É desenhada em tamanho de ecrã inteiro
// e encolhida por transform, para os seus vh/vw/breakpoints continuarem certos.
function FallbackPanel({ children }) {
  return (
    <div
      className="absolute inset-0 origin-[98%_50%] overflow-hidden rounded-[2rem] bg-stage-950/97 shadow-2xl ring-4 ring-accent/70"
      style={{ transform: 'scale(0.84)' }}
    >
      {children}
    </div>
  );
}

function HudScene({ scene, game, round, gameResult }) {
  const teams = useStore((s) => s.teams);
  const summary = useStore((s) => s.lastRoundSummary);
  switch (scene) {
    case 'lobby':
      return <LobbyHud />;
    case 'intro':
      return <IntroHud round={round} />;
    case 'countdown':
      return (
        <div className="bg-[radial-gradient(circle_at_50%_52%,rgb(from_var(--color-stage-950)_r_g_b/0.94)_0%,rgb(from_var(--color-stage-950)_r_g_b/0.82)_18vmin,transparent_38vmin)]">
          <CountdownScene round={round} />
        </div>
      );
    case 'question':
      return <QuestionHud round={round} />;
    case 'stage': {
      const StageHud = stageFor(round.roundType).Hud;
      return <StageHud round={round} />;
    }
    case 'scoreboard':
      return <StandingsHud kicker={t('E os pontos…', 'And the points…')} title={t('Fim da ronda!', 'End of round!')} teams={teams} />;
    case 'intermission':
      return (
        <StandingsHud
          kicker={summary?.name ? t(`Fim de "${summary.name}"`, `End of "${summary.name}"`) : t('Intervalo', 'Break')}
          title={t('Classificação Geral', 'Overall Standings')}
          teams={teams}
        />
      );
    case 'victory':
      return (
        <StandingsHud
          kicker={t('Campeões da noite', 'Champions of the night')}
          title={gameResult?.winner?.name ?? t('Fim do jogo!', 'Game over!')}
          teams={gameResult?.finalLeaderboard || teams}
          avatarUrl={gameResult?.winner?.avatarUrl}
        />
      );
    default:
      return <FallbackPanel>{resolveScene({ game, round, gameResult })}</FallbackPanel>;
  }
}

export function Hud({ scene, game, round, gameResult }) {
  // pergunta → reveal partilham key: o media não recomeça e as respostas transitam
  // o HUD de um palco de ronda fica montado a ronda toda: é ele que anima as suas transições
  const key =
    scene === 'question' ? `question-${round.roundType}-${round.questionNumber}`
    : scene === 'stage' ? `stage-${round.roundType}`
    : `${scene}-${sceneKey({ game, round })}`;
  return (
    <div key={key} className="fixed inset-0 z-10 animate-scene-in" style={THEME.hud}>
      <HudScene scene={scene} game={game} round={round} gameResult={gameResult} />
    </div>
  );
}
