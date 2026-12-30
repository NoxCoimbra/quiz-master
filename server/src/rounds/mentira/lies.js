// A Mentira Coletiva: tratamento do texto escrito nos telemóveis. Funções puras.

const ARTICLE = /^(o|a|os|as|um|uma|uns|umas|the|an) (?=.)/;

// O que se mostra: tudo em minúsculas e sem artigo inicial (a resposta certa também),
// para que a maneira de escrever não denuncie qual é a verdadeira.
function cleanText(raw, maxLength = Infinity) {
  const text = String(raw)
    .normalize('NFC')
    .replace(/\p{C}/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .toLocaleLowerCase('pt');
  return [...text].slice(0, maxLength).join('').trim().replace(ARTICLE, '');
}

// O que se compara: também sem acentos nem pontuação.
function keyOf(text) {
  return cleanText(text)
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim()
    .replace(ARTICLE, '');
}

function editDistance(a, b) {
  let row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const next = [i];
    for (let j = 1; j <= b.length; j++) {
      next[j] = Math.min(row[j] + 1, next[j - 1] + 1, row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    }
    row = next;
  }
  return row[b.length];
}

// Gralhas da resposta certa também contam como a certa: duas opções quase iguais
// denunciavam-na. Com algarismos não há tolerância (1932 é uma boa mentira para 1933).
function sameAnswer(a, b) {
  if (a === b) return true;
  if (/\d/.test(a + b)) return false;
  const length = Math.min(a.length, b.length);
  const slack = length >= 9 ? 2 : length >= 5 ? 1 : 0;
  return slack > 0 && Math.abs(a.length - b.length) <= slack && editDistance(a, b) <= slack;
}

function isTruth(text, question) {
  const key = keyOf(text);
  return [question.correct, ...(question.accepted || [])].some((answer) => sameAnswer(key, keyOf(answer)));
}

module.exports = { cleanText, keyOf, isTruth };
