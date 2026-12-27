import { t } from '../i18n';

// O que o apresentador comenta no balão, em cada cena. Curto: lê-se do sofá em
// dois segundos. Nas cenas de pergunta não há balão (o texto é a pergunta).
export function hostLine({ cue, round, teams, game, gameResult, standings }) {
  const nameOf = (id) => teams.find((team) => team.teamId === id)?.name || '';
  const data = round?.phaseData || {};
  switch (cue.scene) {
    case 'lobby':
      if (teams.length === 0) return t('Bem-vindos! Quem é o primeiro?', 'Welcome! Who goes first?');
      if (teams.length >= (game?.maxTeams ?? 8)) return t('Casa cheia! Vamos a isto!', 'Full house! Here we go!');
      return t(`Boa, ${teams[teams.length - 1].name}! Quem mais?`, `Nice, ${teams[teams.length - 1].name}! Who else?`);
    case 'category':
      if (data.chosen) return t('Grande escolha!', 'Great pick!');
      return cue.landed ? t(`É a tua vez, ${nameOf(data.chooserTeamId)}!`, `You're up, ${nameOf(data.chooserTeamId)}!`) : t('E a sorte calha a…', 'And luck picks…');
    case 'stakes':
      return t('Quanto arriscam?', 'How much will you risk?');
    case 'steal':
      if (!data.done) return t('Quem vai ficar sem pontos?', 'Who is about to lose points?');
      if (data.done.skipped) return t('Desta vez escaparam todos!', 'Everyone got away this time!');
      return t(`Ai, ${nameOf(data.done.victimId)}!`, `Ouch, ${nameOf(data.done.victimId)}!`);
    case 'scoreboard': {
      if (!cue.climbed) return t('E os pontos são…', 'And the points are…');
      const gains = Object.entries(standings?.gains || {}).sort((a, b) => b[1] - a[1]);
      const [best, second] = gains;
      if (!best || best[1] <= 0) return t('Ninguém ganhou nada?!', 'Nobody won anything?!');
      if (second?.[1] === best[1]) return t(`+${best[1]} pontos no topo da ronda!`, `+${best[1]} points tops the round!`);
      return t(`${nameOf(best[0])} foi quem mais faturou!`, `${nameOf(best[0])} cashed in the most!`);
    }
    case 'intermission': {
      if (!cue.climbed) return t('Como fica a classificação?', 'So how do we stand?');
      const { leaderId, oldLeaderId } = standings || {};
      if (!leaderId) return t('Está tudo empatado no topo!', "It's a tie at the top!");
      return leaderId === oldLeaderId
        ? t(`${nameOf(leaderId)} continua a mandar!`, `${nameOf(leaderId)} still rules!`)
        : t(`${nameOf(leaderId)} passa para a frente!`, `${nameOf(leaderId)} takes the lead!`);
    }
    case 'victory':
      return gameResult?.winner ? t('Que noite! Uma salva de palmas!', 'What a night! Give them a hand!') : t('Empate! Ganharam todos!', "It's a draw! You all win!");
    default:
      return null;
  }
}
