import { useEffect, useRef, useState } from 'react';
import { Send } from 'lucide-react';
import { sendPick } from '../../net/socket';
import { haptics } from '../../lib/haptics';
import { useServerTimer } from '../../hooks/useServerTimer';
import { useGame, useStore } from '../../state/store';
import { AnswerButton } from '../../ui/AnswerButton';
import { ControlHeader, Points } from '../parts';
import { PhoneScreen } from '../screens';
import { t } from '../../i18n';

const AUTO_SEND_MS = 700; // quem não carregou em enviar não perde o que já escreveu

const problemWith = (reason) =>
  ({
    e_a_verdade: t('Essa é a resposta verdadeira! Inventa outra.', "That's the real answer! Make up another one."),
    resposta_vazia: t('Escreve qualquer coisa primeiro.', 'Write something first.'),
  })[reason];

// Escrever a mentira. O campo mostra minúsculas; quem as passa a sério é o servidor.
export function MentiraWrite({ round }) {
  const [text, setText] = useState('');
  const rejected = useStore((s) => s.inputRejected);
  const paused = useGame()?.paused;
  const remaining = useServerTimer(round.deadline);
  const autoSent = useRef(false);
  const maxLength = round.phaseData?.maxLength || 40;
  const ready = text.trim().length > 0;
  const problem = problemWith(rejected?.reason);

  function send() {
    if (!ready) return;
    haptics.lockIn();
    sendPick('lie', text);
  }

  const closing = !paused && remaining > 0 && remaining < AUTO_SEND_MS;
  useEffect(() => {
    if (!closing || autoSent.current || !text.trim()) return;
    autoSent.current = true;
    sendPick('lie', text);
  }, [closing, text]);

  useEffect(() => {
    if (rejected) haptics.wrong();
  }, [rejected]);

  return (
    <form
      className="flex flex-1 flex-col gap-4 p-5 animate-scene-in short:gap-2 short:py-2"
      onSubmit={(event) => {
        event.preventDefault();
        send();
      }}
    >
      <ControlHeader title={t('Escreve uma mentira', 'Write a lie')} hint={t('Falsa, mas que pareça verdade', 'Fake, but believable')} round={round} />
      <div>
        <input
          autoFocus
          value={text}
          onChange={(event) => setText(event.target.value)}
          maxLength={maxLength}
          aria-label={t('A tua mentira', 'Your lie')}
          aria-invalid={!!problem}
          placeholder={t('a tua mentira…', 'your lie…')}
          autoComplete="off"
          autoCapitalize="none"
          autoCorrect="off"
          enterKeyHint="send"
          className="field w-full px-4 py-4 text-2xl font-bold lowercase short:py-2"
        />
        <div className="mt-1 flex justify-between gap-3 text-sm font-bold">
          <span role="alert" className="text-danger">{problem}</span>
          <span className="text-cream/80 tabular-nums">{text.length}/{maxLength}</span>
        </div>
      </div>
      <button type="submit" disabled={!ready} className="key key-accent flex items-center justify-center gap-3 rounded-2xl py-4 font-display text-xl disabled:opacity-50 short:py-2">
        <Send className="size-6" strokeWidth={3} aria-hidden="true" />
        {t('Enviar', 'Send')}
      </button>
    </form>
  );
}

// Votar na verdade: a própria mentira aparece, mas não se pode escolher.
function MentiraVote({ round, ownOptionId }) {
  const [picked, setPicked] = useState(null);
  const options = round.phaseData?.options || [];
  return (
    <div className="flex flex-1 flex-col justify-center gap-4 p-5 short:gap-2 short:py-2">
      <ControlHeader title={t('Qual é a verdadeira?', 'Which one is true?')} hint={t('Não podes votar na tua', "You can't vote for your own")} round={round} />
      <div className="stagger flex flex-col gap-3 short:grid short:grid-cols-2">
        {options.map((option) => {
          const own = option.id === ownOptionId;
          return (
            <AnswerButton
              key={option.id}
              index={option.id}
              size="md"
              label={own ? `${option.text} (${t('a tua', 'yours')})` : option.text}
              state={own ? 'dimmed' : picked === option.id ? 'selected' : picked !== null ? 'locked' : 'idle'}
              disabled={own || picked !== null}
              onClick={() => {
                haptics.lockIn();
                setPicked(option.id);
                sendPick('vote', option.id);
              }}
            />
          );
        })}
      </div>
    </div>
  );
}

// A opção própria chega por mentira:own; o `you` do resync cobre quem religa a meio.
export function MentiraBallot({ round, you }) {
  const own = useStore((s) => s.mentiraOwn);
  const mine = own?.questionId === round.phaseData?.question?.id ? own.optionId : you?.ownOptionId;
  return <MentiraVote key={`voto-${round.questionNumber}`} round={round} ownOptionId={mine ?? null} />;
}

// Só se mostra depois de a TV contar tudo (phaseData.paid).
export function MentiraResult({ mine }) {
  const { answered, correct, fooled = 0, delta = 0 } = mine || {};
  const fooledText = fooled > 0 && t(`Enganaste ${fooled} ${fooled === 1 ? 'equipa' : 'equipas'}`, `You fooled ${fooled} ${fooled === 1 ? 'team' : 'teams'}`);
  const title = correct ? t('Descobriste a verdade', 'You found the truth') : fooledText || (answered ? t('Caíste numa mentira', 'You fell for a lie') : t('Não votaste', "You didn't vote"));
  return (
    <PhoneScreen
      title={title}
      subtitle={correct ? fooledText || undefined : fooled > 0 && answered ? t('Mas também caíste numa', 'But you fell for one too') : undefined}
      tone={delta > 0 ? 'success' : answered ? 'danger' : 'muted'}
      confetti={delta > 0}
      haptic={delta > 0 ? 'correct' : answered ? 'wrong' : undefined}
      animate="animate-pop-in"
    >
      <Points value={delta} />
    </PhoneScreen>
  );
}
