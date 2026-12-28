import { displayEvent } from '../../net/socket';
import { Phase } from '../../net/protocol';
import { useStore } from '../../state/store';
import { t } from '../../i18n';
import { TimerRing } from '../../ui/TimerRing';
import { QuestionScene } from '../QuestionScene';
import { SceneHeader, StageShell } from '../StageShell';
import { TeamStrip } from '../TeamStrip';
import { Wheel } from '../Wheel';
import { OptionGrid, WordByWord, outcomeText, questionNote, revealText, scopeText, stepText, wheelOptions } from '../wheelParts';

// ── Roleta da Sorte (TV clássica): gira até ao desafio e mostra cada passo ──
const CHIP = {
  roxo: { background: '#8E44AD', color: '#ffffff' },
  amarelo: { background: '#F9CA24', color: '#0b0e2a' },
};
const chipOf = (effect) => CHIP[effect?.color] || CHIP.amarelo;

// Contagem da corrida de toques.
function TapBars({ taps }) {
  const teams = useStore((s) => s.teams);
  const top = Math.max(40, ...Object.values(taps));
  return (
    <div className="flex w-full max-w-4xl flex-col gap-2">
      {teams.map((team) => (
        <div key={team.teamId} className="flex items-center gap-4">
          <span className="w-52 truncate text-right font-bold">{team.name}</span>
          <div className="h-8 flex-1 overflow-hidden rounded-full bg-stage-900">
            <div className="h-full rounded-full bg-accent transition-[width] duration-200" style={{ width: `${((taps[team.teamId] || 0) / top) * 100}%` }} />
          </div>
          <span className="w-14 font-display text-2xl tabular-nums text-accent">{taps[team.teamId] || 0}</span>
        </div>
      ))}
    </div>
  );
}

function SpinScene({ round }) {
  const { spinnerName, effects, resultEffectId, spun, landed, effect } = round.phaseData || {};
  const header = <SceneHeader label={t('Roleta da Sorte', 'Wheel of Fortune')} />;

  // roleta parou → cartão grande com o que saiu + as regras
  if (landed && effect) {
    return (
      <StageShell header={header} bodyClassName="gap-8">
        <div className="text-sm font-bold uppercase tracking-[0.3em] text-white/50 animate-slide-up">{t('A roleta parou em…', 'The wheel landed on…')}</div>
        <div className="rounded-3xl px-12 py-6 font-display text-hero shadow-2xl animate-pop-in" style={chipOf(effect)}>🎡 {effect.label}</div>
        <div className="rounded-full px-5 py-1.5 text-sm font-bold uppercase tracking-widest" style={chipOf(effect)}>{scopeText(effect.color)}</div>
        <p className="max-w-4xl text-center font-display text-3xl leading-snug text-white animate-slide-up">{effect.desc}</p>
        {round.deadline && <TimerRing deadline={round.deadline} totalMs={round.durationMs} size={72} />}
      </StageShell>
    );
  }

  return (
    <StageShell header={header} bodyClassName="gap-8">
      <div className="text-center animate-slide-up">
        <div className="text-sm font-bold uppercase tracking-[0.3em] text-accent">{spun ? t('A roleta gira para', 'The wheel spins for') : t('Vez de girar:', 'Up to spin:')}</div>
        <h1 className="font-display text-hero text-white">{spinnerName}</h1>
      </div>
      <Wheel effects={effects || []} resultEffectId={resultEffectId} spinning={!!spun} onDone={() => displayEvent('wheelDone')} />
      {!spun ? (
        <p className="font-display text-2xl text-accent animate-pulse">
          {t(`${spinnerName} — carrega no telemóvel para GIRAR! 🎡`, `${spinnerName} — tap your phone to SPIN! 🎡`)}
        </p>
      ) : (
        <div className="flex flex-wrap justify-center gap-x-6 gap-y-2 text-sm font-bold uppercase tracking-widest text-white/60 animate-slide-up">
          {['roxo', 'amarelo'].map((color) => (
            <span key={color}><span className="mr-2 inline-block size-3 rounded-full" style={{ background: CHIP[color].background }} />{scopeText(color)}</span>
          ))}
        </div>
      )}
    </StageShell>
  );
}

export function WheelScene({ round }) {
  const teams = useStore((s) => s.teams);
  const liveTaps = useStore((s) => s.wheelTaps);
  const lastQuestion = useStore((s) => s.lastQuestion);
  if (round.phase === Phase.WHEEL) return <SpinScene round={round} />;

  const data = round.phaseData || {};
  const { effect } = data;
  const nameOf = (id) => teams.find((team) => team.teamId === id)?.name || '?';
  const isReveal = round.phase === Phase.REVEAL;
  const note = (text) => <div className="rounded-full px-6 py-3 font-display text-xl animate-pop-in" style={chipOf(effect)}>🎡 {text}</div>;

  // pergunta à vista de todos: a cena normal chega
  if ((round.phase === Phase.QUESTION && !data.words && !data.peek) || (isReveal && data.questionId)) {
    return <QuestionScene round={round} extraContent={note(`${effect?.label} · ${questionNote(data, nameOf)}`)} extraReveal={isReveal && note(outcomeText(data, nameOf))} />;
  }

  const step = round.phase === Phase.CHALLENGE ? stepText(data, nameOf) : null;
  const text = step?.text ?? (isReveal ? revealText(data) : data.question?.text);
  const options = wheelOptions(round, lastQuestion);
  const taps = data.step === 'taps' ? liveTaps || data.taps : data.outcome?.taps;
  const hint = isReveal ? outcomeText(data, nameOf) : step ? step.hint : questionNote(data, nameOf);
  return (
    <StageShell
      header={
        <SceneHeader
          label={`${t('Roleta da Sorte', 'Wheel of Fortune')} · ${effect?.label}${step?.kicker ? ` · ${step.kicker}` : ''}`}
          right={!isReveal && round.deadline ? <TimerRing deadline={round.deadline} totalMs={round.durationMs} size={92} /> : null}
        />
      }
      rail={<TeamStrip reveal={isReveal ? data.perTeam : null} />}
    >
      <h1 key={text} className="max-w-5xl text-center font-display text-question text-white animate-slide-up">
        {data.words ? <WordByWord round={round} text={text} everyMs={data.words.everyMs} /> : text}
      </h1>
      {options && <div className="w-full max-w-5xl"><OptionGrid {...options} /></div>}
      {taps && <TapBars taps={taps} />}
      {hint && note(hint)}
    </StageShell>
  );
}
