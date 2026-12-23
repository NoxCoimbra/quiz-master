// Idioma do jogo, fixo por arranque do servidor: QUIZ_LANG=en → inglês
// (perguntas de perguntas-en/ + textos de ronda em inglês + UI em inglês).
// Qualquer outro valor (ou nada) = português, o comportamento de sempre.
const LANG = String(process.env.QUIZ_LANG || 'pt').toLowerCase().startsWith('en') ? 'en' : 'pt';

module.exports = { LANG };
