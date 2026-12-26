const crypto = require('crypto');
const Game = require('../core/Game');
const { createRoomChannel } = require('./roomChannel');

// Só consoantes: sem 0/O nem 1/I, e nunca forma palavras por acaso.
const CODE_ALPHABET = 'BCDFGHJKLMNPQRSTVWXZ';
const CODE_LENGTH = 5;
const PARTY_CODE = 'FESTA';

const normalizeCode = (code) => String(code || '').trim().toUpperCase().slice(0, 12);

// Dono de TODAS as salas do processo. Uma sala = um Game isolado + o seu canal
// de broadcast + o seu PIN. O Game não sabe que existem outras salas.
//
//   modo festa  (default)       uma sala única e permanente; quem liga cai nela
//   modo online (QUIZ_ONLINE=1) salas criadas a pedido, com código e validade
class RoomManager {
  constructor(io, gameConfig, { online = false, adminPin = null, maxRooms = 500, idleMs = 30 * 60_000, now = Date.now } = {}) {
    this.io = io;
    this.config = gameConfig;
    this.online = online;
    this.maxRooms = maxRooms;
    this.idleMs = idleMs;
    this.now = now;
    this.rooms = new Map(); // code -> room
    this.partyRoom = online ? null : this._open(PARTY_CODE, adminPin);
  }

  _open(code, adminPin) {
    const channel = createRoomChannel(this.io, code);
    const room = {
      code,
      channel,
      adminPin: String(adminPin || crypto.randomInt(100_000, 1_000_000)),
      emptySince: this.now(),
      game: new Game(channel, this.config, {
        label: code,
        // online o nome não chega para reaver uma equipa: seria dar os pontos
        // a qualquer desconhecido que o lesse na TV
        allowNameResume: !this.online,
        avatarBase: `/api/rooms/${code}/avatars`,
      }),
    };
    this.rooms.set(code, room);
    return room;
  }

  // Devolve a sala nova, ou null se o servidor está cheio.
  create() {
    if (!this.online || this.rooms.size >= this.maxRooms) return null;
    let code;
    do {
      code = Array.from({ length: CODE_LENGTH }, () => CODE_ALPHABET[crypto.randomInt(CODE_ALPHABET.length)]).join('');
    } while (this.rooms.has(code));
    return this._open(code);
  }

  get(code) {
    return this.rooms.get(normalizeCode(code)) || null;
  }

  // Sala pedida por uma ligação. Em modo festa o código é ignorado: há só uma.
  resolve(code) {
    return this.partyRoom || this.get(code);
  }

  // Fecha as salas sem NENHUMA ligação há mais de idleMs. Um jogo com toda a
  // gente temporariamente offline sobrevive; um abandonado não fica para sempre.
  sweep() {
    for (const room of this.rooms.values()) {
      if (room === this.partyRoom) continue;
      if (room.channel.size > 0) {
        room.emptySince = null;
      } else if (room.emptySince === null) {
        room.emptySince = this.now();
      } else if (this.now() - room.emptySince >= this.idleMs) {
        this.close(room);
      }
    }
  }

  close(room) {
    room.game.dispose();
    this.rooms.delete(room.code);
  }

  closeAll() {
    for (const room of [...this.rooms.values()]) this.close(room);
  }
}

module.exports = { RoomManager, normalizeCode, PARTY_CODE };
