import { useStore } from '../../state/store';
import { Ban, Check } from 'lucide-react';
import { ControlHeader } from '../parts';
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
      <div className="flex flex-1 flex-col justify-center gap-5 p-5">
        <ControlHeader title={t('Descreves TU', 'YOU describe')} hint={t('Em voz alta, sem dizer o nome', 'Out loud, without saying the name')} round={round} />

        <div className="screen rounded-3xl border-4 border-success px-4 py-5 text-center animate-flip-reveal">
          <div className="flex items-center justify-center gap-1.5 font-bold text-cream/85"><Check className="size-5 text-success" strokeWidth={4} aria-hidden="true" />{t('A resposta certa é', 'The correct answer is')}</div>
          <div className="mt-1 break-words font-display text-3xl text-success">{mySecret.correctText}</div>
        </div>

        <div className="rounded-3xl border-4 border-danger bg-stage-900 px-4 py-4">
          <div className="flex items-center justify-center gap-1.5 text-center font-bold text-danger"><Ban className="size-5" strokeWidth={3} aria-hidden="true" />{t('Palavras proibidas', 'Forbidden words')}</div>
          <div className="stagger mt-3 flex flex-wrap justify-center gap-2">
            {(mySecret.forbidden || []).map((word) => (
              <span key={word} className="max-w-full break-words rounded-xl bg-danger px-3 py-1 text-lg font-bold text-white line-through decoration-2">
                {word}
              </span>
            ))}
          </div>
        </div>

        <p className="text-center font-bold text-cream/85">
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
      <div className="mx-5 mt-4 rounded-2xl border-2 border-accent bg-stage-900 px-4 py-2 text-center font-bold text-accent animate-pop-in short:mt-2 short:py-1">
        {t(
          `Ouve ${round.phaseData?.describerName || 'quem descreve'} e responde`,
          `Listen to ${round.phaseData?.describerName || 'the describer'} and answer`
        )}
      </div>
      <FourAnswerButtons round={round} />
    </div>
  );
}
