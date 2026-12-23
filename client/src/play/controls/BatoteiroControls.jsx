import { useState } from 'react';
import { sendPick } from '../../net/socket';
import { haptics } from '../../lib/haptics';
import { useStore } from '../../state/store';
import { ANSWER_LABELS } from '../../config';
import { TeamAvatar } from '../../ui/TeamAvatar';
import { TimerRing } from '../../ui/TimerRing';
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
        <div className="mx-6 mt-4 rounded-2xl border-2 border-accent bg-accent/15 px-4 py-3 text-center animate-pop-in">
          <div className="font-display text-lg text-accent">{t('És o BATOTEIRO', "You're the CHEATER")}</div>
          <div className="text-sm text-white/80">
            {t('A certa é a', 'The correct one is')} <span className="font-display text-accent">{ANSWER_LABELS[secretCorrect]}</span>
            {options[secretCorrect] ? ` — ${options[secretCorrect]}` : ''}
          </div>
          <div className="mt-1 text-xs text-white/50">
            {t(
              'Acertar só te dá 10 — o prémio grande é escapares à votação. Errar de propósito é jogada…',
              'Getting it right only gives you 10 — the big prize is escaping the vote. Missing on purpose is a move…'
            )}
          </div>
        </div>
      )}
      <FourAnswerButtons round={round} />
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
      <div className="flex flex-1 flex-col items-center justify-center gap-4 p-8 text-center animate-pop-in">
        <h2 className="font-display text-2xl text-accent">{t('Voto registado', 'Vote locked in')}</h2>
        <p className="text-white/60">{t(`Achas que foi ${voted?.name || 'aquela equipa'}`, `You think it was ${voted?.name || 'that team'}`)}</p>
      </div>
    );
  }

  return (
    <div className="flex flex-1 flex-col justify-center gap-4 p-6 animate-scene-in">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="font-display text-xl text-accent">{t('Quem foi o batoteiro?', 'Who was the cheater?')}</h2>
          <p className="text-sm text-white/60">{t('Vota — apanhá-lo dá pontos', 'Vote — catching them scores points')}</p>
        </div>
        {round.deadline && <TimerRing deadline={round.deadline} totalMs={round.durationMs} size={56} />}
      </div>

      <div className="flex flex-col gap-3">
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
              className="flex items-center gap-3 rounded-2xl border border-stage-line bg-stage-800 px-4 py-3 transition-all active:scale-95 hover:border-accent"
            >
              {team && <TeamAvatar team={team} size="md" />}
              <span className="min-w-0 flex-1 truncate text-left font-bold text-lg">{candidate.name}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
