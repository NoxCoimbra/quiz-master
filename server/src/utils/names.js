// Máximo de caracteres de um nome — o telemóvel lê o mesmo ficheiro.
const { nameMax: NAME_MAX } = require('../../../shared/players/limits.json');

const graphemes = new Intl.Segmenter(undefined, { granularity: 'grapheme' });
const MAX_UNITS = 35; // o maior emoji cabe; uma letra com mil acentos empilhados não

// Conta caracteres como quem lê: um emoji ou uma letra acentuada vale 1 e nunca é partido.
function cutName(name, max = NAME_MAX) {
  return [...graphemes.segment(name.slice(0, max * MAX_UNITS))]
    .map((g) => g.segment)
    .filter((g) => g.length <= MAX_UNITS)
    .slice(0, max)
    .join('');
}

function cleanName(name) {
  return cutName(String(name || '').trim().replace(/\s+/g, ' ')).trim();
}

module.exports = { NAME_MAX, cutName, cleanName };
