import { t } from '../i18n';
import { winnersOf } from '../state/winners';
import { listNames } from './standings';

// Balões das falas da classificação (standings.js): o mesmo que se ouve. Com nomes, a
// frase fica suspensa e completa-se quando ele os diz.
const CUES = {
  'placar-ronda-1': ['E quem mais faturou nesta ronda foi…', 'And the top earner this round is…'],
  'placar-ronda-2': ['E a estrela desta ronda é…', 'And the star of this round is…'],
  'placar-ronda-empate': ['E a ronda foi ganha a meias por…', 'And the round is shared by…'],
  'placar-ronda-todos': ['Todos com os mesmos pontos! Combinaram, foi?', 'All on the same points! Did you plan this?'],
  'placar-ronda-zero': ['Ninguém ganhou nada! Que grande trabalho de equipa!', 'Nobody won anything! Great teamwork!'],
  'placar-subida': ['E quem mais subiu foi…', 'And the biggest climber is…'],
  'placar-terceiro-1': ['Em terceiro lugar…', 'In third place…'],
  'placar-terceiro-2': ['O bronze vai para…', 'The bronze goes to…'],
  'placar-segundo-1': ['Em segundo lugar…', 'In second place…'],
  'placar-segundo-2': ['A prata vai para…', 'The silver goes to…'],
  'placar-primeiro-1': ['E em primeiro lugar…', 'And in first place…'],
  'placar-primeiro-2': ['E quem manda nisto é…', 'And running the show…'],
  'placar-primeiro-empate': ['Empatados em primeiro lugar…', 'Tied for first place…'],
  'placar-primeiro-multidao': ['Tanta gente em primeiro! Não cabem todos no pódio!', 'So many in first! They won’t all fit up there!'],
  'placar-empate': ['Está tudo empatado! Tanto suor para isto!', 'All tied up! All that sweat for this!'],
  'placar-campeao': ['E a grande vitória vai para…', 'And the big win goes to…'],
  'placar-campeoes': ['A vitória é a dividir! Ganharam…', 'The win is shared! It goes to…'],
};
const phrase = (id) => t(...CUES[id]);

function standingsLine(cue, names) {
  if (!cue.line) return cue.key === 'first' ? t(`${names} sozinhos no palco!`, `${names} have the stage!`) : t(`+${cue.value} pontos no topo da ronda!`, `+${cue.value} points tops the round!`);
  if (!cue.named || !cue.revealed) return phrase(cue.line);
  // a frase já se leu; agora o nome tem o balão só para si
  switch (cue.key) {
    case 'best':
      return `${names}! +${cue.value}`;
    case 'climber':
      return t(`${names}! Subida de ${cue.value} lugares!`, `${names}! Up ${cue.value} places!`);
    default:
      return `${names}!`;
  }
}

// O que o apresentador comenta no balão, em cada cena. Curto: lê-se do sofá em
// dois segundos. Nas cenas de pergunta não há balão (o texto é a pergunta).
export function hostLine({ cue, round, teams, game, gameResult, spoken }) {
  const namesOf = (ids) => listNames(ids.map(nameOf), t('e', 'and'));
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
      if (data.done.reason === 'sem_pontos') return t('Não há nada para roubar!', 'There is nothing to steal!');
      if (data.done.skipped) return t('Desta vez escaparam todos!', 'Everyone got away this time!');
      return t(`Ai, ${nameOf(data.done.victimId)}!`, `Ouch, ${nameOf(data.done.victimId)}!`);
    case 'scoreboard':
      return cue.said ? standingsLine(cue.said, namesOf(cue.said.teamIds)) : t('E os pontos são…', 'And the points are…');
    case 'intermission':
      return cue.said ? standingsLine(cue.said, namesOf(cue.said.teamIds)) : t('Como fica a classificação?', 'So how do we stand?');
    case 'victory': {
      const winners = winnersOf(gameResult);
      const names = listNames(winners.map((team) => team.name), t('e', 'and'));
      if (spoken === 'champion') return phrase(winners.length > 1 ? 'placar-campeoes' : 'placar-campeao');
      if (spoken === 'champion!') return `${names}!`;
      if (winners.length > 1) return t('Empate! A vitória é a dividir!', "It's a tie! The win is shared!");
      return winners.length ? t('Que noite! Uma salva de palmas!', 'What a night! Give them a hand!') : t('Obrigado a todos!', 'Thank you all!');
    }
    default:
      return null;
  }
}
