import { useEffect } from 'react';
import { sendPick } from '../net/socket';
import { haptics } from '../lib/haptics';
import { AnswerButton } from '../ui/AnswerButton';
import { TimerRing } from '../ui/TimerRing';
import { MyNight } from '../profiles/MyNight';
import { t } from '../i18n';

const ordinalEn = (n) => n + (['th', 'st', 'nd', 'rd'][n % 100 > 10 && n % 100 < 14 ? 0 : n % 10] || 'th');

// Ecrãs do telemóvel. O telemóvel nunca mostra a pergunta — só controlos,
// estado e feedback. A pergunta vive na TV.

// Base de TODOS os ecrãs de estado do telemóvel: mesma métrica (título 2xl,
// subtítulo /60, gap 4, padding 8) para não haver saltos de tamanho entre fases.
// `tone` pinta só o título — a cor é que comunica o estado, não emojis.
const TONE = {
  neutral: 'text-white',
  accent: 'text-accent',
  success: 'text-success',
  danger: 'text-danger',
  muted: 'text-white/50',
};

export function PhoneScreen({ title, subtitle, tone = 'neutral', children, animate = 'animate-scene-in' }) {
  return (
    <div className={`flex flex-1 flex-col items-center justify-center gap-4 p-8 text-center ${animate}`}>
      {title && <h2 className={`font-display text-2xl ${TONE[tone] || TONE.neutral}`}>{title}</h2>}
      {subtitle && <p className="text-white/60">{subtitle}</p>}
      {children}
    </div>
  );
}

export function WaitingScreen({ title = t('Olha para a TV', 'Look at the TV'), subtitle, tone = 'neutral' }) {
  return <PhoneScreen title={title} subtitle={subtitle} tone={tone} />;
}

export function LockedInScreen({ deadline, totalMs }) {
  return (
    <PhoneScreen
      title={t('Resposta registada', 'Answer locked in')}
      subtitle={t('À espera das outras equipas…', 'Waiting for the other teams…')}
      tone="success"
      animate="animate-pop-in"
    >
      {deadline && <TimerRing deadline={deadline} totalMs={totalMs} size={72} />}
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
        animate="animate-pop-in"
      >
        {mine.delta > 0 && (
          <div className="font-display text-4xl text-success">+{mine.delta}</div>
        )}
      </PhoneScreen>
    );
  }

  if (!mine || !mine.answered) {
    return <PhoneScreen title={t('Sem resposta', 'No answer')} tone="muted" animate="animate-pop-in" />;
  }

  return (
    <div
      className={`flex flex-1 flex-col items-center justify-center gap-3 p-8 text-center animate-pop-in ${
        mine.correct ? 'bg-success/15' : 'bg-danger/15'
      }`}
    >
      <h2 className={`font-display text-5xl ${mine.correct ? 'text-success' : 'text-danger'}`}>
        {mine.correct ? t('Certa', 'Correct') : t('Errada', 'Wrong')}
      </h2>
      {mine.delta !== 0 && (
        <div className={`font-display text-4xl ${mine.delta > 0 ? 'text-success' : 'text-danger'}`}>
          {mine.delta > 0 ? '+' : ''}
          {mine.delta}
        </div>
      )}
    </div>
  );
}

// Escolha de categoria (só o telemóvel da equipa sorteada chega aqui).
export function CategoryPicker({ options, deadline, totalMs }) {
  return (
    <div className="flex flex-1 flex-col justify-center gap-4 p-6 animate-scene-in">
      <div className="flex items-center justify-between">
        <h2 className="font-display text-xl text-accent">{t('Escolhe a categoria!', 'Pick the category!')}</h2>
        {deadline && <TimerRing deadline={deadline} totalMs={totalMs} size={56} />}
      </div>
      <div className="flex flex-col gap-3">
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

// Posição atual (fim de ronda / intervalo)
export function StandingScreen({ teams, myTeamId, title = t('Fim da ronda!', 'Round over!') }) {
  const sorted = [...teams].sort((a, b) => b.score - a.score);
  const position = sorted.findIndex((t) => t.teamId === myTeamId) + 1;
  const me = sorted[position - 1];
  const medal = ['🥇', '🥈', '🥉'][position - 1] || '🎖️';

  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-4 p-8 text-center animate-scene-in">
      <div className="text-6xl">{medal}</div>
      <h2 className="font-display text-2xl text-white">{title}</h2>
      {me && (
        <>
          <p className="text-white/70">
            {t('Estás em', "You're in")}{' '}
            <span className="font-display text-accent">{t(`${position}º lugar`, `${ordinalEn(position)} place`)}</span>
          </p>
          <div className="font-display text-4xl text-white">{me.score} pts</div>
        </>
      )}
    </div>
  );
}

// Fim do jogo
export function ResultScreen({ gameResult, myTeamId }) {
  const winner = gameResult?.winner;
  const iWon = winner?.teamId === myTeamId;
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-4 p-8 text-center animate-scene-in">
      <div className="text-7xl">{iWon ? '🏆' : '🎬'}</div>
      <h2 className="font-display text-3xl text-accent">
        {iWon ? t('GANHARAM!', 'YOU WON!') : t('Fim do jogo!', 'Game over!')}
      </h2>
      {winner && !iWon && <p className="text-white/70">{t('Vencedores:', 'Winners:')} {winner.name}</p>}
      <MyNight gameResult={gameResult} myTeamId={myTeamId} />
    </div>
  );
}

export function EliminatedScreen() {
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-4 bg-danger/10 p-8 text-center animate-scene-in">
      <h2 className="font-display text-2xl text-danger">{t('Eliminados', 'Eliminated')}</h2>
      <p className="text-white/60">{t('Agora é torcer contra os outros', 'Now root against the others')}</p>
    </div>
  );
}
