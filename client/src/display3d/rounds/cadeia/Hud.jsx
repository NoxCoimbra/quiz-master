import { teamColor } from '../../../config';
import { Phase } from '../../../net/protocol';
import { useStore } from '../../../state/store';
import { t } from '../../../i18n';
import { Banner, QuestionBar } from '../hud';

// A Cadeia: o tema em cima (com quem joga) e a grelha em baixo. A corrente, os
// elos e quem caiu lêem-se no palco. A TV nunca diz quantas certas faltam:
// adivinhar isso É o jogo.
export function CadeiaHud({ round }) {
  const teams = useStore((s) => s.teams);
  const data = round.phaseData || {};
  const isReveal = round.phase === Phase.REVEAL;
  const teamOf = (id) => teams.find((team) => team.teamId === id);
  const current = teamOf(data.currentTeamId);

  const turn = !isReveal && (
    <div key={data.currentTeamId} className="flex shrink-0 items-center gap-3 rounded-2xl border-2 bg-stage-900 px-5 py-2 animate-pop-in" style={{ borderColor: teamColor(current?.colorId) }}>
      <span className="size-6 rounded-full" style={{ backgroundColor: teamColor(current?.colorId) }} />
      <div>
        <div className="text-[clamp(0.7rem,0.4vw+0.45rem,1rem)] font-bold uppercase tracking-[0.2em] text-white/60">{t('Joga', 'Now playing')}</div>
        <div className="max-w-[20vw] truncate font-display text-[clamp(1.2rem,1.2vw+0.6rem,2.1rem)] leading-tight text-white">{current?.name || data.currentTeamName}</div>
      </div>
    </div>
  );

  return (
    <div className="flex h-full flex-col gap-[1.2vh] px-[3vw] py-[2.5vh]">
      <QuestionBar
        kicker={`${t('A Cadeia · lista', 'The Chain · list')} ${round.questionNumber}/${round.totalQuestions}${isReveal ? '' : ` · ${t('há intrusos na grelha', 'there are intruders in the grid')}`}`}
        text={data.list?.text}
        round={round}
        right={turn || null}
        showTimer={!isReveal}
      />
      {isReveal && <Verdict data={data} teamOf={teamOf} />}
      <Grid items={data.list?.items || []} picked={data.picked || []} correct={isReveal ? data.correct || [] : null} teamOf={teamOf} />
    </div>
  );
}

function Verdict({ data, teamOf }) {
  const { declaration } = data;
  const name = declaration ? teamOf(declaration.teamId)?.name || '?' : null;
  const survivors = (data.survivors || []).map((id) => teamOf(id)?.name).filter(Boolean);
  const bonus = data.survivorPoints > 0;
  // muitos sobreviventes: conta-se, em vez de uma fila de nomes que não cabe
  const who = survivors.length > (declaration ? 1 : 3)
    ? t(`${survivors.length} equipas de pé`, `${survivors.length} teams standing`)
    : t(`De pé: ${survivors.join(', ')}`, `Standing: ${survivors.join(', ')}`);
  return (
    <div className="flex items-center justify-center gap-4">
      {declaration && (
        <Banner tone={declaration.remaining === 0 ? 'success' : 'danger'}>
          {declaration.remaining === 0
            ? t(`${name} fechou na hora certa: +${declaration.delta}`, `${name} closed at the right time: +${declaration.delta}`)
            : t(`${name} fechou cedo: faltavam ${declaration.remaining} · ${declaration.delta}`, `${name} closed early: ${declaration.remaining} left · ${declaration.delta}`)}
        </Banner>
      )}
      {survivors.length > 0 ? (
        <Banner tone={declaration ? 'accent' : 'success'}>
          {who}
          {bonus ? ` · +${data.survivorPoints}${survivors.length > 1 ? t(' cada', ' each') : ''}` : ''}
        </Banner>
      ) : (
        <Banner tone="danger">{t('Caíram todos', 'Everyone fell')}</Banner>
      )}
    </div>
  );
}

function Grid({ items, picked, correct, teamOf }) {
  const byIndex = Object.fromEntries(picked.map((p) => [p.index, p]));
  const size = items.some((item) => item.length > 20) ? 'text-[clamp(0.95rem,0.75vw+0.5rem,1.6rem)]' : 'text-[clamp(1.1rem,1vw+0.55rem,2rem)]';
  return (
    <div className="mt-auto grid w-full gap-[1vh] gap-x-3 animate-slide-up" style={{ gridTemplateColumns: `repeat(${Math.ceil(items.length / 2)}, minmax(0, 1fr))` }}>
      {items.map((item, i) => {
        const pick = byIndex[i];
        const team = pick ? teamOf(pick.teamId) : null;
        const right = pick ? pick.correct : correct?.includes(i);
        const known = !!pick || correct !== null;
        const tone = !known
          ? 'border-stage-line bg-stage-950/95 text-white'
          : right
            ? pick ? 'border-white/80 bg-[#1f7a3d] text-white' : 'border-dashed border-success bg-stage-950/95 text-success'
            : pick ? 'border-white/80 bg-[#b3361a] text-white' : 'border-danger/60 bg-stage-950/85 text-white/60';
        return (
          <div key={i} className={`relative flex h-[8.6vh] flex-col items-center justify-center rounded-2xl border-[3px] px-3 text-center font-bold leading-[1.08] transition-colors duration-500 ${tone}`}>
            <span className={`${size} ${known && !right ? 'line-through decoration-2' : ''}`}>{item}</span>
            {pick && (
              <span className="mt-0.5 flex max-w-full items-center gap-1.5 text-[clamp(0.7rem,0.4vw+0.45rem,1rem)] text-white/90">
                <span className="size-3 shrink-0 rounded-full border border-white" style={{ backgroundColor: teamColor(team?.colorId) }} />
                <span className="truncate">{team?.name || ''}</span>
              </span>
            )}
          </div>
        );
      })}
    </div>
  );
}
