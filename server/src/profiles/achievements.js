// Conquistas: cada uma é um objetivo sobre as estatísticas de um perfil.
// value(s) devolve o progresso atual; desbloqueia quando chega a goal.
// Só entram contas que nunca descem — uma conquista não se perde.
const { LANG } = require('../config/lang');

const pt = (textPt, textEn) => (LANG === 'en' ? textEn : textPt);

const ACHIEVEMENTS = [
  { id: 'estreia', icon: '🎬', goal: 1, name: pt('Estreia', 'Debut'), text: pt('Joga o primeiro jogo', 'Play your first game'), value: (s) => s.games },
  { id: 'veterano', icon: '🎖️', goal: 10, name: pt('Da casa', 'Regular'), text: pt('Joga 10 jogos', 'Play 10 games'), value: (s) => s.games },
  { id: 'vitoria', icon: '🏆', goal: 1, name: pt('Primeira taça', 'First cup'), text: pt('Ganha um jogo', 'Win a game'), value: (s) => s.wins },
  { id: 'campeao', icon: '👑', goal: 5, name: pt('Realeza', 'Royalty'), text: pt('Ganha 5 jogos', 'Win 5 games'), value: (s) => s.wins },
  { id: 'hattrick', icon: '🎩', goal: 3, name: 'Hat-trick', text: pt('Ganha 3 jogos seguidos', 'Win 3 games in a row'), value: (s) => s.bestWinStreak },
  { id: 'certas50', icon: '🧠', goal: 50, name: pt('Cabeça cheia', 'Big brain'), text: pt('Acerta 50 perguntas', 'Get 50 questions right'), value: (s) => s.correct },
  { id: 'certas250', icon: '📚', goal: 250, name: pt('Enciclopédia', 'Encyclopedia'), text: pt('Acerta 250 perguntas', 'Get 250 questions right'), value: (s) => s.correct },
  { id: 'serie10', icon: '🔥', goal: 10, name: pt('Em chamas', 'On fire'), text: pt('Acerta 10 perguntas seguidas', 'Get 10 questions right in a row'), value: (s) => s.bestAnswerStreak },
  { id: 'relampago', icon: '⚡', goal: 10, name: pt('Relâmpago', 'Lightning'), text: pt('Acerta 10 perguntas em menos de 2 segundos', 'Get 10 questions right in under 2 seconds'), value: (s) => s.lightning },
  { id: 'perfeita', icon: '💎', goal: 1, name: pt('Sem mácula', 'Flawless'), text: pt('Acerta tudo numa ronda (4 ou mais perguntas)', 'Get everything right in a round (4+ questions)'), value: (s) => s.perfectRounds },
  { id: 'versatil', icon: '🎭', goal: 5, name: pt('Pau para toda a obra', 'Jack of all trades'), text: pt('Vence 5 rondas diferentes', 'Win 5 different round types'), value: (s) => s.roundTypesWon },
  { id: 'especialista', icon: '🎓', goal: 15, name: pt('Especialista', 'Specialist'), text: pt('Acerta 15 perguntas da mesma categoria', 'Get 15 questions right in one category'), value: (s) => s.topCategoryCorrect },
  { id: 'ladrao', icon: '🥷', goal: 5, name: pt('Mão leve', 'Light fingers'), text: pt('Rouba pontos 5 vezes', 'Steal points 5 times'), value: (s) => s.tallies['pointThief:roubo'] || 0 },
  { id: 'reflexos', icon: '🐆', goal: 15, name: pt('Reflexos de felino', 'Cat reflexes'), text: pt('Ganha 15 pares no Reflexo', 'Win 15 pairs in Reflex'), value: (s) => s.tallies['reflex:certa'] || 0 },
  { id: 'batoteiro', icon: '🃏', goal: 3, name: pt('Cara de pau', 'Poker face'), text: pt('Escapa 3 vezes como batoteiro', 'Get away with cheating 3 times'), value: (s) => s.tallies['batoteiro:escapou'] || 0 },
  { id: 'mentiroso', icon: '🤥', goal: 10, name: pt('Nariz comprido', 'Long nose'), text: pt('Engana alguém em 10 perguntas da Mentira Coletiva', 'Fool someone on 10 questions of Everybody Lies'), value: (s) => s.tallies['mentiraColetiva:enganou'] || 0 },
  { id: 'bomba', icon: '💥', goal: 5, name: pt('Pirotécnico', 'Pyrotechnician'), text: pt('Fica com a bomba 5 vezes', 'Be left holding the bomb 5 times'), value: (s) => s.tallies['bomb:explosao'] || 0 },
];

const progressFor = (stats) =>
  ACHIEVEMENTS.map(({ value: measure, ...info }) => {
    const value = Math.min(info.goal, measure(stats));
    return { ...info, value, unlocked: value >= info.goal };
  });

module.exports = { progressFor };
