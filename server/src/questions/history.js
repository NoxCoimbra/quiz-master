const crypto = require('crypto');
const path = require('path');
const { writeAtomic, readJson } = require('../utils/jsonFile');

// Que perguntas e temas o grupo já viu, em <dir>/question-history.json, para que
// várias noites seguidas não repitam o banco:
//   { game: 7, seen: { <chave da pergunta>: 5 }, offered: { 'choice:Memes': 6 } }
// Os números são o jogo em que aconteceu pela última vez (0 = nunca). Sem dir
// fica só em memória. Qualquer problema com o ficheiro = começa do zero.

const FILE = 'question-history.json';
const keys = new WeakMap();

// O id traz a posição no ficheiro e muda quando se acrescenta uma pergunta a meio;
// a chave vem do conteúdo.
function keyOf(q) {
  if (!keys.has(q)) {
    const answer = q.options && [q.correct].flat().map((i) => q.options[i]);
    const content = JSON.stringify([q.type, q.text || q.left, q.right, q.media?.url, answer]);
    keys.set(q, crypto.createHash('sha1').update(content).digest('hex').slice(0, 12));
  }
  return keys.get(q);
}

function numbers(object) {
  if (!object || typeof object !== 'object') return [];
  return Object.entries(object).filter(([, n]) => Number.isInteger(n) && n > 0);
}

class QuestionHistory {
  constructor(dir = null) {
    this.file = dir && path.join(dir, FILE);
    this.game = 0;
    this.seen = new Map();
    this.offered = new Map();
    this.before = new Map(); // chave -> valor anterior ao jogo atual, para unmarkSeen
    this.starting = true; // só conta como jogo novo quando sair a primeira pergunta
    this._load();
  }

  _load() {
    if (!this.file) return;
    let saved = null;
    try {
      saved = readJson(this.file);
    } catch (err) {
      console.error('⚠️  histórico de perguntas ignorado:', err.message);
    }
    this.seen = new Map(numbers(saved?.seen));
    this.offered = new Map(numbers(saved?.offered));
    for (const n of [saved?.game, ...this.seen.values(), ...this.offered.values()]) {
      if (Number.isInteger(n) && n > this.game) this.game = n;
    }
  }

  _save() {
    if (!this.file) return;
    try {
      const data = { game: this.game, seen: Object.fromEntries(this.seen), offered: Object.fromEntries(this.offered) };
      writeAtomic(this.file, JSON.stringify(data));
      this.failed = false;
    } catch (err) {
      // disco cheio ou só de leitura: o jogo segue com o que está em memória
      if (!this.failed) console.error('⚠️  não foi possível gravar o histórico de perguntas:', err.message);
      this.failed = true;
    }
  }

  newGame() {
    this.starting = true;
  }

  _begin() {
    if (!this.starting) return;
    this.starting = false;
    this.game += 1;
    this.before.clear();
  }

  lastSeen(question) {
    return this.seen.get(keyOf(question)) || 0;
  }

  markSeen(questions) {
    if (questions.length === 0) return;
    this._begin();
    for (const key of questions.map(keyOf)) {
      if (!this.before.has(key)) this.before.set(key, this.seen.get(key) || 0);
      this.seen.set(key, this.game);
    }
    this._save();
  }

  // Desfaz o markSeen deste jogo (a pergunta não chegou a ser mostrada).
  unmarkSeen(questions) {
    if (questions.length === 0) return;
    for (const key of questions.map(keyOf)) {
      const previous = this.before.get(key);
      if (previous === undefined) continue;
      if (previous) this.seen.set(key, previous);
      else this.seen.delete(key);
      this.before.delete(key);
    }
    this._save();
  }

  lastOffered(type, category) {
    return this.offered.get(`${type}:${category}`) || 0;
  }

  markOffered(type, categories) {
    if (categories.length === 0) return;
    this._begin();
    categories.forEach((category) => this.offered.set(`${type}:${category}`, this.game));
    this._save();
  }
}

module.exports = QuestionHistory;
