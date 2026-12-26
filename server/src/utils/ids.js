const crypto = require('crypto');

function newTeamId() {
  return crypto.randomUUID();
}

function newToken() {
  return crypto.randomBytes(18).toString('base64url');
}

// Normalizacao usada para comparar nomes de equipa no rejoin
function normalizeName(name) {
  return String(name || '')
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '');
}

module.exports = { newTeamId, newToken, normalizeName };
