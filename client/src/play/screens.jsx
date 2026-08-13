import { useEffect } from 'react';
import { sendPick } from '../net/socket';
import { haptics } from '../lib/haptics';
import { AnswerButton } from '../ui/AnswerButton';
import { TimerRing } from '../ui/TimerRing';

// Ecrãs do telemóvel. O telemóvel nunca mostra a pergunta — só controlos,
// estado e feedback. A pergunta vive na TV.

export function WaitingScreen({ title = 'Olha para a TV', subtitle }) {
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-4 p-8 text-center animate-scene-in">
      <div className="text-6xl animate-bounce">📺</div>
      <h2 className="font-display text-2xl text-white">{title}</h2>
      {subtitle && <p className="text-white/60">{subtitle}</p>}
    </div>
  );
}

export function LockedInScreen({ deadline, totalMs }) {
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-6 p-8 text-center animate-pop-in">
      <div className="text-6xl">🔒</div>
      <h2 className="font-display text-2xl text-success">Resposta bloqueada!</h2>
      <p className="text-white/60">À espera das outras equipas…</p>
      {deadline && <TimerRing deadline={deadline} totalMs={totalMs} size={72} />}
    </div>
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
      <div
        className={`flex flex-1 flex-col items-center justify-center gap-4 p-8 text-center animate-pop-in ${
          acertaram ? 'bg-success/15' : ''
        }`}
      >
        <div className="text-7xl">{acertaram ? '🎤' : '🤐'}</div>
        <h2 className={`font-display text-3xl ${acertaram ? 'text-success' : 'text-white/70'}`}>
          {acertaram ? 'Boa descrição!' : 'Ninguém apanhou…'}
        </h2>
        {mine.delta > 0 && (
          <div className="font-display text-3xl text-success">+{mine.delta} pontos</div>
        )}
      </div>
    );
  }

  if (!mine || !mine.answered) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center gap-4 p-8 text-center animate-pop-in">
        <div className="text-6xl">😴</div>
        <h2 className="font-display text-2xl text-white/70">Não respondeste</h2>
      </div>
    );
  }

  return (
    <div
      className={`flex flex-1 flex-col items-center justify-center gap-4 p-8 text-center animate-pop-in ${
        mine.correct ? 'bg-success/15' : 'bg-danger/15'
      }`}
    >
      <div className="text-7xl">{mine.correct ? '✅' : '❌'}</div>
      <h2 className={`font-display text-4xl ${mine.correct ? 'text-success' : 'text-danger'}`}>
        {mine.correct ? 'Certa!' : 'Errada!'}
      </h2>
      {mine.delta !== 0 && (
        <div className={`font-display text-3xl ${mine.delta > 0 ? 'text-success' : 'text-danger'}`}>
          {mine.delta > 0 ? '+' : ''}
          {mine.delta} pontos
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
        <h2 className="font-display text-xl text-accent">Escolhe a categoria!</h2>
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
export function StandingScreen({ teams, myTeamId, title = 'Fim da ronda!' }) {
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
            Estás em <span className="font-display text-accent">{position}º lugar</span>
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
        {iWon ? 'GANHARAM!' : 'Fim do jogo!'}
      </h2>
      {winner && !iWon && <p className="text-white/70">Vencedores: {winner.name}</p>}
    </div>
  );
}

export function EliminatedScreen() {
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-4 bg-danger/10 p-8 text-center animate-scene-in">
      <div className="text-7xl">💀</div>
      <h2 className="font-display text-3xl text-danger">Eliminados!</h2>
      <p className="text-white/60">Agora é torcer contra os outros…</p>
    </div>
  );
}
