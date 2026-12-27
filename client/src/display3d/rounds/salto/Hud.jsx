import { Phase } from '../../../net/protocol';
import { useStore } from '../../../state/store';
import { t } from '../../../i18n';
import { teamColor } from '../../../config';
import { PANEL, QuestionBar } from '../hud';
import { useReducedMotion } from '../../useReducedMotion';
import { BEAT, RUNWAY, formatSalto, fractionOf, rankingOf, uncoveredAt, useRevealStep } from './model';

// O Salto: a pergunta em cima; a escala (min … max) em baixo durante a pergunta;
// no reveal, a resposta quando o nevoeiro destapa a borda e depois a classificação.
export function SaltoHud({ round }) {
  const teams = useStore((s) => s.teams);
  const answeredTeamIds = useStore((s) => s.answeredTeamIds);
  const lastQuestion = useStore((s) => s.lastQuestion);
  const data = round.phaseData || {};
  const isReveal = round.phase === Phase.REVEAL;
  const question = data.question || lastQuestion;
  const scale = isReveal ? data : question || {};
  const edgeAt = isReveal ? uncoveredAt(fractionOf(data.answer, data.min, data.max) * RUNWAY) : 0;
  const step = useRevealStep(isReveal ? round : null, [edgeAt, BEAT.result]);
  // movimento reduzido: o palco mostra logo o estado final, o HUD também
  const reducedMotion = useReducedMotion();
  const shown = !isReveal ? 0 : reducedMotion ? 2 : step;
  const teamOf = (id) => teams.find((team) => team.teamId === id);

  const answer = shown >= 1 && (
    <div className="shrink-0 rounded-2xl bg-accent px-6 py-2 text-center font-display text-stage-950 animate-pop-in">
      <div className="text-[clamp(0.7rem,0.4vw+0.45rem,1rem)] uppercase tracking-[0.2em] opacity-70">{t('A plataforma acaba em', 'The platform ends at')}</div>
      <div className="text-[clamp(1.6rem,2vw+0.7rem,3.2rem)] leading-none">{formatSalto(data.answer, data.unit)}</div>
    </div>
  );

  const ranking = shown >= 2 ? rankingOf(data.perTeam).filter((p) => teamOf(p.teamId)) : [];
  const waiting = teams.filter((team) => team.connected && !answeredTeamIds.includes(team.teamId)).length;

  return (
    <div className="flex h-full flex-col gap-[1.5vh] px-[3vw] py-[2.5vh]">
      {/* data-tag-keepout: as etiquetas do palco não passam por baixo do HUD */}
      <div data-tag-keepout="top">
        <QuestionBar
          kicker={`${t('O Salto · pergunta', 'The Jump · question')} ${round.questionNumber}/${round.totalQuestions}`}
          text={question?.text}
          round={round}
          right={answer || null}
          showTimer={!isReveal}
        />
      </div>

      {!isReveal && (
        <div data-tag-keepout="panel" className="mt-auto flex items-center gap-4 self-center rounded-full border-2 border-stage-line bg-stage-950/92 px-7 py-2 font-display text-[clamp(1.1rem,1vw+0.6rem,1.9rem)] text-white animate-pop-in">
          <span className="tabular-nums">{formatSalto(scale.min, scale.unit)}</span>
          <span className="h-1 w-[16vw] rounded-full bg-[linear-gradient(90deg,var(--color-accent),transparent)]" />
          <span className="text-accent">?</span>
          <span className="h-1 w-[16vw] rounded-full bg-[linear-gradient(270deg,var(--color-accent),transparent)]" />
          <span className="tabular-nums">{formatSalto(scale.max, scale.unit)}</span>
          <span className="ml-3 font-sans text-[0.62em] font-bold uppercase tracking-widest text-white/55">
            {waiting > 0 ? t(`faltam ${waiting}`, `${waiting} to go`) : t('todos prontos', 'all set')}
          </span>
        </div>
      )}

      {shown >= 2 && (
        <div data-tag-keepout="panel" className={`${PANEL} mt-auto w-[min(30vw,27rem)] self-end px-5 py-4 animate-slide-up`}>
          <div className="mb-2 text-[clamp(0.75rem,0.45vw+0.45rem,1.05rem)] font-bold uppercase tracking-[0.2em] text-accent">
            {ranking.some((p) => p.rank) ? t('Mais perto sem passar', 'Closest without going over') : t('Ninguém aterrou', 'Nobody landed')}
          </div>
          <div className="flex flex-col gap-1.5">
            {ranking.map((p) => {
              const team = teamOf(p.teamId);
              const out = !p.rank;
              return (
                <div key={p.teamId} className={`flex items-center gap-3 text-[clamp(0.95rem,0.7vw+0.5rem,1.45rem)] ${out ? 'opacity-55' : ''}`}>
                  <span className="w-7 shrink-0 text-center font-display text-accent">{p.rank ? `${p.rank}.º` : '—'}</span>
                  <span className="size-3 shrink-0 rounded-full" style={{ backgroundColor: teamColor(team.colorId) }} />
                  <span className="min-w-0 flex-1 truncate font-bold text-white">{team.name}</span>
                  <span className="shrink-0 tabular-nums text-white/70">
                    {p.answered ? formatSalto(p.guess, '') : ''}
                  </span>
                  <span className={`w-[4.2em] shrink-0 text-right font-display ${p.delta > 0 ? 'text-success' : p.over ? 'text-danger' : 'text-white/50'}`}>
                    {p.delta > 0 ? `+${p.delta}` : p.over ? t('caiu', 'fell') : p.answered ? '0' : t('ficou', 'stayed')}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
