import { Phase } from '../../../net/protocol';
import { useStore } from '../../../state/store';
import { t } from '../../../i18n';
import { TimerRing } from '../../../ui/TimerRing';
import { OptionGrid, WordByWord, outcomeText, questionNote, revealText, scopeText, stepText, wheelOptions } from '../../../display/wheelParts';
import { THEME } from '../../theme';
import { ChoiceHud } from '../choiceHudBar';
import { PANEL, QuestionBar } from '../hud';

const COLORS = THEME.rounds.wheel;
const chip = (color) => (color === 'roxo' ? { background: COLORS.roxo, color: COLORS.roxoText } : { background: COLORS.amarelo, color: COLORS.amareloText });

// Nome do desafio + uma linha: o que se faz agora, ou o que aconteceu.
function Note({ effect, children }) {
  return (
    <div className="flex max-w-full items-stretch self-center overflow-hidden rounded-[1.6rem] font-display text-[clamp(1rem,min(1vw+0.5rem,3vh),1.8rem)] leading-tight shadow-xl animate-pop-in">
      <span className="flex shrink-0 items-center px-5 py-1.5" style={chip(effect.color)}>{effect.label}</span>
      <span className="flex min-w-0 items-center bg-stage-950/95 px-5 py-1.5 text-white">{children}</span>
    </div>
  );
}

function SpinHud({ round, data, name }) {
  if (data.landed && data.effect) {
    return (
      <div className="px-[3vw] py-[2.5vh]">
        <div className={`${PANEL} flex h-[21vh] items-center gap-[2vw] px-[1.6vw]`}>
          <div
            className="flex h-[17vh] max-w-[34vw] shrink-0 items-center rounded-[1.6rem] px-[2vw] text-center font-display text-[clamp(1.7rem,3.2vw,4.6rem)] leading-[1.05] shadow-xl animate-pop-in"
            style={chip(data.effect.color)}
          >
            {data.effect.label}
          </div>
          <div className="min-w-0 flex-1 animate-slide-up">
            <div className="text-[clamp(0.75rem,0.5vw+0.5rem,1.15rem)] font-bold uppercase tracking-[0.2em] text-accent">{scopeText(data.effect.color)}</div>
            <p className={`font-display leading-[1.15] text-white ${data.effect.desc.length > 95 ? 'text-[clamp(0.9rem,min(1.15vw+0.35rem,3.4vh),2.2rem)]' : 'text-[clamp(1.1rem,min(1.4vw+0.45rem,4.4vh),2.5rem)]'}`}>{data.effect.desc}</p>
          </div>
          {round.deadline && <TimerRing deadline={round.deadline} totalMs={round.durationMs} size={92} />}
        </div>
      </div>
    );
  }
  return (
    <div className="px-[3vw] py-[2.5vh]">
      <QuestionBar
        kicker={`${t('Giro', 'Spin')} ${data.spinNumber}/${data.spins}`}
        text={data.spun ? t(`${name} puxou a alavanca…`, `${name} pulled the lever…`) : t(`${name}: carrega no telemóvel para GIRAR!`, `${name}: tap your phone to SPIN!`)}
        round={round}
        showTimer={!data.spun}
      />
      <div className="mt-[1.5vh] flex justify-center gap-4 text-[clamp(0.85rem,0.6vw+0.45rem,1.3rem)] font-bold">
        {['roxo', 'amarelo'].map((color) => (
          <span key={color} className="rounded-full px-5 py-1 shadow-lg" style={chip(color)}>{scopeText(color)}</span>
        ))}
      </div>
    </div>
  );
}

export function WheelHud({ round }) {
  const teams = useStore((s) => s.teams);
  const lastQuestion = useStore((s) => s.lastQuestion);
  const data = round.phaseData || {};
  const nameOf = (id) => teams.find((team) => team.teamId === id)?.name || '?';
  if (round.phase === Phase.WHEEL) return <SpinHud round={round} data={data} name={nameOf(data.spinnerTeamId)} />;

  const isReveal = round.phase === Phase.REVEAL;
  const spin = `${t('Giro', 'Spin')} ${round.questionNumber}/${round.totalQuestions}`;

  // pergunta à vista de todos: o HUD de sempre
  if ((round.phase === Phase.QUESTION && !data.words && !data.peek) || (isReveal && data.questionId)) {
    return (
      <ChoiceHud
        round={round}
        kicker={spin}
        note={data.effect && <Note key={round.phase} effect={data.effect}>{isReveal ? outcomeText(data, nameOf) : questionNote(data, nameOf)}</Note>}
      />
    );
  }

  const step = round.phase === Phase.CHALLENGE ? stepText(data, nameOf) : null;
  const text = step?.text ?? (isReveal ? revealText(data) : data.question?.text);
  const hint = isReveal ? outcomeText(data, nameOf) : step ? step.hint : questionNote(data, nameOf);
  const options = wheelOptions(round, lastQuestion);
  const about = step?.kicker || data.question?.category;
  const barKicker = about ? `${spin} · ${about}` : spin;
  const note = hint && <Note key={round.phaseId} effect={data.effect}>{hint}</Note>;
  return (
    <div className="flex h-full flex-col gap-[1.5vh] px-[3vw] py-[2.5vh]">
      <QuestionBar
        kicker={barKicker}
        text={data.words ? <WordByWord round={round} text={text} everyMs={data.words.everyMs} /> : text}
        round={round}
        showTimer={!isReveal}
      />
      {/* sem respostas no ecrã, a linha sobe para junto da barra: o fundo é das personagens */}
      {options ? (
        <div className="mt-auto flex flex-col gap-[1.5vh] animate-slide-up">
          {note}
          <OptionGrid {...options} textColors={THEME.answerText} />
        </div>
      ) : note}
    </div>
  );
}
