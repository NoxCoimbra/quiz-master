import { useState } from 'react';
import { sendPick } from '../../net/socket';
import { haptics } from '../../lib/haptics';
import { useStore } from '../../state/store';
import { ANSWER_LABELS } from '../../config';
import { TeamAvatar } from '../../ui/TeamAvatar';
import { ControlHeader } from '../parts';
import { PhoneScreen } from '../screens';
import { FourAnswerButtons } from './FourAnswerButtons';
import { t } from '../../i18n';

// O Batoteiro — fase QUESTION: os 4 botões normais; se ESTA equipa for o
// batoteiro, aparece a faixa secreta com a resposta certa. O segredo chega
// pelo evento privado batoteiro:secret (só o socket do batoteiro o recebe);
// o `you` do resync cobre reconexões a meio da pergunta.
export function BatoteiroControls({ round, you }) {
  const secret = useStore((s) => s.batoteiroSecret);
  const questionId = round.phaseData?.question?.id;
  const options = round.phaseData?.question?.options || [];

  const secretCorrect =
    secret && secret.questionId === questionId
      ? secret.correct
      : you?.isBatoteiro && you?.secretCorrect != null
        ? you.secretCorrect
        : null;

  return (
    <div className="flex flex-1 flex-col">
      {secretCorrect != null && (
        <div className="screen mx-5 mt-4 rounded-3xl border-4 border-dashed border-accent px-4 py-3 text-center animate-flip-reveal short:mt-2 short:py-1.5">
          <div className="font-display text-xl text-accent"><span aria-hidden="true">🕵️ </span>{t('És o BATOTEIRO', "You're the CHEATER")}</div>
          <div className="font-bold text-cream">
            {t('A certa é a', 'The correct one is')} <span className="mx-0.5 inline-flex size-7 items-center justify-center rounded-lg bg-accent font-display text-stage-950">{ANSWER_LABELS[secretCorrect]}</span>
            {options[secretCorrect] ? ` — ${options[secretCorrect]}` : ''}
          </div>
          <div className="mt-1 text-sm text-cream/80 short:hidden [@media(max-height:600px)]:hidden">
            {t(
              'Acertar só te dá 10 — o prémio grande é escapares à votação. Errar de propósito é jogada…',
              'Getting it right only gives you 10 — the big prize is escaping the vote. Missing on purpose is a move…'
            )}
          </div>
        </div>
      )}
      <FourAnswerButtons round={round} compact={secretCorrect != null} />
    </div>
  );
}

// Fase VOTE: lista de equipas (menos a própria) — um voto, sem repetição.
// Estado local `voted` evita depender do `you` (que só refresca em resyncs).
export function BatoteiroVote({ round, myTeamId }) {
  const [votedFor, setVotedFor] = useState(null);
  const candidates = (round.phaseData?.candidates || []).filter((c) => c.teamId !== myTeamId);
  const teams = useStore((s) => s.teams);

  if (votedFor) {
    const voted = teams.find((t) => t.teamId === votedFor);
    return (
      <PhoneScreen
        team={voted}
        title={t('Voto registado', 'Vote locked in')}
        subtitle={t(`Achas que foi ${voted?.name || 'aquela equipa'}`, `You think it was ${voted?.name || 'that team'}`)}
        tone="accent"
        badge="🕵️"
        animate="animate-pop-in"
      />
    );
  }

  return (
    <div className="flex flex-1 flex-col justify-center gap-5 p-5">
      <ControlHeader title={t('Quem foi o batoteiro?', 'Who was the cheater?')} hint={t('Vota — apanhá-lo dá pontos', 'Vote — catching them scores points')} round={round} />

      <div className="stagger flex flex-col gap-3.5 short:grid short:grid-cols-2">
        {candidates.map((candidate) => {
          const team = teams.find((t) => t.teamId === candidate.teamId);
          return (
            <button
              key={candidate.teamId}
              onClick={() => {
                haptics.lockIn();
                sendPick('vote', candidate.teamId);
                setVotedFor(candidate.teamId);
              }}
              className="key flex min-w-0 items-center gap-3 rounded-2xl px-3 py-2.5 text-cream"
            >
              {team && <TeamAvatar team={team} size="md" />}
              <span className="line-clamp-2 min-w-0 flex-1 text-left text-lg font-bold leading-tight [overflow-wrap:anywhere]">{candidate.name}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
