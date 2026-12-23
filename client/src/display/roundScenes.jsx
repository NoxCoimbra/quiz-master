/* eslint-disable react-refresh/only-export-components */
import { Phase } from '../net/protocol';
import { ANSWER_LABELS } from '../config';
import { useStore } from '../state/store';
import { displayEvent } from '../net/socket';
import { t } from '../i18n';
import { QuestionScene, SpeedRanking } from './QuestionScene';
import { StageShell, SceneHeader } from './StageShell';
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
    <StageShell
      header={
        <SceneHeader
          label={t(`Ordenação ${round.questionNumber}/${round.totalQuestions}`, `Ordering ${round.questionNumber}/${round.totalQuestions}`)}
          right={
            !isReveal && round.deadline ? (
              <TimerRing deadline={round.deadline} totalMs={round.durationMs} size={92} />
            ) : null
          }
        />
      }
      rail={<TeamStrip reveal={round.phaseData?.perTeam || null} />}
    >
      <h1 className="max-w-5xl text-center font-display text-question text-white animate-slide-up">
        {question?.text}
      </h1>

      {question?.media && (
        <div className="flex min-h-0 w-full justify-center animate-pop-in">
          <MediaFrame media={question.media} sizing="max-h-[30vh] max-w-[80vw]" />
        </div>
      )}

      <div className="flex w-full max-w-3xl flex-col gap-3">
        {display.map(({ optionIndex, position }, i) => (
          <div
            key={optionIndex}
            className={`flex items-center gap-4 rounded-2xl px-6 py-3 font-bold text-option text-white shadow-lg ${ANSWER_BG[optionIndex % 4]} ${
              isReveal ? 'animate-slide-up' : ''
            }`}
            style={isReveal ? { animationDelay: `${i * 200}ms` } : undefined}
          >
            {position !== null && (
              <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-white font-display text-stage-950">
                {t(`${position + 1}º`, `${position + 1}`)}
              </span>
            )}
            <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-black/25 font-display">
              {ANSWER_LABELS[optionIndex % 4]}
            </span>
            <span>{question?.options?.[optionIndex]}</span>
          </div>
        ))}
      </div>
    </StageShell>
  );
}

// ── Memória: fase MEDIA em fullscreen; a TV reporta o fim do vídeo ────
function MemoryScene({ round }) {
  if (round.phase === Phase.MEDIA) {
    return (
      <div className="flex h-dvh flex-col items-center justify-center gap-6 p-10">
        <div className="text-sm font-bold uppercase tracking-[0.3em] text-accent animate-pulse">
          {t('Atenção ao ecrã', 'Eyes on the screen')}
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
    <StageShell
      header={
        <SceneHeader
          label={t(`Verdadeiro ou Falso · ${round.questionNumber}/${round.totalQuestions}`, `True or False · ${round.questionNumber}/${round.totalQuestions}`)}
          right={
            !isReveal && round.deadline ? (
              <TimerRing deadline={round.deadline} totalMs={round.durationMs} size={92} />
            ) : null
          }
        />
      }
      rail={<TeamStrip reveal={perTeam || null} />}
      bodyClassName="gap-10"
    >
      <h1 className="max-w-4xl text-center font-display text-hero text-white animate-slide-up">
        {question?.text}
      </h1>

      <div className="flex flex-wrap justify-center gap-4 lg:gap-8">
          <div
            className={`rounded-3xl px-10 py-6 font-display text-question transition-all duration-500 ${
              isReveal
                ? correct === true
                  ? 'bg-success text-white ring-4 ring-white scale-110'
                  : 'bg-stage-800 text-white/30'
                : 'bg-success/80 text-white'
            }`}
          >
            {t('✓ VERDADEIRO', '✓ TRUE')}
          </div>
          <div
            className={`rounded-3xl px-10 py-6 font-display text-question transition-all duration-500 ${
              isReveal
                ? correct === false
                  ? 'bg-danger text-white ring-4 ring-white scale-110'
                  : 'bg-stage-800 text-white/30'
                : 'bg-danger/80 text-white'
            }`}
          >
            {t('✗ FALSO', '✗ FALSE')}
          </div>
      </div>

      {hotTeams.length > 0 && (
        <div className="flex flex-wrap justify-center gap-4">
          {hotTeams.map(({ team, streak }) => (
            <div key={team.teamId} className="flex items-center gap-2 rounded-full bg-stage-800 px-4 py-2 animate-pop-in">
              <span>🔥</span>
              <span className="font-bold">{team.name}</span>
              <span className="font-display text-accent">{streak}</span>
            </div>
          ))}
        </div>
      )}
    </StageShell>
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
      <StageShell
        header={<SceneHeader label={t('O Ladrão de Pontos', 'The Point Thief')} />}
        rail={<TeamStrip />}
        bodyClassName="gap-10"
      >
        {!done ? (
          <>
            <div className="text-8xl animate-bounce">🥷</div>
            <div className="text-center animate-slide-up">
              <div className="text-sm font-bold uppercase tracking-[0.3em] text-accent">{t('Primeiro a acertar', 'First to get it right')}</div>
              <h1 className="font-display text-hero text-white">{thiefName}</h1>
              <p className="mt-3 text-xl text-white/60">{t(`está a escolher a quem roubar ${amount} pontos…`, `is choosing who to steal ${amount} points from…`)}</p>
            </div>
          </>
        ) : done.skipped ? (
          <div className="text-center animate-pop-in">
            <h1 className="font-display text-question text-white/60">{t('O ladrão adormeceu — ninguém foi roubado', 'The thief dozed off — nobody got robbed')}</h1>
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
      </StageShell>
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
            <span className="font-display text-xl text-stage-950">{t(`${thief.name} foi a mais rápida — vai roubar!`, `${thief.name} was fastest — time to steal!`)}</span>
          </div>
        ) : round.phase === Phase.REVEAL ? (
          <div className="font-display text-xl text-white/50">{t('Ninguém acertou — ninguém rouba', 'Nobody got it — nobody steals')}</div>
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
            {t(`${active.name} a responder · vale ${queueState.currentValue}`, `${active.name} answering · worth ${queueState.currentValue}`)}
          </span>
        </div>
      )}
      {(queueState.queue || []).map(({ teamId, position }) => {
        const team = teams.find((t) => t.teamId === teamId);
        return team ? (
          <div key={teamId} className="flex items-center gap-2 rounded-full bg-stage-800 px-4 py-2 animate-pop-in">
            <span className="font-display text-accent">{t(`${position}º`, `#${position}`)}</span>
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
          {t('🔴 Carreguem no botão vermelho!', '🔴 Hit the red button!')}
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
      <StageShell header={<SceneHeader label={t('Apostas Altas', 'High Stakes')} />} bodyClassName="gap-10">
        <div className="text-7xl animate-pop-in">🎰</div>
        <div className="text-center animate-slide-up">
          <div className="text-sm font-bold uppercase tracking-[0.3em] text-accent">{t('A categoria é…', 'The category is…')}</div>
          <h1 className="font-display text-hero text-white">{round.phaseData?.category}</h1>
          <p className="mt-4 text-xl text-white/60">{t('Façam as vossas apostas nos telemóveis', 'Place your bets on your phones')}</p>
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
      </StageShell>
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
      <StageShell className="bg-danger/20" rail={<TeamStrip />} bodyClassName="gap-8">
        <div className="text-9xl animate-shake">💥</div>
        <div className="text-center animate-pop-in">
          <h1 className="font-display text-hero text-danger">BOOM!</h1>
          <p className="mt-4 text-3xl text-white">
            {t('A bomba explodiu nas mãos de ', 'The bomb blew up in the hands of ')}<span className="font-display text-accent">{holderName}</span>
          </p>
          <div className="mt-2 font-display text-4xl text-danger">{t(`−${penalty} pontos`, `−${penalty} points`)}</div>
        </div>
        <p className="text-white/40 animate-pulse">
          {round.phaseData.isLastBomb ? t('Fim das bombas…', 'No more bombs…') : t('Próxima bomba a caminho…', 'Next bomb incoming…')}
        </p>
      </StageShell>
    );
  }

  const holderTeamId = round.phaseData?.holderTeamId;
  const holder = teams.find((t) => t.teamId === holderTeamId);
  const question = round.phaseData?.question || (round.phase === Phase.PASS_PICK ? null : lastQuestion);
  const isPassing = round.phase === Phase.PASS_PICK;

  return (
    <StageShell
      header={
        <SceneHeader
          label={t(`💣 Bomba ${round.phaseData?.bombNumber}/${round.phaseData?.bombs}`, `💣 Bomb ${round.phaseData?.bombNumber}/${round.phaseData?.bombs}`)}
          right={
            <div className="rounded-full bg-danger/20 px-4 py-1 text-sm font-bold text-danger animate-pulse">
              {t('rastilho aceso — ninguém sabe quanto falta', "fuse lit — nobody knows how long it's got")}
            </div>
          }
        />
      }
      rail={<TeamStrip />}
      bodyClassName="gap-8"
    >
        {holder && (
          <div className="flex items-center gap-4 animate-pop-in">
            <div className="text-6xl animate-bounce">💣</div>
            <div>
              <div className="text-sm uppercase tracking-widest text-white/50">{t('com a bomba', 'holding the bomb')}</div>
              <div className="font-display text-4xl text-accent">{holder.name}</div>
            </div>
          </div>
        )}

        {isPassing ? (
          <div className="text-center animate-slide-up">
            <h1 className="font-display text-4xl text-success">{t('Certa! ✅', 'Correct! ✅')}</h1>
            <p className="mt-2 text-xl text-white/70">
              {t('💣 A bomba salta para ', '💣 The bomb jumps to ')}<span className="font-display text-danger">{round.phaseData?.toName || holder?.name}</span>!
            </p>
          </div>
        ) : question ? (
          <>
            <h1 className="max-w-4xl text-center font-display text-question text-white animate-slide-up">
              {question.text}
            </h1>
            {question.media && (
              <div className="flex min-h-0 w-full justify-center animate-pop-in">
                {/* só imagens chegam aqui — o sorteio da bomba exclui áudio/vídeo */}
                <MediaFrame media={question.media} sizing="max-h-[28vh] max-w-[70vw]" />
              </div>
            )}
            <div className="grid w-full max-w-4xl grid-cols-1 gap-3 sm:grid-cols-2">
              {(question.options || []).map((option, i) => (
                <div key={i} className={`flex items-center gap-3 rounded-2xl px-5 py-3 font-bold text-option text-white ${ANSWER_BG[i % 4]}`}>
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
          <p className="text-2xl text-white/60 animate-pulse">{t('A bomba anda de mão em mão…', 'The bomb is going from hand to hand…')}</p>
        )}
    </StageShell>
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
    <StageShell
      header={
        <SceneHeader
          label={t(`Reflexo · ${flash?.flashNo || round.phaseData?.flashNo || 0}/${flash?.of || round.phaseData?.of || 0}`, `Reflex · ${flash?.flashNo || round.phaseData?.flashNo || 0}/${flash?.of || round.phaseData?.of || 0}`)}
        />
      }
      rail={<TeamStrip />}
      bodyClassName="gap-10"
    >
      <div className="flex flex-wrap items-center justify-center gap-4 lg:gap-8">
        <div className="rounded-3xl bg-stage-800 px-8 py-6 font-display text-hero text-white shadow-xl animate-pop-in lg:px-12 lg:py-10">
          {left}
        </div>
        <div className={`font-display text-6xl ${result ? (isMatch ? 'text-success' : 'text-danger') : 'text-white/40'}`}>
          {result ? (isMatch ? '=' : '≠') : '?'}
        </div>
        <div className="rounded-3xl bg-stage-800 px-8 py-6 font-display text-hero text-white shadow-xl animate-pop-in lg:px-12 lg:py-10">
          {right}
        </div>
      </div>

      {result ? (
        isMatch ? (
          <div className="font-display text-3xl text-success animate-pop-in">
            {winner ? t(`${winner.name} foi mais rápida! 🎉`, `${winner.name} was fastest! 🎉`) : t('Combinava — ninguém carregou!', 'It was a match — nobody pressed!')}
          </div>
        ) : (
          <div className="font-display text-3xl text-danger animate-pop-in">{t('Não combinava! ⚠️', 'Not a match! ⚠️')}</div>
        )
      ) : (
        <div className="font-display text-2xl text-accent animate-pulse">{t('Combina? Carreguem no vermelho!', 'A match? Hit the red button!')}</div>
      )}
    </StageShell>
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
      const scope = effect.color === 'roxo' ? t('Só para quem girou', 'Only for the spinner') : t('Para TODAS as equipas', 'For ALL teams');
      return (
        <StageShell header={<SceneHeader label={t('Roleta da Sorte', 'Wheel of Fortune')} />} bodyClassName="gap-8">
          <div className="text-sm font-bold uppercase tracking-[0.3em] text-white/50 animate-slide-up">{t('A roleta parou em…', 'The wheel landed on…')}</div>
          <div className="rounded-3xl px-12 py-6 font-display text-hero shadow-2xl animate-pop-in" style={chipStyle}>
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
        </StageShell>
      );
    }

    return (
      <StageShell header={<SceneHeader label={t('Roleta da Sorte', 'Wheel of Fortune')} />} bodyClassName="gap-8">
        <div className="text-center animate-slide-up">
          <div className="text-sm font-bold uppercase tracking-[0.3em] text-accent">
            {spun ? t('A roleta gira para', 'The wheel spins for') : t('Vez de girar:', 'Up to spin:')}
          </div>
          <h1 className="font-display text-hero text-white">{spinnerName}</h1>
        </div>
        <Wheel
          effects={effects || []}
          resultEffectId={resultEffectId}
          spinning={!!spun}
          onDone={() => displayEvent('wheelDone')}
        />
        {!spun ? (
          <p className="font-display text-2xl text-accent animate-pulse">
            {t(`${spinnerName} — carrega no telemóvel para GIRAR! 🎡`, `${spinnerName} — tap your phone to SPIN! 🎡`)}
          </p>
        ) : (
          <div className="flex flex-wrap justify-center gap-x-6 gap-y-2 text-sm font-bold uppercase tracking-widest text-white/60 animate-slide-up">
            <span><span className="mr-2 inline-block size-3 rounded-full" style={{ background: '#8E44AD' }} />{t('Roxo: só para quem girou', 'Purple: only for the spinner')}</span>
            <span><span className="mr-2 inline-block size-3 rounded-full" style={{ background: '#F9CA24' }} />{t('Amarelo: para todas as equipas', 'Yellow: for all teams')}</span>
          </div>
        )}
      </StageShell>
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
            {t(`🎡 ${effect.label} aplicado!`, `🎡 ${effect.label} applied!`)}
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
      className="flex h-dvh flex-col p-6"
      style={{ background: 'radial-gradient(ellipse at 50% 20%, #4a0b14 0%, #22050b 55%, #12030a 100%)' }}
    >
      <div className="flex items-center justify-between">
        <div className="font-display text-2xl text-danger">{t('💀 A CONTAGEM FINAL', '💀 THE FINAL COUNTDOWN')}</div>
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
      <StageShell header={<SceneHeader label={t('Lança o Dardo', 'Throw the Dart')} />} bodyClassName="gap-10">
        <div className="text-center animate-slide-up">
          <div className="text-sm font-bold uppercase tracking-[0.3em] text-accent">{t('Dardo em jogo', 'Dart in play')}</div>
          <h1 className="font-display text-hero text-white">{phaseData?.throwerName}</h1>
          <p className="mt-2 text-xl text-white/60">{t('carrega no vermelho quando o alvo estiver na presa certa…', 'hit the red button when the target is on the right prey…')}</p>
        </div>
        {round.deadline && <TimerRing deadline={round.deadline} totalMs={round.durationMs} size={72} />}
        <DartLivesRow lives={phaseData?.lives} targetTeamId={dartTarget} />
      </StageShell>
    );
  }

  if (phase === Phase.REVEAL) {
    const result = phaseData?.dartResult;
    const target = result?.targetTeamId ? teams.find((t) => t.teamId === result.targetTeamId) : null;
    return (
      <StageShell
        header={<SceneHeader label={t(`Lança o Dardo · ${round.questionNumber}/${round.totalQuestions}`, `Throw the Dart · ${round.questionNumber}/${round.totalQuestions}`)} />}
        bodyClassName="gap-8"
      >
          {result?.wasted && (
            <div className="text-center animate-pop-in">
              <h1 className="font-display text-question text-white/60">{t('O dardo perdeu-se no ar', 'The dart vanished into thin air')}</h1>
            </div>
          )}
          {result && !result.wasted && (
            <div className="text-center animate-pop-in">
              {result.selfHit && (
                <div className="mb-3 inline-block rounded-full bg-danger/15 px-5 py-1 font-display text-xl text-danger">
                  {t('Autogolo', 'Own goal')}
                </div>
              )}
              <h1 className="font-display text-question text-white">
                <span className="text-danger">{target?.name}</span>
                {result.selfHit
                  ? result.eliminated
                    ? t(' acertou na própria equipa — eliminada', ' hit their own team — eliminated')
                    : t(' acertou na própria equipa — perdeu uma vida', ' hit their own team — lost a life')
                  : result.eliminated
                    ? t(' foi eliminada', ' is eliminated')
                    : t(' perdeu uma vida', ' lost a life')}
              </h1>
              {result.eliminated && result.penalty > 0 && (
                <div className="mt-2 font-display text-3xl text-danger">{t(`−${result.penalty} pontos`, `−${result.penalty} points`)}</div>
              )}
            </div>
          )}
          {!result && (
            <div className="text-center animate-pop-in">
              <h1 className="font-display text-3xl text-white/60">{t('Ninguém acertou — o dardo fica na caixa', 'Nobody got it — the dart stays in the box')}</h1>
              <p className="mt-2 text-white/50">
                {t('Resposta certa: ', 'Correct answer: ')}<span className="font-bold text-success">{lastQuestion?.options?.[phaseData?.correct]}</span>
              </p>
            </div>
          )}
          <DartLivesRow lives={phaseData?.lives} targetTeamId={null} />
      </StageShell>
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
    <StageShell header={<SceneHeader label={t('O Batoteiro', 'The Cheater')} />} bodyClassName="gap-10">
      <div className="text-center animate-slide-up">
        <div className="text-sm font-bold uppercase tracking-[0.3em] text-accent">{t('Votação', 'Vote')}</div>
        <h1 className="font-display text-hero text-white">{t('Quem é o batoteiro?', "Who's the cheater?")}</h1>
        <p className="mt-2 text-xl text-white/60">{t('Uma destas equipas recebeu a resposta no telemóvel', 'One of these teams got the answer on their phone')}</p>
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
                {voted ? t('votou', 'voted') : t('a decidir', 'deciding')}
              </div>
              {team && <div className="text-sm text-white/50">{team.score} pts</div>}
            </div>
          );
        })}
      </div>
    </StageShell>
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
        <StageShell header={<SceneHeader label={t('O Batoteiro', 'The Cheater')} />} bodyClassName="text-center">
          <h1 className="font-display text-question text-white/60">{t('O batoteiro saiu do jogo', 'The cheater left the game')}</h1>
        </StageShell>
      );
    }

    const batoteiro = teams.find((t) => t.teamId === done.batoteiroId);
    const caught = done.caughtBy?.length > 0;
    const catcherNames = (done.caughtBy || [])
      .map((id) => teams.find((t) => t.teamId === id)?.name)
      .filter(Boolean);

    return (
      <StageShell header={<SceneHeader label={t('O Batoteiro', 'The Cheater')} />} bodyClassName="text-center">
        <div
          className={`inline-block rounded-full px-6 py-2 font-display text-2xl animate-pop-in ${
            caught ? 'bg-success/15 text-success' : 'bg-danger/15 text-danger'
          }`}
        >
          {caught ? t('Apanhado', 'Caught') : t('Escapou', 'Got away')}
        </div>
        <h1 className="font-display text-hero text-white animate-slide-up">
          {t('O batoteiro era ', 'The cheater was ')}<span className="text-danger">{batoteiro?.name || done.batoteiroName}</span>
        </h1>
        <p className="text-xl text-white/60">
          {done.batoteiroCorrect
            ? t('Usou a batota e acertou na pergunta', 'Used the cheat and got it right')
            : t('Errou a pergunta — de propósito?', 'Got it wrong — on purpose?')}
        </p>
        {/* apanhado e fugido são estados EXCLUSIVOS — nunca mostrar os dois */}
        {caught ? (
          <>
            <div className="rounded-2xl bg-success/15 px-6 py-3 font-display text-2xl text-success animate-pop-in">
              {t(`Apanhado por ${catcherNames.join(', ')} — +${done.catchPoints} cada`, `Caught by ${catcherNames.join(', ')} — +${done.catchPoints} each`)}
            </div>
            <div className="text-lg text-white/50">{t('Sem bónus de fuga: foi desmascarado', 'No escape bonus: unmasked')}</div>
          </>
        ) : (
          <>
            <div className="rounded-2xl bg-stage-900/70 px-6 py-3 font-display text-2xl text-white/70">
              {t('Ninguém o apanhou!', 'Nobody caught them!')}
            </div>
            {done.bonus > 0 ? (
              <div className="font-display text-3xl text-accent animate-pop-in">
                {t(`Bónus de fuga: +${done.bonus} (${done.fooled} equipa(s) enganada(s))`, `Escape bonus: +${done.bonus} (${done.fooled} ${done.fooled === 1 ? 'team' : 'teams'} fooled)`)}
              </div>
            ) : (
              <div className="text-lg text-white/50">{t('Mas também ninguém votou — fuga sem prémio', 'But nobody voted either — no prize for the escape')}</div>
            )}
          </>
        )}
      </StageShell>
    );
  }

  // QUESTION + REVEAL: cena genérica com o aviso de que há um batoteiro à solta
  return (
    <QuestionScene
      round={round}
      extraContent={
        <div className="rounded-full border border-accent/40 bg-accent/10 px-6 py-2 font-display text-lg text-accent animate-pop-in">
          {t('Uma destas equipas recebeu a resposta no telemóvel', 'One of these teams got the answer on their phone')}
        </div>
      }
      extraReveal={
        <div className="rounded-full border border-accent/40 bg-accent/10 px-6 py-2 font-display text-lg text-accent animate-pop-in">
          {t('E agora: quem foi o batoteiro? Votação nos telemóveis', 'So: who was the cheater? Vote on your phones')}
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
          {t(`${phaseData?.describerName || 'Alguém'} está a descrever — atenção às palavras proibidas`, `${phaseData?.describerName || 'Someone'} is describing — watch for the forbidden words`)}
        </div>
      }
      extraReveal={
        phaseData?.describerDelta > 0 ? (
          <div className="rounded-full bg-success/15 px-6 py-2 font-display text-xl text-success animate-pop-in">
            {t(`${phaseData?.nCorrect} equipa(s) acertou(aram) — quem descreveu leva +${phaseData.describerDelta}`, `${phaseData?.nCorrect} ${phaseData?.nCorrect === 1 ? 'team' : 'teams'} got it — the describer earns +${phaseData.describerDelta}`)}
          </div>
        ) : (
          <div className="rounded-full bg-stage-900/70 px-6 py-2 font-display text-xl text-white/60 animate-pop-in">
            {t('Ninguém acertou pela descrição', 'Nobody got it from the description')}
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
    return <div className="font-display text-2xl text-white/50 animate-slide-up">{t('Ninguém arriscou! 😴', 'Nobody took the risk! 😴')}</div>;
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
          {t('Respondam e digam quão certos estão — a confiança é a aposta', 'Answer and say how sure you are — your confidence is the bet')}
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
    <div className="grid w-full max-w-5xl grid-cols-2 gap-3 sm:grid-cols-3">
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
      <StageShell header={<SceneHeader label={t(`A Cadeia · lista ${round.questionNumber}/${round.totalQuestions}`, `The Chain · list ${round.questionNumber}/${round.totalQuestions}`)} />}>
        <h1 className="max-w-4xl text-center font-display text-question text-white">{phaseData?.list?.text}</h1>
        <CadeiaGrid items={phaseData?.list?.items} picked={phaseData?.picked} correct={phaseData?.correct} />
        <div className="flex flex-col items-center gap-2 text-center animate-pop-in">
          {declaration && (
            <div
              className={`rounded-full px-6 py-2 font-display text-2xl ${
                declaration.remaining === 0 ? 'bg-success/15 text-success' : 'bg-danger/15 text-danger'
              }`}
            >
              {declaration.remaining === 0
                ? t(`${declarer?.name} fechou a lista no momento certo: +${declaration.delta}`, `${declarer?.name} closed the list at just the right time: +${declaration.delta}`)
                : t(`${declarer?.name} fechou cedo demais — faltavam ${declaration.remaining}: ${declaration.delta}`, `${declarer?.name} closed too early — ${declaration.remaining} still left: ${declaration.delta}`)}
            </div>
          )}
          {survivors.length > 0 ? (
            <div className="font-display text-3xl text-success">
              {t(`Sobreviveram: ${survivors.join(', ')} — +${phaseData?.survivorPoints} cada`, `Survived: ${survivors.join(', ')} — +${phaseData?.survivorPoints} each`)}
            </div>
          ) : (
            <div className="font-display text-3xl text-white/60">{t('Caíram todos nos intrusos', 'Everyone fell for the intruders')}</div>
          )}
        </div>
      </StageShell>
    );
  }

  // QUESTION: grelha viva + de quem é a vez
  return (
    <StageShell header={<SceneHeader label={t(`A Cadeia · lista ${round.questionNumber}/${round.totalQuestions}`, `The Chain · list ${round.questionNumber}/${round.totalQuestions}`)} />}>
      <div className="text-center animate-slide-up">
        <h1 className="max-w-4xl font-display text-question text-white">{phaseData?.list?.text}</h1>
        <p className="mt-1 text-white/60">{t('Há intrusos na grelha — escolham com cuidado', 'There are intruders in the grid — choose carefully')}</p>
      </div>
      <div className="flex items-center gap-4">
        <div className="rounded-full bg-accent/15 px-6 py-2 font-display text-2xl text-accent animate-pop-in">
          {t(`Vez de: ${phaseData?.currentTeamName}`, `Turn: ${phaseData?.currentTeamName}`)}
        </div>
        {round.deadline && <TimerRing deadline={round.deadline} totalMs={round.durationMs} size={56} />}
      </div>
      <CadeiaGrid items={phaseData?.list?.items} picked={phaseData?.picked} />
      {eliminated.size > 0 && (
        <div className="text-white/50">
          {t('Fora da lista:', 'Out of the list:')}{' '}
          {[...eliminated].map((id) => teams.find((t) => t.teamId === id)?.name).filter(Boolean).join(', ')}
        </div>
      )}
    </StageShell>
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
