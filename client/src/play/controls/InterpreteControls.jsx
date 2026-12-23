import { useStore } from '../../state/store';
import { TimerRing } from '../../ui/TimerRing';
import { FourAnswerButtons } from './FourAnswerButtons';
import { t } from '../../i18n';

// O Intérprete — fase QUESTION:
//  · descritor: cartão com a resposta certa + palavras proibidas (fala em voz alta!)
//  · restantes equipas: os 4 botões normais (a pergunta está na TV)
export function InterpreteControls({ round, you }) {
  const secret = useStore((s) => s.interpreteSecret);
  const identity = useStore((s) => s.identity);
  const questionId = round.phaseData?.question?.id;

  const isDescriber =
    round.phaseData?.describerTeamId === identity?.teamId || you?.isDescriber;
  const mySecret =
    secret && secret.questionId === questionId ? secret : you?.secret || null;

  if (isDescriber && mySecret) {
    return (
      <div className="flex flex-1 flex-col justify-center gap-4 p-6 animate-scene-in">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-xl text-accent">{t('Descreves TU', 'YOU describe')}</h2>
          {round.deadline && <TimerRing deadline={round.deadline} totalMs={round.durationMs} size={56} />}
        </div>

        <div className="rounded-2xl border-2 border-success bg-success/10 px-5 py-4 text-center">
          <div className="text-xs uppercase tracking-widest text-white/50">{t('A resposta certa é', 'The correct answer is')}</div>
          <div className="mt-1 font-display text-3xl text-success">{mySecret.correctText}</div>
        </div>

        <div className="rounded-2xl border border-danger/60 bg-danger/10 px-5 py-4">
          <div className="text-center text-xs uppercase tracking-widest text-danger">{t('Palavras proibidas', 'Forbidden words')}</div>
          <div className="mt-2 flex flex-wrap justify-center gap-2">
            {(mySecret.forbidden || []).map((word) => (
              <span key={word} className="rounded-full bg-danger/20 px-3 py-1 font-bold text-danger line-through">
                {word}
              </span>
            ))}
          </div>
        </div>

        <p className="text-center text-sm text-white/60">
          {t(
            'Descreve EM VOZ ALTA para a sala — ganhas 10 pontos por cada equipa que acertar!',
            'Describe it OUT LOUD to the room — you earn 10 points for each team that gets it right!'
          )}
        </p>
      </div>
    );
  }

  return (
    <div className="flex flex-1 flex-col">
      <div className="mx-6 mt-4 rounded-2xl border border-accent/40 bg-accent/10 px-4 py-2 text-center text-sm text-accent animate-pop-in">
        {t(
          `Ouve ${round.phaseData?.describerName || 'quem descreve'} e responde`,
          `Listen to ${round.phaseData?.describerName || 'the describer'} and answer`
        )}
      </div>
      <FourAnswerButtons round={round} />
    </div>
  );
}
