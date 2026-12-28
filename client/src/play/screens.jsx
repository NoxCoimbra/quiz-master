import { useEffect } from 'react';
import { Check, Eye, Lock, Moon, Skull, Trophy, X } from 'lucide-react';
import { sendPick } from '../net/socket';
import { haptics } from '../lib/haptics';
import { useMyTeam, useStore } from '../state/store';
import { useServerTimer } from '../hooks/useServerTimer';
import { AnswerButton } from '../ui/AnswerButton';
import { CharacterStage } from '../ui/CharacterStage';
import { Confetti } from '../ui/Confetti';
import { ScoreNumber } from '../ui/ScoreNumber';
import { TeamAvatar } from '../ui/TeamAvatar';
import { TimerRing } from '../ui/TimerRing';
import { MyNight } from '../profiles/MyNight';
import { ControlHeader, OthersAnswering, Points } from './parts';
import { listNames } from '../display3d/standings';
import { winnersOf } from '../state/winners';
import { t } from '../i18n';

const ordinalEn = (n) => n + (['th', 'st', 'nd', 'rd'][n % 100 > 10 && n % 100 < 14 ? 0 : n % 10] || 'th');

// Ecrãs do telemóvel. O telemóvel nunca mostra a pergunta — só controlos,
// estado e feedback. A pergunta vive na TV.

// Base de TODOS os ecrãs de estado do telemóvel: a personagem num televisor em
// cima, o que se passa em baixo. `tone` escolhe cor, humor e ícone de uma vez.
const TONES = {
  neutral: { text: 'text-cream', mood: 'idle' },
  accent: { text: 'text-accent', mood: 'wait' },
  success: { text: 'text-success', mood: 'win', badge: <Check strokeWidth={4} />, bg: 'tone-success' },
  danger: { text: 'text-danger', mood: 'lose', badge: <X strokeWidth={4} />, bg: 'tone-danger' },
  muted: { text: 'text-cream', mood: 'out', badge: <Moon strokeWidth={3} /> },
};

// team: de quem é a personagem mostrada (por omissão, a minha).
// mood/badge: só para fugir ao que o tom já traz. haptic: vibração ao aparecer.
export function PhoneScreen({ title, subtitle, tone = 'neutral', children, animate = 'animate-scene-in', team, mood, badge, badgeTone, confetti = false, haptic }) {
  const myTeam = useMyTeam();
  const look = TONES[tone] || TONES.neutral;

  useEffect(() => {
    if (haptic) haptics[haptic]();
  }, [haptic, title]);

  return (
    <div className={`relative isolate flex flex-1 flex-col items-center justify-center gap-7 px-5 py-6 text-center short:flex-row short:gap-12 short:py-3 ${look.bg || ''}`}>
      {confetti && <Confetti />}
      <CharacterStage
        team={team || myTeam}
        mood={mood || look.mood}
        badge={badge === undefined ? look.badge : badge}
        badgeTone={badgeTone || (['success', 'danger', 'muted'].includes(tone) ? tone : 'accent')}
        nameplate={!!team && team.teamId !== myTeam?.teamId && !`${title} ${subtitle}`.includes(team.name)}
        size="min(50vw, 27dvh, 14rem)"
      />
      {/* key: o texto volta a entrar quando muda; a personagem fica em cena */}
      <div key={title} role="status" className={`relative flex w-full max-w-md flex-col items-center gap-3 ${animate}`}>
        {title && <h2 className={`max-w-full break-words font-display text-[clamp(1.3rem,6.6vw,1.8rem)] leading-tight ${look.text}`}>{title}</h2>}
        {subtitle && <p className="max-w-full break-words text-lg font-bold text-cream/85">{subtitle}</p>}
        {children}
      </div>
    </div>
  );
}

export function WaitingScreen({ title = t('Olha para a TV', 'Look at the TV'), subtitle, tone = 'neutral', ...props }) {
  return <PhoneScreen title={title} subtitle={subtitle} tone={tone} {...props} />;
}

// 3-2-1 no telemóvel, ao mesmo tempo que na TV.
export function CountdownScreen({ deadline, seconds = 3 }) {
  const remaining = useServerTimer(deadline);
  const digit = Math.min(seconds, Math.max(1, Math.ceil(remaining / 1000)));
  return (
    <PhoneScreen title={t('Prepara-te', 'Get ready')} mood="wait">
      <div key={digit} className="font-display text-8xl leading-none text-accent animate-pop-in short:text-6xl">{digit}</div>
    </PhoneScreen>
  );
}

export function LockedInScreen({ deadline, totalMs, exclude }) {
  return (
    <PhoneScreen
      title={t('Resposta registada', 'Answer locked in')}
      subtitle={t('À espera das outras equipas…', 'Waiting for the other teams…')}
      tone="accent"
      badge={<Lock strokeWidth={3} />}
      animate="animate-pop-in"
    >
      <OthersAnswering exclude={exclude} />
      {deadline && <TimerRing deadline={deadline} totalMs={totalMs} size={64} />}
    </PhoneScreen>
  );
}

// Feedback pessoal na fase REVEAL — lê o meu resultado do phaseData.
export function RevealScreen({ reveal, myTeamId }) {
  const mine = reveal?.perTeam?.find((p) => p.teamId === myTeamId);

  useEffect(() => {
    if (!mine) return;
    if (mine.correct) haptics.correct();
    else if (mine.answered) haptics.wrong();
  }, [mine]);

  // O Intérprete: quem descreveu não responde — não é "não respondeste"
  if (mine?.describer) {
    const acertaram = mine.delta > 0;
    return (
      <PhoneScreen
        title={acertaram ? t('Boa descrição', 'Nice describing') : t('Ninguém apanhou', 'Nobody got it')}
        tone={acertaram ? 'success' : 'muted'}
        confetti={acertaram}
        animate="animate-pop-in"
      >
        {acertaram && <Points value={mine.delta} />}
      </PhoneScreen>
    );
  }

  if (!mine || !mine.answered) {
    return (
      <PhoneScreen title={t('Sem resposta', 'No answer')} subtitle={t('Na próxima não escapa', 'Get the next one')} tone="muted" animate="animate-pop-in">
        <Points value={mine?.delta} />
      </PhoneScreen>
    );
  }

  return mine.correct ? (
    <PhoneScreen title={<span className="text-5xl">{t('Certa!', 'Correct!')}</span>} tone="success" confetti animate="animate-pop-in">
      <Points value={mine.delta} />
    </PhoneScreen>
  ) : (
    <PhoneScreen title={<span className="text-5xl">{t('Errada', 'Wrong')}</span>} tone="danger" animate="animate-shake">
      <Points value={mine.delta} />
    </PhoneScreen>
  );
}

// Escolha de categoria (só o telemóvel da equipa sorteada chega aqui).
export function CategoryPicker({ options, deadline, totalMs }) {
  useEffect(() => {
    haptics.yourTurn();
  }, []);
  return (
    <div className="flex flex-1 flex-col justify-center gap-5 p-5">
      <ControlHeader title={t('Escolhe a categoria!', 'Pick the category!')} deadline={deadline} totalMs={totalMs} />
      <div className="stagger flex flex-col gap-4 short:grid short:grid-cols-2">
        {options.map((option, i) => (
          <AnswerButton
            key={option}
            index={i}
            label={option}
            onClick={() => {
              haptics.lockIn();
              sendPick('category', option);
            }}
          />
        ))}
      </div>
    </div>
  );
}

// Tabela compacta: todas as equipas, a minha realçada (moldura + "tu").
function MiniTable({ teams, myTeamId }) {
  const top = Math.max(1, ...teams.map((team) => team.score));
  return (
    <ol className="stagger flex w-full max-w-md flex-col gap-1.5 short:gap-1">
      {teams.map((team, i) => {
        const mine = team.teamId === myTeamId;
        return (
          <li key={team.teamId} className={`screen relative flex items-center gap-2.5 overflow-hidden rounded-xl border-2 px-2.5 py-1 text-left ${mine ? 'border-accent' : 'border-transparent'}`}>
            <span className="absolute inset-y-0 left-0 origin-left bg-stage-700/70" style={{ width: `${Math.max(0, team.score / top) * 100}%` }} aria-hidden="true" />
            <span className="relative w-5 text-center font-display text-accent">{i + 1}</span>
            <span className="relative"><TeamAvatar team={team} size="sm" /></span>
            <span className="relative line-clamp-2 min-w-0 flex-1 text-[0.95rem] font-bold leading-tight [overflow-wrap:anywhere]">{team.name}</span>
            {mine && <span className="relative shrink-0 rounded-full bg-accent px-2 text-xs font-black uppercase text-stage-950">{t('tu', 'you')}</span>}
            <span className="relative font-display tabular-nums">{team.score}</span>
          </li>
        );
      })}
    </ol>
  );
}

// Posição atual (fim de ronda / intervalo)
export function StandingScreen({ teams, myTeamId, title = t('Fim da ronda!', 'Round over!') }) {
  const sorted = [...teams].sort((a, b) => b.score - a.score);
  const position = sorted.findIndex((team) => team.teamId === myTeamId) + 1;
  const me = sorted[position - 1];
  const leading = position === 1 && me?.score > 0;

  return (
    <div className="relative isolate flex flex-1 flex-col items-center justify-center gap-5 px-5 py-6 text-center short:flex-row short:gap-10 short:py-3">
      {leading && <Confetti pieces={14} />}
      <div className="relative flex flex-col items-center gap-4">
        <h2 className="font-display text-2xl">{title}</h2>
        {me && (
          <>
            <CharacterStage team={me} mood={leading ? 'win' : 'idle'} badge={position} size="min(38vw, 20dvh, 11rem)" />
            <p className="mt-1 text-lg font-bold">
              {t('Estás em', "You're in")}{' '}
              <span className="font-display text-2xl text-accent">{t(`${position}º lugar`, `${ordinalEn(position)} place`)}</span>
              {' · '}
              <ScoreNumber value={me.score} className="font-display text-2xl" /> {t('pts', 'pts')}
            </p>
          </>
        )}
      </div>
      <MiniTable teams={sorted} myTeamId={myTeamId} />
    </div>
  );
}

// Fim do jogo
export function ResultScreen({ gameResult, myTeamId }) {
  const winners = winnersOf(gameResult);
  const [winner] = winners;
  const iWon = winners.some((team) => team.teamId === myTeamId);
  const others = listNames(winners.filter((team) => team.teamId !== myTeamId).map((team) => team.name), t('e', 'and'));
  const teams = useStore((s) => s.teams);
  const myTeam = useMyTeam();
  const champion = teams.find((team) => team.teamId === winner?.teamId);
  return (
    <div className={`relative isolate flex flex-1 flex-col items-center justify-center gap-6 px-5 py-6 text-center ${iWon ? 'tone-success' : ''}`}>
      {iWon && <Confetti pieces={22} />}
      <h2 className="relative font-display text-4xl text-accent animate-pop-in">
        {iWon ? t('GANHARAM!', 'YOU WON!') : t('Fim do jogo!', 'Game over!')}
      </h2>
      <CharacterStage
        team={iWon ? myTeam : champion || myTeam}
        mood={winner ? 'win' : 'idle'}
        badge={winner ? <Trophy strokeWidth={3} /> : null}
        size="min(50vw, 27dvh, 14rem)"
      />
      {winner && !iWon && <p className="max-w-full break-words text-lg font-bold text-cream/85">{t('Vencedores:', 'Winners:')} {others}</p>}
      {iWon && others && <p className="max-w-full break-words text-lg font-bold text-cream/85">{t('Vitória partilhada com', 'A win shared with')} {others}</p>}
      <MyNight gameResult={gameResult} myTeamId={myTeamId} />
    </div>
  );
}

export function EliminatedScreen() {
  return (
    <PhoneScreen
      title={t('Eliminados', 'Eliminated')}
      subtitle={t('Agora é torcer contra os outros', 'Now root against the others')}
      tone="danger"
      badge={<Skull strokeWidth={3} />}
      haptic="eliminated"
    />
  );
}

// A assistir: outra equipa tem a vez (escolhe, gira, lança, responde…).
export function SpectatorScreen({ team, title, subtitle, badge = <Eye strokeWidth={3} />, children }) {
  return (
    <PhoneScreen title={title} subtitle={subtitle} team={team} mood="wait" badge={badge}>
      {children}
    </PhoneScreen>
  );
}
