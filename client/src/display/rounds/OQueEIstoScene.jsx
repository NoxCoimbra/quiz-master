import { useEffect, useRef, useState } from 'react';
import { Phase } from '../../net/protocol';
import { useStore } from '../../state/store';
import { t } from '../../i18n';
import { StageShell, SceneHeader } from '../StageShell';
import { TeamStrip } from '../TeamStrip';
import { TimerRing } from '../../ui/TimerRing';
import { TeamAvatar } from '../../ui/TeamAvatar';
import { useLiveValue, zoomProgress, zoomScale } from '../../play/views/oQueEIsto';

// A imagem numa moldura fixa, ampliada à volta do ponto de foco. A escala é
// escrita em cada frame a partir do relógio do servidor (nada de estado React
// a 60 fps); parada enquanto alguém responde, a abrir até ao fim no reveal.
function ZoomFrame({ round, media, zoom, tone }) {
  const image = useRef(null);
  const bar = useRef(null);
  const [aspect, setAspect] = useState(null);
  const startZoom = zoom?.startZoom || 1;
  const focus = zoom?.focus || { x: 0.5, y: 0.5 };

  useEffect(() => {
    let raf;
    const tick = () => {
      const progress = zoomProgress(round);
      if (image.current) image.current.style.transform = `scale(${zoomScale(startZoom, progress)})`;
      if (bar.current) bar.current.style.transform = `scaleX(${progress})`;
      raf = requestAnimationFrame(tick);
    };
    tick();
    return () => cancelAnimationFrame(raf);
  }, [round, startZoom]);

  const ratio = aspect || 1.5;
  return (
    <div className="flex flex-col items-center gap-2">
      <div
        className={`relative overflow-hidden rounded-3xl border-[6px] bg-stage-950 shadow-2xl transition-colors duration-300 ${tone}`}
        style={{ width: `min(52vw, calc(58vh * ${ratio}))`, aspectRatio: ratio }}
      >
        {media && (
          <img
            ref={image}
            src={media.url}
            alt=""
            onLoad={(event) => setAspect(event.currentTarget.naturalWidth / Math.max(1, event.currentTarget.naturalHeight))}
            className="size-full object-fill will-change-transform"
            style={{
              transformOrigin: `${focus.x * 100}% ${focus.y * 100}%`,
              // só aparece depois de se saber o formato: nunca se vê a imagem inteira antes do tempo
              visibility: aspect ? 'visible' : 'hidden',
            }}
          />
        )}
      </div>
      {/* quanto da imagem já se vê */}
      <div className="h-2 w-full overflow-hidden rounded-full bg-white/10">
        <div ref={bar} className="h-full origin-left bg-accent" style={{ transform: 'scaleX(0)' }} />
      </div>
    </div>
  );
}

function TeamChip({ team, className = '' }) {
  return (
    <div className={`flex items-center gap-2 rounded-full border-2 py-1 pl-1 pr-4 ${className}`}>
      <TeamAvatar team={team} size="sm" />
      <span className="max-w-44 truncate font-bold">{team.name}</span>
    </div>
  );
}

// O Que É Isto? (TV clássica): imagem a recuar + quanto vale + quem responde.
// As opções nunca aparecem aqui antes do reveal (e no reveal só a certa).
export function OQueEIstoScene({ round }) {
  const teams = useStore((s) => s.teams);
  const lastQuestion = useStore((s) => s.lastQuestion);
  const data = round.phaseData || {};
  const question = data.question || lastQuestion;
  const isReveal = round.phase === Phase.REVEAL;
  const value = useLiveValue(round);
  const teamOf = (id) => teams.find((team) => team.teamId === id);
  const active = !isReveal && data.activeTeamId ? teamOf(data.activeTeamId) : null;
  const activeName = active?.name || data.activeTeamName;
  const locked = isReveal ? [] : (data.lockedOut || []).map(teamOf).filter(Boolean);
  const winner = isReveal && data.winnerTeamId ? teamOf(data.winnerTeamId) : null;
  const tone = isReveal ? (data.winnerTeamId ? 'border-success' : 'border-stage-line') : data.activeTeamId ? 'border-accent' : 'border-stage-line';

  return (
    <StageShell
      header={
        <SceneHeader
          label={`${t('O Que É Isto?', 'What Is This?')} · ${t('imagem', 'picture')} ${round.questionNumber}/${round.totalQuestions}${
            question?.category ? ` · ${question.category}` : ''
          }`}
        />
      }
      rail={<TeamStrip reveal={isReveal ? data.perTeam || null : null} />}
      bodyClassName="gap-4"
    >
      <h1 className="max-w-5xl text-center font-display text-question text-white animate-slide-up">{question?.text}</h1>

      <div className="flex w-full items-center justify-center gap-8">
        <ZoomFrame key={question?.id} round={round} media={question?.media} zoom={data.zoom} tone={tone} />

        <div className="flex w-[17rem] shrink-0 flex-col items-center gap-4 text-center">
          {isReveal ? (
            <>
              <div className="text-sm font-bold uppercase tracking-[0.25em] text-white/40">{t('Era', 'It was')}</div>
              <div className="rounded-3xl bg-success px-6 py-4 font-display text-3xl leading-tight text-white shadow-lg animate-pop-in">
                {data.correctText}
              </div>
              {winner || data.winnerName ? (
                <div className="flex flex-col items-center gap-2 animate-pop-in">
                  {winner && <TeamChip team={winner} className="border-success bg-success/20" />}
                  {!winner && <div className="font-bold">{data.winnerName}</div>}
                  <div className="font-display text-5xl text-success">+{data.value}</div>
                </div>
              ) : (
                <div className="font-display text-2xl text-white/60">{t('Ninguém acertou', 'Nobody got it')}</div>
              )}
            </>
          ) : (
            <>
              <div>
                <div className="text-sm font-bold uppercase tracking-[0.25em] text-white/40">{t('Vale', 'Worth')}</div>
                <div className={`font-display text-8xl leading-none tabular-nums ${data.activeTeamId ? 'text-white' : 'text-accent'}`}>{value}</div>
                <div className="text-sm font-bold uppercase tracking-widest text-white/40">{t('pontos', 'points')}</div>
              </div>

              {data.activeTeamId ? (
                <div className="flex w-full flex-col items-center gap-3 rounded-3xl border-2 border-accent bg-accent/15 p-4 animate-pop-in">
                  {active ? <TeamChip team={active} className="border-accent bg-stage-900/80" /> : <div className="font-bold">{activeName}</div>}
                  <div className="font-display text-xl text-accent">{t('a responder…', 'answering…')}</div>
                  {round.deadline && <TimerRing deadline={round.deadline} totalMs={round.durationMs} size={84} />}
                </div>
              ) : (
                <div className="rounded-full bg-danger px-5 py-2 font-display text-lg text-white">
                  {t('Carrega no VERMELHO!', 'Hit the RED button!')}
                </div>
              )}

              {locked.length > 0 && (
                <div className="flex flex-col items-center gap-2">
                  <div className="text-xs font-bold uppercase tracking-[0.25em] text-white/40">{t('Bloqueados nesta imagem', 'Locked out of this picture')}</div>
                  <div className="flex flex-wrap justify-center gap-2">
                    {locked.map((team) => (
                      <span key={team.teamId} className="max-w-32 truncate rounded-full border border-danger/60 bg-danger/10 px-3 py-0.5 text-sm font-bold text-white/60">
                        {team.name}
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </StageShell>
  );
}
