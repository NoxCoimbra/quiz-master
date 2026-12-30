const { sounds } = require('../../../shared/sounds/team.json');
const { firstFree } = require('./recipe');

// O som de cada equipa (buzz e respostas). Os ids aceites são os do catálogo
// partilhado; os mp3 estão em client/public/media/sons/equipas/<id>.mp3.
//
// Repetidos: duas equipas no mesmo jogo nunca têm o mesmo som. Quem chega
// primeiro fica com ele; quem pedir um ocupado recebe um livre. Uma equipa
// desligada guarda o seu até ser removida.

const SOUND_IDS = sounds.map((s) => s.id);
const isSound = (id) => typeof id === 'string' && SOUND_IDS.includes(id);
const defaultSound = (teamId, taken) => firstFree(teamId, SOUND_IDS, (id) => taken.includes(id));

module.exports = { SOUND_IDS, isSound, defaultSound };
