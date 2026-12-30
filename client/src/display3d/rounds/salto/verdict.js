import { t } from '../../../i18n';
import { formatGap } from './timeline';

// A frase que fecha a pergunta na TV: quem ganhou e porquê.
export function verdictOf({ perTeam = [], answer, unit }, teams) {
  const winners = perTeam.filter((p) => p.rank === 1);
  if (!winners.length) {
    return {
      tone: 'danger',
      title: perTeam.some((p) => p.answered) ? t('Passaram todos!', 'Everyone went over!') : t('Ninguém saltou!', 'Nobody jumped!'),
      why: t('Ninguém ganha pontos', 'Nobody scores'),
    };
  }
  // mais de duas não cabem numa linha: as placas verdes dizem quais são
  const names = winners.map((p) => teams.find((team) => team.teamId === p.teamId)?.name).filter(Boolean).join(t(' e ', ' and '));
  const tied = winners.length > 2 ? t(`${winners.length} equipas`, `${winners.length} teams`) : names;
  const gap = formatGap(answer, winners[0].guess, unit);
  return {
    tone: 'success',
    title: winners.length > 1 ? t(`🏆 Empate: ${tied}`, `🏆 Tie: ${tied}`) : `🏆 ${names}`,
    why: winners[0].exact ? t('Em cheio!', 'Spot on!') : t(`Mais perto sem passar: a ${gap}`, `Closest without going over: ${gap} away`),
  };
}
