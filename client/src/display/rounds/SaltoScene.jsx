import { useMemo } from 'react';
import { Phase } from '../../net/protocol';
import { useStore } from '../../state/store';
import { t } from '../../i18n';
import { teamColor } from '../../config';
import { StageShell, SceneHeader } from '../StageShell';
import { TimerRing } from '../../ui/TimerRing';
import { TeamAvatar } from '../../ui/TeamAvatar';
import { BEAT, BRIDGE, formatSalto, planReveal, useRevealStep } from '../../display3d/rounds/salto/model';
import { verdictOf } from '../../display3d/rounds/salto/verdict';

const SECOND_HALF = (BEAT.breakEnd - BEAT.breakStart) * 0.85;
// saltam → a ponte parte → pára no número certo (e caem) → resultado
const STEPS = [BEAT.windup, BEAT.breakStart, BEAT.breakStart + SECOND_HALF, BEAT.result];
const percent = (x) => `${(x / BRIDGE) * 100}%`;

function Jumper({ team, jump, step, width }) {
  const fell = jump.over && step >= 3;
  const done = step >= 4;
  const won = done && jump.rank === 1;
  return (
    <div
      className="absolute top-0 flex -translate-x-1/2 flex-col items-center gap-2 transition-[left,opacity] duration-1000 ease-out"
      style={{ left: percent(step >= 1 ? jump.x : 0), width: percent(width), opacity: step >= 1 ? 1 : 0 }}
    >
      <div className={`transition duration-700 ease-in ${fell ? 'translate-y-52 rotate-45 opacity-0' : ''} ${won ? 'animate-bounce' : ''}`}>
        <TeamAvatar team={team} size="lg" />
      </div>
      <div className={`w-[94%] rounded-xl py-1 text-center font-display text-3xl tabular-nums ${fell ? 'bg-danger text-white' : won ? 'bg-success text-white' : 'bg-cream text-ink'}`}>
        {formatSalto(jump.guess, '')}
      </div>
      <div className="w-[94%] truncate rounded-lg px-1 text-center text-sm font-black text-white" style={{ backgroundColor: teamColor(team.colorId) }}>{team.name}</div>
      {done && (
        <div className={`font-display text-2xl animate-pop-in ${jump.over ? 'text-danger' : jump.delta ? 'text-cream' : 'text-white/50'}`}>
          {jump.over ? t('CAIU', 'FELL') : jump.delta ? `+${jump.delta}` : '0'}
        </div>
      )}
    </div>
  );
}

// O Salto (TV clássica): a mesma reta de números da TV animada, em 2D.
export function SaltoScene({ round }) {
  const teams = useStore((s) => s.teams);
  const answeredTeamIds = useStore((s) => s.answeredTeamIds);
  const lastQuestion = useStore((s) => s.lastQuestion);
  const isReveal = round.phase === Phase.REVEAL;
  const question = round.phaseData?.question || lastQuestion;
  const data = (isReveal ? round.phaseData : question) || {};
  const shown = useRevealStep(isReveal ? round : null, STEPS);
  const step = isReveal ? shown : 0;
  const plan = useMemo(() => planReveal(isReveal ? round.phaseData : null), [isReveal, round.phaseData]);
  const jumps = Object.values(plan.jumps);
  const width = Math.min(2.4, ...jumps.slice(1).map((jump, i) => jump.x - jumps[i].x));
  const verdict = step >= 4 ? verdictOf(round.phaseData, teams) : null;
  const signX = Math.min(BRIDGE - 1.6, Math.max(1.6, plan.edgeX));

  return (
    <StageShell
      header={
        <SceneHeader
          label={`${t('O Salto · pergunta', 'The Jump · question')} ${round.questionNumber}/${round.totalQuestions}`}
          right={!isReveal && round.deadline ? <TimerRing deadline={round.deadline} totalMs={round.durationMs} size={92} /> : null}
        />
      }
      bodyClassName="gap-6"
    >
      <h1 className="max-w-5xl text-center font-display text-question text-white animate-slide-up">{question?.text}</h1>

      <div className="relative h-20 w-full max-w-6xl">
        {step >= 3 && (
          <div className="absolute -translate-x-1/2 whitespace-nowrap rounded-2xl bg-accent px-6 py-2 text-center font-display text-stage-950 animate-pop-in" style={{ left: percent(signX) }}>
            <div className="text-xs tracking-widest">{t('NÚMERO CERTO', 'RIGHT NUMBER')}</div>
            <div className="text-4xl leading-none">{formatSalto(data.answer, data.unit)}</div>
          </div>
        )}
      </div>

      <div className="relative h-60 w-full max-w-6xl">
        {/* a ponte: encolhe do lado do máximo até ao número certo */}
        <div
          className="absolute left-0 top-17 h-24 border-t-8 border-cream bg-stage-700 transition-[width] ease-out"
          style={{ width: percent(step >= 2 ? plan.edgeX : BRIDGE), transitionDuration: `${Math.round(((data.revealMs || 9000) * SECOND_HALF))}ms` }}
        />
        {step >= 3 && <div className="absolute -top-6 h-46 w-1.5 -translate-x-1/2 bg-accent" style={{ left: percent(plan.edgeX) }} />}
        {!isReveal && (
          <div className="absolute inset-x-0 top-23 flex justify-between px-6 font-display text-4xl text-cream">
            <span>{formatSalto(data.min, data.unit)}</span>
            <span className="text-accent">?</span>
            <span>{formatSalto(data.max, data.unit)}</span>
          </div>
        )}
        {jumps.map((jump) => {
          const team = teams.find((one) => one.teamId === jump.teamId);
          return team && <Jumper key={jump.teamId} team={team} jump={jump} step={step} width={width} />;
        })}
      </div>

      <div className="flex min-h-20 items-center gap-4">
        {!isReveal && teams.map((team) => (
          <div key={team.teamId} className={`relative ${answeredTeamIds.includes(team.teamId) ? '' : 'opacity-50'}`}>
            <TeamAvatar team={team} size="lg" />
            {answeredTeamIds.includes(team.teamId) && <span className="absolute -bottom-2 -right-2 rounded-full bg-success px-2 font-black text-white">✓</span>}
          </div>
        ))}
        {verdict && (
          <div className={`rounded-3xl px-8 py-3 text-center text-white animate-pop-in ${verdict.tone === 'success' ? 'bg-success' : 'bg-danger'}`}>
            <span className="font-display text-3xl">{verdict.title}</span> <span className="ml-3 text-xl font-bold">{verdict.why}</span>
          </div>
        )}
      </div>
      {!isReveal && <div className="font-display text-2xl text-white">{t('Mais perto do número certo ganha. Se passares, cais!', 'Closest to the right number wins. Go over and you fall!')}</div>}
    </StageShell>
  );
}
