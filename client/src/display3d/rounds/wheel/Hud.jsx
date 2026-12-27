import { Phase } from '../../../net/protocol';
import { useStore } from '../../../state/store';
import { t } from '../../../i18n';
import { TimerRing } from '../../../ui/TimerRing';
import { THEME } from '../../theme';
import { ChoiceHud } from '../choiceHudBar';
import { PANEL, QuestionBar } from '../hud';

const COLORS = THEME.rounds.wheel;
const chip = (color) => (color === 'roxo' ? { background: COLORS.roxo, color: COLORS.roxoText } : { background: COLORS.amarelo, color: COLORS.amareloText });
const scopeText = (color) => (color === 'roxo' ? t('Só para quem girou', 'Only for the spinner') : t('Para TODAS as equipas', 'For ALL teams'));

// O que aconteceu, a partir do registo de efeitos do servidor.
function outcomeText(data, nameOf) {
  const log = data.effectLog || [];
  const spinner = nameOf(data.spinnerTeamId);
  const extra = log.find((entry) => entry.effect !== 'base');
  if (!extra) {
    if (data.effect?.color === 'roxo') return t(`${spinner} falhou — o efeito perde-se`, `${spinner} missed — the effect is lost`);
    return log.length ? null : t('Ninguém acertou', 'Nobody got it');
  }
  switch (extra.effect) {
    case 'giftToLast': return t(`Presente de +${extra.amount} para ${nameOf(extra.teamId)}`, `A +${extra.amount} gift for ${nameOf(extra.teamId)}`);
    case 'stealFromLeader': return t(`${nameOf(extra.to)} rouba ${extra.amount} a ${nameOf(extra.from)}`, `${nameOf(extra.to)} steals ${extra.amount} from ${nameOf(extra.from)}`);
    case 'swapRandom':
      return extra.b
        ? t(`${nameOf(extra.a)} e ${nameOf(extra.b)} trocam de pontos`, `${nameOf(extra.a)} and ${nameOf(extra.b)} swap points`)
        : t(`${spinner} já vai à frente: +${extra.delta}`, `${spinner} already leads: +${extra.delta}`);
    case 'tax': return t(`${spinner} cobra ${extra.delta} de imposto`, `${spinner} collects ${extra.delta} in tax`);
    default: return t(`${spinner} ganha +${extra.delta} extra`, `${spinner} earns an extra +${extra.delta}`);
  }
}

export function WheelHud({ round }) {
  const teams = useStore((s) => s.teams);
  const data = round.phaseData || {};
  const nameOf = (id) => teams.find((team) => team.teamId === id)?.name || '?';

  if (round.phase === Phase.WHEEL) {
    const kicker = `${t('Giro', 'Spin')} ${data.spinNumber}/${data.spins}`;
    const name = nameOf(data.spinnerTeamId);
    if (data.landed && data.effect) {
      return (
        <div className="px-[3vw] py-[2.5vh]">
          <div className={`${PANEL} flex h-[21vh] items-center gap-[2vw] px-[1.6vw]`}>
            <div
              className="flex h-[17vh] max-w-[40vw] shrink-0 items-center rounded-[1.6rem] px-[2vw] text-center font-display text-[clamp(2rem,3.5vw,5rem)] leading-[1.05] shadow-xl animate-pop-in"
              style={chip(data.effect.color)}
            >
              {data.effect.label}
            </div>
            <div className="min-w-0 flex-1 animate-slide-up">
              <div className="text-[clamp(0.8rem,0.5vw+0.5rem,1.15rem)] font-bold uppercase tracking-[0.2em] text-accent">{scopeText(data.effect.color)}</div>
              <p className="font-display text-[clamp(1.4rem,1.6vw+0.5rem,2.6rem)] leading-[1.15] text-white">{data.effect.desc}</p>
            </div>
            {round.deadline && <TimerRing deadline={round.deadline} totalMs={round.durationMs} size={104} />}
          </div>
        </div>
      );
    }
    return (
      <div className="px-[3vw] py-[2.5vh]">
        <QuestionBar
          kicker={kicker}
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

  const outcome = round.phase === Phase.REVEAL ? outcomeText(data, nameOf) : null;
  return (
    <ChoiceHud
      round={round}
      kicker={`${t('Giro', 'Spin')} ${round.questionNumber}/${round.totalQuestions}`}
      note={
        data.effect && (
          <div key={round.phase} className="flex items-stretch self-center overflow-hidden rounded-full font-display text-[clamp(1.1rem,1vw+0.5rem,1.8rem)] shadow-xl animate-pop-in">
            <span className="px-6 py-1.5" style={chip(data.effect.color)}>{data.effect.label}</span>
            <span className="bg-stage-950/95 px-6 py-1.5 text-white">
              {outcome || (data.effect.color === 'roxo' ? t(`Só para ${nameOf(data.spinnerTeamId)}`, `Only for ${nameOf(data.spinnerTeamId)}`) : scopeText(data.effect.color))}
            </span>
          </div>
        )
      }
    />
  );
}
