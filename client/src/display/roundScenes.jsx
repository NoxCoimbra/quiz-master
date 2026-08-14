/* eslint-disable react-refresh/only-export-components */
import { Phase } from '../net/protocol';
import { ANSWER_LABELS } from '../config';
import { useStore } from '../state/store';
import { displayEvent } from '../net/socket';
import { QuestionScene, SpeedRanking } from './QuestionScene';
import { TimerRing } from '../ui/TimerRing';
import { MediaFrame } from '../ui/MediaFrame';
import { TeamStrip } from './TeamStrip';
import { Wheel } from './Wheel';
import { Towers } from './Towers';

const ANSWER_BG = ['bg-answer-0', 'bg-answer-1', 'bg-answer-2', 'bg-answer-3'];

// ── O Dedo Mais Rapidinho: reveal com ranking de velocidade ───────────
function FastFingerScene({ round }) {
  return (
    <QuestionScene
      round={round}
      extraReveal={<SpeedRanking ranking={round.phaseData?.ranking} />}
    />
  );
}

// ── Ordenação: pergunta em grelha; reveal reordena para a ordem certa ─
function OrderingScene({ round }) {
  const lastQuestion = useStore((s) => s.lastQuestion);
  const question = round.phaseData?.question || lastQuestion;
  const isReveal = round.phase === Phase.REVEAL;
  const correctOrder = round.phaseData?.correctOrder;

  // em reveal mostramos as opções JÁ pela ordem certa (com o índice original na letra)
  const display = isReveal && correctOrder
    ? correctOrder.map((optionIndex, position) => ({ optionIndex, position }))
    : (question?.options || []).map((_, i) => ({ optionIndex: i, position: null }));

  return (
    <div className="flex min-h-dvh flex-col p-8">
      <div className="flex items-center justify-between">
        <div className="text-sm font-bold uppercase tracking-[0.25em] text-white/40">
          Ordenação {round.questionNumber}/{round.totalQuestions}
        </div>
        {!isReveal && round.deadline && (
          <TimerRing deadline={round.deadline} totalMs={round.durationMs} size={92} />
        )}
      </div>

      <div className="flex flex-1 flex-col items-center justify-center gap-8 py-6">
        <h1 className="max-w-5xl text-center font-display text-4xl leading-tight text-white md:text-5xl animate-slide-up">
          {question?.text}
        </h1>

        {question?.media && (
          <div className="flex w-full justify-center animate-pop-in">
            <MediaFrame media={question.media} sizing="max-h-[30vh] max-w-[80vw]" />
          </div>
        )}

        <div className="flex w-full max-w-3xl flex-col gap-3">
          {display.map(({ optionIndex, position }, i) => (
            <div
              key={optionIndex}
              className={`flex items-center gap-4 rounded-2xl px-6 py-4 text-xl font-bold text-white shadow-lg ${ANSWER_BG[optionIndex % 4]} ${
                isReveal ? 'animate-slide-up' : ''
              }`}
              style={isReveal ? { animationDelay: `${i * 200}ms` } : undefined}
            >
              {position !== null && (
                <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-white font-display text-stage-950">
                  {position + 1}º
                </span>
              )}
              <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-black/25 font-display">
                {ANSWER_LABELS[optionIndex % 4]}
              </span>
              <span>{question?.options?.[optionIndex]}</span>
            </div>
          ))}
        </div>
      </div>

      <TeamStrip reveal={round.phaseData?.perTeam || null} />
    </div>
  );
}

// ── Memória: fase MEDIA em fullscreen; a TV reporta o fim do vídeo ────
function MemoryScene({ round }) {
  if (round.phase === Phase.MEDIA) {
    return (
      <div className="flex min-h-dvh flex-col items-center justify-center gap-6 p-10">
        <div className="text-sm font-bold uppercase tracking-[0.3em] text-accent animate-pulse">
          Atenção ao ecrã
        </div>
        <div className="flex w-full justify-center">
          <MediaFrame
            media={round.phaseData?.media}
            sizing="max-h-[75vh] max-w-[92vw]"
            onEnded={() => displayEvent('mediaEnded')}
          />
        </div>
      </div>
    );
  }
  return <QuestionScene round={round} />;
}

// ── Sequência V/F: cartão gigante + streaks ───────────────────────────
function StreakScene({ round }) {
  const lastQuestion = useStore((s) => s.lastQuestion);
  const teams = useStore((s) => s.teams);
  const question = round.phaseData?.question || lastQuestion;
  const isReveal = round.phase === Phase.REVEAL;
  const correct = round.phaseData?.correct;
  const streaks = round.phaseData?.streaks || [];
  const perTeam = round.phaseData?.perTeam;

  const hotTeams = (isReveal ? (perTeam || []).filter((p) => p.streak >= 2).map((p) => ({ teamId: p.teamId, streak: p.streak })) : streaks)
    .map((s) => ({ ...s, team: teams.find((t) => t.teamId === s.teamId) }))
    .filter((s) => s.team);

  return (
    <div className="flex min-h-dvh flex-col p-8">
      <div className="flex items-center justify-between">
        <div className="text-sm font-bold uppercase tracking-[0.25em] text-white/40">
          Verdadeiro ou Falso · {round.questionNumber}/{round.totalQuestions}
        </div>
        {!isReveal && round.deadline && (
          <TimerRing deadline={round.deadline} totalMs={round.durationMs} size={92} />
        )}
      </div>

      <div className="flex flex-1 flex-col items-center justify-center gap-10 py-6">
        <h1 className="max-w-4xl text-center font-display text-4xl leading-tight text-white md:text-6xl animate-slide-up">
          {question?.text}
        </h1>

        <div className="flex gap-8">
          <div
            className={`rounded-3xl px-10 py-6 font-display text-4xl transition-all duration-500 ${
              isReveal
                ? correct === true
                  ? 'bg-success text-white ring-4 ring-white scale-110'
                  : 'bg-stage-800 text-white/30'
                : 'bg-success/80 text-white'
            }`}
          >
            ✓ VERDADEIRO
          </div>
          <div
            className={`rounded-3xl px-10 py-6 font-display text-4xl transition-all duration-500 ${
              isReveal
                ? correct === false
                  ? 'bg-danger text-white ring-4 ring-white scale-110'
                  : 'bg-stage-800 text-white/30'
                : 'bg-danger/80 text-white'
            }`}
          >
            ✗ FALSO
          </div>
        </div>

        {hotTeams.length > 0 && (
          <div className="flex gap-4">
            {hotTeams.map(({ team, streak }) => (
              <div key={team.teamId} className="flex items-center gap-2 rounded-full bg-stage-800 px-4 py-2 animate-pop-in">
                <span>🔥</span>
                <span className="font-bold">{team.name}</span>
                <span className="font-display text-accent">{streak}</span>
              </div>
            ))}
          </div>
        )}
      </div>

      <TeamStrip reveal={perTeam || null} />
    </div>
  );
}

// ── O Ladrão de Pontos: reveal com "primeiro!" + cena de roubo ────────
function PointThiefScene({ round }) {
  const teams = useStore((s) => s.teams);

  if (round.phase === Phase.STEAL_PICK) {
    const { thiefName, thiefTeamId, done, amount } = round.phaseData || {};
    const thief = teams.find((t) => t.teamId === thiefTeamId);
    const victim = done && !done.skipped ? teams.find((t) => t.teamId === done.victimId) : null;

    return (
      <div className="flex min-h-dvh flex-col items-center justify-center gap-10 p-10">
        {!done ? (
          <>
            <div className="text-8xl animate-bounce">🥷</div>
            <div className="text-center animate-slide-up">
              <div className="text-sm font-bold uppercase tracking-[0.3em] text-accent">Primeiro a acertar</div>
              <h1 className="font-display text-5xl text-white">{thiefName}</h1>
              <p className="mt-3 text-xl text-white/60">está a escolher a quem roubar {amount} pontos…</p>
            </div>
          </>
        ) : done.skipped ? (
          <div className="text-center animate-pop-in">
            <h1 className="font-display text-4xl text-white/60">O ladrão adormeceu — ninguém foi roubado</h1>
          </div>
        ) : (
          <div className="flex items-center gap-12 animate-pop-in">
            <div className="flex flex-col items-center gap-2">
              {thief && <TeamAvatarBig team={thief} />}
              <div className="font-display text-2xl text-success">+{done.amount}</div>
            </div>
            <div className="font-display text-6xl text-accent animate-shake">💰➜</div>
            <div className="flex flex-col items-center gap-2">
              {victim && <TeamAvatarBig team={victim} />}
              <div className="font-display text-2xl text-danger">−{done.amount}</div>
            </div>
          </div>
        )}
        <TeamStrip />
      </div>
    );
  }

  const thiefTeamId = round.phase === Phase.REVEAL ? round.phaseData?.thiefTeamId : null;
  const thief = teams.find((t) => t.teamId === thiefTeamId);
  return (
    <QuestionScene
      round={round}
      extraReveal={
        thief ? (
          <div className="flex items-center gap-3 rounded-full bg-accent px-6 py-3 animate-pop-in">
            <span className="text-2xl">🥷</span>
            <span className="font-display text-xl text-stage-950">{thief.name} foi a mais rápida — vai roubar!</span>
          </div>
        ) : round.phase === Phase.REVEAL ? (
          <div className="font-display text-xl text-white/50">Ninguém acertou — ninguém rouba</div>
        ) : null
      }
    />
  );
}

// ── Botão Vermelho: fila de buzz ao vivo ──────────────────────────────
function BuzzQueueScene({ round }) {
  const teams = useStore((s) => s.teams);
  const liveQueue = useStore((s) => s.buzzQueue);
  const queueState = liveQueue || round.phaseData?.queueState || {};
  const active = teams.find((t) => t.teamId === queueState.activeTeamId);

  const rail = round.phase === Phase.QUESTION && (
    <div className="flex items-center justify-center gap-3">
      {active && (
        <div className="flex items-center gap-3 rounded-full bg-accent px-5 py-2 animate-pop-in">
          <span className="size-3 animate-pulse rounded-full bg-danger" />
          <span className="font-display text-lg text-stage-950">
            {active.name} a responder · vale {queueState.currentValue}
          </span>
        </div>
      )}
      {(queueState.queue || []).map(({ teamId, position }) => {
        const team = teams.find((t) => t.teamId === teamId);
        return team ? (
          <div key={teamId} className="flex items-center gap-2 rounded-full bg-stage-800 px-4 py-2 animate-pop-in">
            <span className="font-display text-accent">{position}º</span>
            <span className="font-bold">{team.name}</span>
          </div>
        ) : null;
      })}
      {(queueState.lockedOut || []).map((teamId) => {
        const team = teams.find((t) => t.teamId === teamId);
        return team ? (
          <div key={teamId} className="flex items-center gap-2 rounded-full bg-stage-900 px-4 py-2 opacity-50">
            <span>🚫</span>
            <span className="font-bold line-through">{team.name}</span>
          </div>
        ) : null;
      })}
      {!active && (queueState.queue || []).length === 0 && (
        <div className="rounded-full bg-danger/20 px-5 py-2 font-display text-lg text-danger animate-pulse">
          🔴 Carreguem no botão vermelho!
        </div>
      )}
    </div>
  );

  return <QuestionScene round={round} extraContent={rail} />;
}

function TeamAvatarBig({ team }) {
  return (
    <div className="flex flex-col items-center gap-2">
      {team.avatarUrl ? (
        <img src={team.avatarUrl} alt="" className="size-32 rounded-3xl border-4 border-stage-line object-cover" />
      ) : (
        <div className="flex size-32 items-center justify-center rounded-3xl bg-stage-700 font-display text-6xl">
          {team.name.charAt(0).toUpperCase()}
        </div>
      )}
      <div className="font-display text-xl">{team.name}</div>
    </div>
  );
}

// ── Apostas Altas: fichas viradas para baixo; reveal mostra ganhos ────
function HighStakesScene({ round }) {
  const teams = useStore((s) => s.teams);
  const answeredTeamIds = useStore((s) => s.answeredTeamIds);

  if (round.phase === Phase.STAKE_PICK) {
    const staked = round.phaseData?.stakedTeamIds || [];
    const stakedSet = new Set([...staked, ...answeredTeamIds]);
    return (
      <div className="flex min-h-dvh flex-col items-center justify-center gap-10 p-10">
        <div className="text-7xl animate-pop-in">🎰</div>
        <div className="text-center animate-slide-up">
          <div className="text-sm font-bold uppercase tracking-[0.3em] text-accent">A categoria é…</div>
          <h1 className="font-display text-6xl text-white">{round.phaseData?.category}</h1>
          <p className="mt-4 text-xl text-white/60">Façam as vossas apostas nos telemóveis</p>
        </div>
        {round.deadline && (
          <TimerRing deadline={round.deadline} totalMs={round.durationMs} size={92} />
        )}
        <div className="flex flex-wrap items-center justify-center gap-4">
          {teams.map((team) => (
            <div
              key={team.teamId}
              className={`flex flex-col items-center gap-2 rounded-2xl border px-4 py-3 transition-all ${
                stakedSet.has(team.teamId)
                  ? 'border-accent bg-accent/10'
                  : 'border-stage-line bg-stage-900/70'
              }`}
            >
              <div className={`flex size-14 items-center justify-center rounded-full border-4 font-display text-2xl ${
                stakedSet.has(team.teamId) ? 'border-accent bg-stage-800 text-accent' : 'border-stage-line bg-stage-800 text-white/20'
              }`}>
                {stakedSet.has(team.teamId) ? '?' : '…'}
              </div>
              <span className="text-sm font-bold">{team.name}</span>
            </div>
          ))}
        </div>
      </div>
    );
  }

  const reveal = round.phase === Phase.REVEAL ? round.phaseData : null;
  return (
    <QuestionScene
      round={round}
      extraReveal={
        reveal && (
          <div className="flex flex-wrap justify-center gap-4">
            {reveal.perTeam.map((p) => {
              const team = teams.find((t) => t.teamId === p.teamId);
              if (!team) return null;
              return (
                <div
                  key={p.teamId}
                  className={`flex items-center gap-2 rounded-full px-4 py-2 animate-flip-reveal ${
                    p.correct ? 'bg-success/20 text-success' : 'bg-danger/20 text-danger'
                  }`}
                >
                  <span className="font-bold text-white">{team.name}</span>
                  <span className="font-display text-xl">
                    {p.correct ? '+' : '−'}{p.stake}
                  </span>
                </div>
              );
            })}
          </div>
        )
      }
    />
  );
}

// ── A Bomba: portador em destaque, faíscas, explosão ──────────────────
function BombScene({ round }) {
  const teams = useStore((s) => s.teams);
  const lastQuestion = useStore((s) => s.lastQuestion);

  if (round.phase === Phase.REVEAL && round.phaseData?.explosion) {
    const { holderName, penalty } = round.phaseData.explosion;
    return (
      <div className="flex min-h-dvh flex-col items-center justify-center gap-8 bg-danger/20 p-10">
        <div className="text-9xl animate-shake">💥</div>
        <div className="text-center animate-pop-in">
          <h1 className="font-display text-6xl text-danger">BOOM!</h1>
          <p className="mt-4 text-3xl text-white">
            A bomba explodiu nas mãos de <span className="font-display text-accent">{holderName}</span>
          </p>
          <div className="mt-2 font-display text-4xl text-danger">−{penalty} pontos</div>
        </div>
        <TeamStrip />
        <p className="text-white/40 animate-pulse">
          {round.phaseData.isLastBomb ? 'Fim das bombas…' : 'Próxima bomba a caminho…'}
        </p>
      </div>
    );
  }

  const holderTeamId = round.phaseData?.holderTeamId;
  const holder = teams.find((t) => t.teamId === holderTeamId);
  const question = round.phaseData?.question || (round.phase === Phase.PASS_PICK ? null : lastQuestion);
  const isPassing = round.phase === Phase.PASS_PICK;

  return (
    <div className="flex min-h-dvh flex-col p-8">
      <div className="flex items-center justify-between">
        <div className="text-sm font-bold uppercase tracking-[0.25em] text-white/40">
          💣 Bomba {round.phaseData?.bombNumber}/{round.phaseData?.bombs}
        </div>
        <div className="rounded-full bg-danger/20 px-4 py-1 text-sm font-bold text-danger animate-pulse">
          rastilho aceso — ninguém sabe quanto falta
        </div>
      </div>

      <div className="flex flex-1 flex-col items-center justify-center gap-8 py-6">
        {holder && (
          <div className="flex items-center gap-4 animate-pop-in">
            <div className="text-6xl animate-bounce">💣</div>
            <div>
              <div className="text-sm uppercase tracking-widest text-white/50">com a bomba</div>
              <div className="font-display text-4xl text-accent">{holder.name}</div>
            </div>
          </div>
        )}

        {isPassing ? (
          <div className="text-center animate-slide-up">
            <h1 className="font-display text-4xl text-success">Certa! ✅</h1>
            <p className="mt-2 text-xl text-white/70">
              💣 A bomba salta para <span className="font-display text-danger">{round.phaseData?.toName || holder?.name}</span>!
            </p>
          </div>
        ) : question ? (
          <>
            <h1 className="max-w-4xl text-center font-display text-3xl leading-tight text-white md:text-4xl animate-slide-up">
              {question.text}
            </h1>
            <div className="grid w-full max-w-4xl grid-cols-2 gap-3">
              {(question.options || []).map((option, i) => (
                <div key={i} className={`flex items-center gap-3 rounded-2xl px-5 py-3 text-lg font-bold text-white ${ANSWER_BG[i % 4]}`}>
                  <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-black/25 font-display">
                    {ANSWER_LABELS[i % 4]}
                  </span>
                  {option}
                </div>
              ))}
            </div>
            {round.deadline && round.phase === Phase.QUESTION && (
              <TimerRing deadline={round.deadline} totalMs={round.durationMs} size={72} />
            )}
          </>
        ) : (
          <p className="text-2xl text-white/60 animate-pulse">A bomba anda de mão em mão…</p>
        )}
      </div>

      <TeamStrip />
    </div>
  );
}

// ── Reflexo: par gigante; acende quando combina ───────────────────────
function ReflexScene({ round }) {
  const teams = useStore((s) => s.teams);
  const flash = useStore((s) => s.reflexFlash);
  const result = useStore((s) => s.reflexResult);
  const left = flash?.left ?? round.phaseData?.left;
  const right = flash?.right ?? round.phaseData?.right;

  const isMatch = result?.isMatch;
  const winner = result?.winnerId ? teams.find((t) => t.teamId === result.winnerId) : null;

  return (
    <div className="flex min-h-dvh flex-col items-center justify-center gap-10 p-10">
      <div className="text-sm font-bold uppercase tracking-[0.3em] text-white/40">
        Reflexo · {flash?.flashNo || round.phaseData?.flashNo || 0}/{flash?.of || round.phaseData?.of || 0}
      </div>

      <div className="flex items-center gap-8">
        <div className="rounded-3xl bg-stage-800 px-12 py-10 font-display text-5xl text-white shadow-xl animate-pop-in">
          {left}
        </div>
        <div className={`font-display text-6xl ${result ? (isMatch ? 'text-success' : 'text-danger') : 'text-white/40'}`}>
          {result ? (isMatch ? '=' : '≠') : '?'}
        </div>
        <div className="rounded-3xl bg-stage-800 px-12 py-10 font-display text-5xl text-white shadow-xl animate-pop-in">
          {right}
        </div>
      </div>

      {result ? (
        isMatch ? (
          <div className="font-display text-3xl text-success animate-pop-in">
            {winner ? `${winner.name} foi mais rápida! 🎉` : 'Combinava — ninguém carregou!'}
          </div>
        ) : (
          <div className="font-display text-3xl text-danger animate-pop-in">Não combinava! ⚠️</div>
        )
      ) : (
        <div className="font-display text-2xl text-accent animate-pulse">Combina? Carreguem no vermelho!</div>
      )}

      <TeamStrip />
    </div>
  );
}

// ── Roleta da Sorte: gira até ao efeito, depois pergunta ──────────────
const WHEEL_CHIP = {
  roxo: { background: '#8E44AD', color: '#ffffff' },
  amarelo: { background: '#F9CA24', color: '#0b0e2a' },
};

function WheelScene({ round }) {
  if (round.phase === Phase.WHEEL) {
    const { spinnerName, effects, resultEffectId, spun, landed, effect } = round.phaseData || {};

    // roleta parou → cartão grande com o que saiu + as regras (o anfitrião lê)
    if (landed && effect) {
      const chipStyle = WHEEL_CHIP[effect.color] || WHEEL_CHIP.amarelo;
      const scope = effect.color === 'roxo' ? 'Só para quem girou' : 'Para TODAS as equipas';
      return (
        <div className="flex min-h-dvh flex-col items-center justify-center gap-8 p-10">
          <div className="text-sm font-bold uppercase tracking-[0.3em] text-white/50 animate-slide-up">A roleta parou em…</div>
          <div className="rounded-3xl px-12 py-6 font-display text-6xl shadow-2xl animate-pop-in" style={chipStyle}>
            🎡 {effect.label}
          </div>
          <div
            className="rounded-full px-5 py-1.5 text-sm font-bold uppercase tracking-widest"
            style={{ background: chipStyle.background, color: chipStyle.color }}
          >
            {scope}
          </div>
          <p className="max-w-3xl text-center font-display text-3xl leading-snug text-white animate-slide-up">
            {effect.desc}
          </p>
          {round.deadline && (
            <TimerRing deadline={round.deadline} totalMs={round.durationMs} size={72} />
          )}
        </div>
      );
    }

    return (
      <div className="flex min-h-dvh flex-col items-center justify-center gap-8 p-10">
        <div className="text-center animate-slide-up">
          <div className="text-sm font-bold uppercase tracking-[0.3em] text-accent">
            {spun ? 'A roleta gira para' : 'Vez de girar:'}
          </div>
          <h1 className="font-display text-5xl text-white">{spinnerName}</h1>
        </div>
        <Wheel
          effects={effects || []}
          resultEffectId={resultEffectId}
          spinning={!!spun}
          onDone={() => displayEvent('wheelDone')}
        />
        {!spun ? (
          <p className="font-display text-2xl text-accent animate-pulse">
            {spinnerName} — carrega no telemóvel para GIRAR! 🎡
          </p>
        ) : (
          <div className="flex gap-6 text-sm font-bold uppercase tracking-widest text-white/60 animate-slide-up">
            <span><span className="mr-2 inline-block size-3 rounded-full" style={{ background: '#8E44AD' }} />Roxo: só para quem girou</span>
            <span><span className="mr-2 inline-block size-3 rounded-full" style={{ background: '#F9CA24' }} />Amarelo: para todas as equipas</span>
          </div>
        )}
      </div>
    );
  }

  const effect = round.phaseData?.effect;
  const chipStyle = effect ? WHEEL_CHIP[effect.color] || WHEEL_CHIP.amarelo : null;
  return (
    <QuestionScene
      round={round}
      extraContent={
        effect && (
          <div className="rounded-full px-6 py-3 font-display text-xl animate-pop-in" style={chipStyle}>
            🎡 {effect.label}
          </div>
        )
      }
      extraReveal={
        effect && (
          <div className="rounded-full px-6 py-3 font-display text-xl animate-pop-in" style={chipStyle}>
            🎡 {effect.label} aplicado!
          </div>
        )
      }
    />
  );
}

// ── A Contagem Final: torres a escoar + pergunta por cima ─────────────
function FinalCountdownScene({ round }) {
  const lastQuestion = useStore((s) => s.lastQuestion);
  const question = round.phase === Phase.QUESTION ? round.phaseData?.question : lastQuestion;
  const isReveal = round.phase === Phase.REVEAL;

  return (
    <div
      className="flex min-h-dvh flex-col p-6"
      style={{ background: 'radial-gradient(ellipse at 50% 20%, #4a0b14 0%, #22050b 55%, #12030a 100%)' }}
    >
      <div className="flex items-center justify-between">
        <div className="font-display text-2xl text-danger">💀 A CONTAGEM FINAL</div>
        {round.phase === Phase.QUESTION && round.deadline && (
          <TimerRing deadline={round.deadline} totalMs={round.durationMs} size={72} />
        )}
      </div>

      {question && (
        <div className="py-3 text-center">
          <h1 className="font-display text-2xl leading-tight text-white md:text-3xl">{question.text}</h1>
          {question.media && (
            <div className="mt-3 flex w-full justify-center">
              {/* baixinha: as torres precisam do resto do ecrã */}
              <MediaFrame media={question.media} sizing="max-h-[22vh] max-w-[60vw]" />
            </div>
          )}
          {question.options && (
            <div className="mx-auto mt-3 grid max-w-4xl grid-cols-2 gap-2">
              {question.options.map((option, i) => {
                const correct = isReveal && round.phaseData?.correct === i;
                return (
                  <div
                    key={i}
                    className={`flex items-center gap-2 rounded-xl px-4 py-2 text-base font-bold text-white ${ANSWER_BG[i % 4]} ${
                      isReveal && !correct ? 'opacity-30' : ''
                    } ${correct ? 'ring-4 ring-white' : ''}`}
                  >
                    <span className="font-display">{ANSWER_LABELS[i % 4]}</span>
                    {option}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      <Towers />
    </div>
  );
}

// ── Lança o Dardo: vidas + alvo a saltar + eliminações ────────────────
function DartLivesRow({ lives, targetTeamId }) {
  const teams = useStore((s) => s.teams);
  const livesByTeam = Object.fromEntries((lives || []).map((l) => [l.teamId, l.lives]));
  return (
    <div className="flex flex-wrap items-end justify-center gap-3">
      {teams.map((team) => {
        const teamLives = livesByTeam[team.teamId] ?? 0;
        const dead = teamLives <= 0;
        const isTarget = targetTeamId === team.teamId;
        return (
          <div
            key={team.teamId}
            className={`relative flex flex-col items-center gap-1 rounded-2xl border px-4 py-3 transition-all duration-150 ${
              isTarget
                ? 'scale-110 border-danger bg-danger/25 shadow-[0_0_24px_rgba(239,68,68,0.6)]'
                : dead
                  ? 'border-stage-line bg-stage-900/60 opacity-40'
                  : 'border-stage-line bg-stage-900/70'
            }`}
          >
            {isTarget && <div className="absolute -top-6 text-3xl animate-bounce">🎯</div>}
            <div className={`font-bold ${dead ? 'line-through text-white/40' : ''}`}>{team.name}</div>
            <div className="text-xl">{dead ? '💀' : '❤️'.repeat(teamLives)}</div>
          </div>
        );
      })}
    </div>
  );
}

function DartScene({ round }) {
  const teams = useStore((s) => s.teams);
  const dartTarget = useStore((s) => s.dartTarget);
  const lastQuestion = useStore((s) => s.lastQuestion);
  const { phase, phaseData } = round;

  if (phase === Phase.DART) {
    return (
      <div className="flex min-h-dvh flex-col items-center justify-center gap-10 p-10">
        <div className="text-center animate-slide-up">
          <div className="text-sm font-bold uppercase tracking-[0.3em] text-accent">Dardo em jogo</div>
          <h1 className="font-display text-5xl text-white">{phaseData?.throwerName}</h1>
          <p className="mt-2 text-xl text-white/60">carrega no vermelho quando o alvo estiver na presa certa…</p>
        </div>
        {round.deadline && <TimerRing deadline={round.deadline} totalMs={round.durationMs} size={72} />}
        <DartLivesRow lives={phaseData?.lives} targetTeamId={dartTarget} />
      </div>
    );
  }

  if (phase === Phase.REVEAL) {
    const result = phaseData?.dartResult;
    const target = result?.targetTeamId ? teams.find((t) => t.teamId === result.targetTeamId) : null;
    return (
      <div className="flex min-h-dvh flex-col p-8">
        <div className="text-sm font-bold uppercase tracking-[0.25em] text-white/40">
          Lança o Dardo · {round.questionNumber}/{round.totalQuestions}
        </div>
        <div className="flex flex-1 flex-col items-center justify-center gap-8">
          {result?.wasted && (
            <div className="text-center animate-pop-in">
              <h1 className="font-display text-4xl text-white/60">O dardo perdeu-se no ar</h1>
            </div>
          )}
          {result && !result.wasted && (
            <div className="text-center animate-pop-in">
              {result.selfHit && (
                <div className="mb-3 inline-block rounded-full bg-danger/15 px-5 py-1 font-display text-xl text-danger">
                  Autogolo
                </div>
              )}
              <h1 className="font-display text-4xl text-white">
                <span className="text-danger">{target?.name}</span>
                {result.selfHit
                  ? result.eliminated
                    ? ' acertou na própria equipa — eliminada'
                    : ' acertou na própria equipa — perdeu uma vida'
                  : result.eliminated
                    ? ' foi eliminada'
                    : ' perdeu uma vida'}
              </h1>
              {result.eliminated && result.penalty > 0 && (
                <div className="mt-2 font-display text-3xl text-danger">−{result.penalty} pontos</div>
              )}
            </div>
          )}
          {!result && (
            <div className="text-center animate-pop-in">
              <h1 className="font-display text-3xl text-white/60">Ninguém acertou — o dardo fica na caixa</h1>
              <p className="mt-2 text-white/50">
                Resposta certa: <span className="font-bold text-success">{lastQuestion?.options?.[phaseData?.correct]}</span>
              </p>
            </div>
          )}
          <DartLivesRow lives={phaseData?.lives} targetTeamId={null} />
        </div>
      </div>
    );
  }

  // QUESTION: pergunta normal + fila de vidas em vez do TeamStrip
  return (
    <QuestionScene
      round={round}
      extraContent={<DartLivesRow lives={phaseData?.lives} targetTeamId={null} />}
    />
  );
}

// ── O Batoteiro: pergunta com aviso + votação + desmascaramento ───────
function BatoteiroVoteBoard({ round }) {
  const teams = useStore((s) => s.teams);
  const answeredTeamIds = useStore((s) => s.answeredTeamIds);
  const candidates = round.phaseData?.candidates || [];

  return (
    <div className="flex min-h-dvh flex-col items-center justify-center gap-10 p-10">
      <div className="text-center animate-slide-up">
        <div className="text-sm font-bold uppercase tracking-[0.3em] text-accent">Votação</div>
        <h1 className="font-display text-5xl text-white">Quem é o batoteiro?</h1>
        <p className="mt-2 text-xl text-white/60">Uma destas equipas recebeu a resposta no telemóvel</p>
      </div>
      {round.deadline && <TimerRing deadline={round.deadline} totalMs={round.durationMs} size={72} />}
      <div className="flex flex-wrap items-end justify-center gap-3">
        {candidates.map((candidate) => {
          const team = teams.find((t) => t.teamId === candidate.teamId);
          const voted = answeredTeamIds.includes(candidate.teamId);
          return (
            <div
              key={candidate.teamId}
              className="relative flex flex-col items-center gap-1 rounded-2xl border border-stage-line bg-stage-900/70 px-4 py-3"
            >
              <div className="font-bold">{candidate.name}</div>
              <div className={`mt-1 text-xs font-bold uppercase tracking-widest ${voted ? 'text-success' : 'text-white/30'}`}>
                {voted ? 'votou' : 'a decidir'}
              </div>
              {team && <div className="text-sm text-white/50">{team.score} pts</div>}
            </div>
          );
        })}
      </div>
    </div>
  );
}

function BatoteiroScene({ round }) {
  const teams = useStore((s) => s.teams);
  const { phase, phaseData } = round;

  if (phase === Phase.VOTE) {
    const done = phaseData?.done;
    if (!done) return <BatoteiroVoteBoard round={round} />;

    if (done.aborted) {
      return (
        <div className="flex min-h-dvh flex-col items-center justify-center gap-6 p-10 text-center">
          <h1 className="font-display text-4xl text-white/60">O batoteiro saiu do jogo</h1>
        </div>
      );
    }

    const batoteiro = teams.find((t) => t.teamId === done.batoteiroId);
    const caught = done.caughtBy?.length > 0;
    const catcherNames = (done.caughtBy || [])
      .map((id) => teams.find((t) => t.teamId === id)?.name)
      .filter(Boolean);

    return (
      <div className="flex min-h-dvh flex-col items-center justify-center gap-6 p-10 text-center">
        <div
          className={`inline-block rounded-full px-6 py-2 font-display text-2xl animate-pop-in ${
            caught ? 'bg-success/15 text-success' : 'bg-danger/15 text-danger'
          }`}
        >
          {caught ? 'Apanhado' : 'Escapou'}
        </div>
        <h1 className="font-display text-5xl text-white animate-slide-up">
          O batoteiro era <span className="text-danger">{batoteiro?.name || done.batoteiroName}</span>
        </h1>
        <p className="text-xl text-white/60">
          {done.batoteiroCorrect
            ? 'Usou a batota e acertou na pergunta'
            : 'Errou a pergunta — de propósito?'}
        </p>
        {/* apanhado e fugido são estados EXCLUSIVOS — nunca mostrar os dois */}
        {caught ? (
          <>
            <div className="rounded-2xl bg-success/15 px-6 py-3 font-display text-2xl text-success animate-pop-in">
              Apanhado por {catcherNames.join(', ')} — +{done.catchPoints} cada
            </div>
            <div className="text-lg text-white/50">Sem bónus de fuga: foi desmascarado</div>
          </>
        ) : (
          <>
            <div className="rounded-2xl bg-stage-900/70 px-6 py-3 font-display text-2xl text-white/70">
              Ninguém o apanhou!
            </div>
            {done.bonus > 0 ? (
              <div className="font-display text-3xl text-accent animate-pop-in">
                Bónus de fuga: +{done.bonus} ({done.fooled} equipa(s) enganada(s))
              </div>
            ) : (
              <div className="text-lg text-white/50">Mas também ninguém votou — fuga sem prémio</div>
            )}
          </>
        )}
      </div>
    );
  }

  // QUESTION + REVEAL: cena genérica com o aviso de que há um batoteiro à solta
  return (
    <QuestionScene
      round={round}
      extraContent={
        <div className="rounded-full border border-accent/40 bg-accent/10 px-6 py-2 font-display text-lg text-accent animate-pop-in">
          Uma destas equipas recebeu a resposta no telemóvel
        </div>
      }
      extraReveal={
        <div className="rounded-full border border-accent/40 bg-accent/10 px-6 py-2 font-display text-lg text-accent animate-pop-in">
          E agora: quem foi o batoteiro? Votação nos telemóveis
        </div>
      }
    />
  );
}

// ── O Intérprete: pergunta com faixa do descritor ─────────────────────
function InterpreteScene({ round }) {
  const { phaseData } = round;
  return (
    <QuestionScene
      round={round}
      extraContent={
        <div className="rounded-full border border-accent/40 bg-accent/10 px-6 py-2 font-display text-lg text-accent animate-pop-in">
          {phaseData?.describerName || 'Alguém'} está a descrever — atenção às palavras proibidas
        </div>
      }
      extraReveal={
        phaseData?.describerDelta > 0 ? (
          <div className="rounded-full bg-success/15 px-6 py-2 font-display text-xl text-success animate-pop-in">
            {phaseData?.nCorrect} equipa(s) acertou(aram) — quem descreveu leva +{phaseData.describerDelta}
          </div>
        ) : (
          <div className="rounded-full bg-stage-900/70 px-6 py-2 font-display text-xl text-white/60 animate-pop-in">
            Ninguém acertou pela descrição
          </div>
        )
      }
    />
  );
}

// ── Medidor de Confiança: reveal mostra a confiança de cada equipa ────
function ConfiancaBars({ perTeam }) {
  const teams = useStore((s) => s.teams);
  const rows = (perTeam || []).filter((p) => p.answered);
  if (rows.length === 0) {
    return <div className="font-display text-2xl text-white/50 animate-slide-up">Ninguém arriscou! 😴</div>;
  }
  return (
    <div className="flex flex-col gap-2 animate-slide-up">
      {rows
        .sort((a, b) => (b.confidence || 0) - (a.confidence || 0))
        .map((p) => {
          const team = teams.find((t) => t.teamId === p.teamId);
          return (
            <div key={p.teamId} className="flex items-center gap-3">
              <span className="w-40 truncate text-right font-bold">{team?.name}</span>
              <div className="h-4 w-64 overflow-hidden rounded-full bg-stage-900">
                <div
                  className={`h-full ${p.correct ? 'bg-success' : 'bg-danger'}`}
                  style={{ width: `${p.confidence || 0}%` }}
                />
              </div>
              <span className="w-14 font-display text-lg">{p.confidence}%</span>
              <span className={`font-display text-xl ${p.delta > 0 ? 'text-success' : p.delta < 0 ? 'text-danger' : 'text-white/50'}`}>
                {p.delta > 0 ? '+' : ''}
                {p.delta}
              </span>
            </div>
          );
        })}
    </div>
  );
}

function ConfiancaScene({ round }) {
  return (
    <QuestionScene
      round={round}
      extraContent={
        <div className="rounded-full border border-accent/40 bg-accent/10 px-6 py-2 font-display text-lg text-accent animate-pop-in">
          Respondam e digam quão certos estão — a confiança é a aposta
        </div>
      }
      extraReveal={<ConfiancaBars perTeam={round.phaseData?.perTeam} />}
    />
  );
}

// ── A Cadeia: grelha de itens com intrusos, vez a vez ─────────────────
function CadeiaGrid({ items, picked, correct = null }) {
  const teams = useStore((s) => s.teams);
  const pickedByIndex = Object.fromEntries((picked || []).map((p) => [p.index, p]));
  return (
    <div className="grid w-full max-w-5xl grid-cols-3 gap-3">
      {(items || []).map((item, i) => {
        const info = pickedByIndex[i];
        const revealCorrect = correct !== null;
        const isCorrectItem = revealCorrect && correct.includes(i);
        let cls = 'border-stage-line bg-stage-900/70 text-white';
        if (info) {
          cls = info.correct
            ? 'border-success/60 bg-success/15 text-success'
            : 'border-danger/60 bg-danger/20 text-danger line-through';
        } else if (revealCorrect) {
          cls = isCorrectItem
            ? 'border-success/40 bg-success/5 text-white/80'
            : 'border-danger/40 bg-danger/10 text-danger/80 line-through';
        }
        const picker = info ? teams.find((t) => t.teamId === info.teamId) : null;
        return (
          <div key={i} className={`rounded-2xl border px-4 py-3 text-center text-lg font-bold transition-all ${cls}`}>
            {item}
            {picker && <div className="mt-1 text-xs font-normal text-white/50">{picker.name}</div>}
          </div>
        );
      })}
    </div>
  );
}

function CadeiaScene({ round }) {
  const teams = useStore((s) => s.teams);
  const { phase, phaseData } = round;
  const eliminated = new Set(phaseData?.eliminatedIds || []);

  if (phase === Phase.REVEAL) {
    const survivors = (phaseData?.survivors || [])
      .map((id) => teams.find((t) => t.teamId === id)?.name)
      .filter(Boolean);
    const declaration = phaseData?.declaration;
    const declarer = declaration ? teams.find((t) => t.teamId === declaration.teamId) : null;
    return (
      <div className="flex min-h-dvh flex-col items-center justify-center gap-6 p-10">
        <h1 className="max-w-4xl text-center font-display text-4xl text-white">{phaseData?.list?.text}</h1>
        <CadeiaGrid items={phaseData?.list?.items} picked={phaseData?.picked} correct={phaseData?.correct} />
        <div className="flex flex-col items-center gap-2 text-center animate-pop-in">
          {declaration && (
            <div
              className={`rounded-full px-6 py-2 font-display text-2xl ${
                declaration.remaining === 0 ? 'bg-success/15 text-success' : 'bg-danger/15 text-danger'
              }`}
            >
              {declaration.remaining === 0
                ? `${declarer?.name} fechou a lista no momento certo: +${declaration.delta}`
                : `${declarer?.name} fechou cedo demais — faltavam ${declaration.remaining}: ${declaration.delta}`}
            </div>
          )}
          {survivors.length > 0 ? (
            <div className="font-display text-3xl text-success">
              Sobreviveram: {survivors.join(', ')} — +{phaseData?.survivorPoints} cada
            </div>
          ) : (
            <div className="font-display text-3xl text-white/60">Caíram todos nos intrusos</div>
          )}
        </div>
      </div>
    );
  }

  // QUESTION: grelha viva + de quem é a vez
  return (
    <div className="flex min-h-dvh flex-col items-center justify-center gap-6 p-10">
      <div className="text-center animate-slide-up">
        <div className="text-sm font-bold uppercase tracking-[0.3em] text-accent">
          A Cadeia · lista {round.questionNumber}/{round.totalQuestions}
        </div>
        <h1 className="max-w-4xl font-display text-4xl text-white">{phaseData?.list?.text}</h1>
        <p className="mt-1 text-white/60">Há intrusos na grelha — escolham com cuidado</p>
      </div>
      <div className="flex items-center gap-4">
        <div className="rounded-full bg-accent/15 px-6 py-2 font-display text-2xl text-accent animate-pop-in">
          Vez de: {phaseData?.currentTeamName}
        </div>
        {round.deadline && <TimerRing deadline={round.deadline} totalMs={round.durationMs} size={56} />}
      </div>
      <CadeiaGrid items={phaseData?.list?.items} picked={phaseData?.picked} />
      {eliminated.size > 0 && (
        <div className="text-white/50">
          Fora da lista:{' '}
          {[...eliminated].map((id) => teams.find((t) => t.teamId === id)?.name).filter(Boolean).join(', ')}
        </div>
      )}
    </div>
  );
}

export const ROUND_SCENES = {
  fastFinger: FastFingerScene,
  ordering: OrderingScene,
  memory: MemoryScene,
  streak: StreakScene,
  pointThief: PointThiefScene,
  buzzQueue: BuzzQueueScene,
  highStakes: HighStakesScene,
  dart: DartScene,
  batoteiro: BatoteiroScene,
  interprete: InterpreteScene,
  confianca: ConfiancaScene,
  cadeia: CadeiaScene,
  bomb: BombScene,
  reflex: ReflexScene,
  wheel: WheelScene,
  finalCountdown: FinalCountdownScene,
};

export function sceneFor(roundType) {
  return ROUND_SCENES[roundType] || QuestionScene;
}
