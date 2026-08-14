import { Phase } from '../net/protocol';
import { ANSWER_LABELS } from '../config';
import { TimerRing } from '../ui/TimerRing';
import { MediaFrame } from '../ui/MediaFrame';
import { TeamStrip } from './TeamStrip';
import { useStore } from '../state/store';

const ANSWER_BG = ['bg-answer-0', 'bg-answer-1', 'bg-answer-2', 'bg-answer-3'];

// Cena genérica de pergunta na TV: pergunta + media + grelha de respostas +
// faixa de equipas. Em REVEAL: certa em glow, erradas esbatidas, deltas a voar.
// extraReveal permite às rondas juntarem conteúdo (ex: ranking de velocidade).
export function QuestionScene({ round, extraReveal = null, extraContent = null }) {
  const isReveal = round.phase === Phase.REVEAL;
  // em REVEAL a pergunta já não vem no phaseData — usamos a última conhecida
  const lastQuestion = useStore((s) => s.lastQuestion);
  const question = round.phaseData?.question || lastQuestion;
  const reveal = isReveal ? round.phaseData : null;

  return (
    <div className="flex min-h-dvh flex-col p-8">
      <div className="flex items-center justify-between">
        <div className="text-sm font-bold uppercase tracking-[0.25em] text-white/40">
          Pergunta {round.questionNumber}/{round.totalQuestions}
          {question?.category ? ` · ${question.category}` : ''}
        </div>
        {!isReveal && round.deadline && (
          <TimerRing deadline={round.deadline} totalMs={round.durationMs} size={92} />
        )}
      </div>

      <div className="flex flex-1 flex-col items-center justify-center gap-8 py-6">
        <h1 className="max-w-5xl text-center font-display text-4xl leading-tight text-white md:text-5xl animate-slide-up">
          {question?.text}
        </h1>

        {question?.media && (
          <div className="flex w-full justify-center animate-pop-in">
            {/* limites em vh/vw: imagens largas (mapas) nunca transbordam à largura */}
            <MediaFrame media={question.media} sizing="max-h-[38vh] max-w-[85vw]" />
          </div>
        )}

        {question?.options && (
          <div className="grid w-full max-w-5xl grid-cols-2 gap-4">
            {question.options.map((option, i) => {
              const isCorrect = reveal && reveal.correct === i;
              const dim = reveal && reveal.correct !== i;
              return (
                <div
                  key={i}
                  className={`flex items-center gap-4 rounded-2xl px-6 py-4 text-xl font-bold text-white shadow-lg transition-all duration-500 ${ANSWER_BG[i % 4]} ${
                    isCorrect
                      ? 'scale-[1.05] ring-4 ring-success shadow-[0_0_44px_rgba(34,197,94,0.55)] animate-pop-in'
                      : ''
                  } ${dim ? 'opacity-20 saturate-0 scale-[0.98]' : ''}`}
                >
                  <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-black/25 font-display">
                    {ANSWER_LABELS[i % ANSWER_LABELS.length]}
                  </span>
                  <span className="leading-tight">{option}</span>
                </div>
              );
            })}
          </div>
        )}

        {!reveal && extraContent}
        {reveal && extraReveal}
      </div>

      <TeamStrip reveal={reveal?.perTeam || null} />
    </div>
  );
}

// Ranking de velocidade do Dedo Mais Rapidinho (só quem acertou).
export function SpeedRanking({ ranking }) {
  if (!ranking || ranking.length === 0) {
    return <div className="font-display text-2xl text-white/50 animate-slide-up">Ninguém acertou! 😬</div>;
  }
  return (
    <div className="flex items-end gap-6 animate-slide-up">
      {ranking.slice(0, 3).map((entry, i) => (
        <div key={entry.teamId} className="flex flex-col items-center gap-1">
          <div className="text-3xl">{['🥇', '🥈', '🥉'][i]}</div>
          <div className="font-bold text-white">{entry.name}</div>
          <div className="text-sm text-white/50">{(entry.ms / 1000).toFixed(2)}s</div>
          <div className="font-display text-xl text-success">+{entry.delta}</div>
        </div>
      ))}
    </div>
  );
}
