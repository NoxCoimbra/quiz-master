const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const { normalizeName } = require('../utils/ids');
const { cleanName, cutName, NAME_MAX } = require('../utils/names');
const { validateRecipe, defaultRecipe } = require('../players/recipe');
const { isSound } = require('../players/sound');

// O que sobrevive entre jogos: perfis e registo de jogos, em ficheiros JSON.
//   <dir>/profiles.json      perfis
//   <dir>/avatars/<id>       foto de cada perfil
//   <dir>/games/<id>.json    um ficheiro por jogo
// Só se guardam FACTOS; as estatísticas são sempre calculadas a partir deles.

const DEFAULT_DIR = path.join(__dirname, '../../data');
const MAX_PROFILES = 200; // o link remoto é público: ninguém enche o disco
const UUID = /^[0-9a-f-]{36}$/;

// tmp + rename: uma falha de energia a meio nunca deixa um ficheiro truncado.
function writeAtomic(file, data) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const tmp = `${file}.tmp`;
  fs.writeFileSync(tmp, data);
  fs.renameSync(tmp, file);
}

// Ficheiro ilegível: põe-se de lado (não se apaga) e o jogo arranca na mesma.
function readJson(file) {
  let raw;
  try {
    raw = fs.readFileSync(file, 'utf8');
  } catch (err) {
    if (err.code !== 'ENOENT') console.error(`⚠️  não foi possível ler ${file}:`, err.message);
    return null;
  }
  try {
    return JSON.parse(raw);
  } catch {
    console.error(`⚠️  ${file} está corrompido — guardado como .corrompido e ignorado`);
    fs.renameSync(file, `${file}.corrompido`);
    return null;
  }
}

class ProfileStore {
  constructor(dir = process.env.QUIZ_DATA_DIR || DEFAULT_DIR) {
    this.dir = dir;
    this.profiles = new Map(); // id -> { id, name, character, soundId | null, avatar: {mime, version} | null, createdAt }
    this.games = new Map(); // id -> registo de jogo (ver MatchRecorder)
    this.version = 0; // muda a cada escrita: invalida estatísticas em cache
    this._load();
  }

  _load() {
    const saved = (readJson(path.join(this.dir, 'profiles.json'))?.profiles || []).filter((p) => UUID.test(p?.id) && p.name);
    // primeiro os nomes que já cabem: são os compridos que cedem se ficarem iguais
    saved.sort((a, b) => (cleanName(a.name) !== a.name) - (cleanName(b.name) !== b.name));
    for (const p of saved) {
      // o catálogo de peças pode ter mudado desde que o perfil foi guardado
      const recipe = validateRecipe(p.character);
      this.profiles.set(p.id, {
        ...p,
        name: this._freeName(p.name),
        character: recipe.ok ? recipe.recipe : defaultRecipe(p.id),
        soundId: isSound(p.soundId) ? p.soundId : null,
      });
    }
    const gamesDir = path.join(this.dir, 'games');
    const files = fs.existsSync(gamesDir) ? fs.readdirSync(gamesDir).filter((f) => f.endsWith('.json')) : [];
    for (const file of files) {
      const game = readJson(path.join(gamesDir, file));
      if (UUID.test(game?.id) && Array.isArray(game.teams) && Array.isArray(game.rounds)) this.games.set(game.id, game);
    }
  }

  // Nomes guardados quando o limite era maior são cortados. Dois que fiquem
  // iguais distinguem-se por um número: o nome também serve para retomar o lugar.
  _freeName(name) {
    let free = cleanName(name);
    for (let n = 2; this.findByName(free); n++) {
      free = `${cutName(cleanName(name), NAME_MAX - ` ${n}`.length).trim()} ${n}`;
    }
    return free;
  }

  _saveProfiles() {
    this.version += 1;
    writeAtomic(path.join(this.dir, 'profiles.json'), JSON.stringify({ profiles: this.list() }, null, 2));
  }

  // ── perfis ─────────────────────────────────────────────────────────
  list() {
    return [...this.profiles.values()].sort((a, b) => a.name.localeCompare(b.name));
  }

  get(id) {
    return this.profiles.get(id) || null;
  }

  findByName(name) {
    const norm = normalizeName(cleanName(name));
    return this.list().find((p) => normalizeName(p.name) === norm) || null;
  }

  create({ name, character, avatar, soundId }) {
    const clean = cleanName(name);
    if (!clean) return { ok: false, code: 'nome_vazio' };
    if (this.findByName(clean)) return { ok: false, code: 'perfil_existe' };
    if (this.profiles.size >= MAX_PROFILES) return { ok: false, code: 'perfis_cheios' };
    const id = crypto.randomUUID();
    const recipe = validateRecipe(character);
    const profile = {
      id,
      name: clean,
      character: recipe.ok ? recipe.recipe : defaultRecipe(id),
      soundId: isSound(soundId) ? soundId : null,
      avatar: null,
      createdAt: Date.now(),
    };
    this.profiles.set(id, profile);
    if (avatar) this._writeAvatar(profile, avatar);
    this._saveProfiles();
    return { ok: true, profile };
  }

  // Personagem, foto ou som novos, já validados.
  update(id, { character, avatar, soundId }) {
    const profile = this.get(id);
    if (!profile) return;
    if (character) profile.character = character;
    if (soundId) profile.soundId = soundId;
    if (avatar) this._writeAvatar(profile, avatar);
    this._saveProfiles();
  }

  rename(id, name) {
    const profile = this.get(id);
    const clean = cleanName(name);
    if (!profile) return { ok: false, code: 'perfil_inexistente' };
    if (!clean) return { ok: false, code: 'nome_vazio' };
    const taken = this.findByName(clean);
    if (taken && taken.id !== id) return { ok: false, code: 'perfil_existe' };
    profile.name = clean;
    this._saveProfiles();
    return { ok: true, profile };
  }

  // Apaga perfil e foto. Os jogos ficam (são também dos outros), sem ligação.
  remove(id) {
    if (!this.profiles.delete(id)) return false;
    fs.rmSync(this._avatarFile(id), { force: true });
    for (const game of this.games.values()) {
      const mine = game.teams.filter((t) => t.profileId === id);
      if (mine.length === 0) continue;
      mine.forEach((t) => (t.profileId = null));
      this.saveGame(game);
    }
    this._saveProfiles();
    return true;
  }

  // ── fotos ──────────────────────────────────────────────────────────
  _avatarFile(id) {
    return path.join(this.dir, 'avatars', id);
  }

  _writeAvatar(profile, { buffer, mime }) {
    writeAtomic(this._avatarFile(profile.id), buffer);
    profile.avatar = { mime, version: (profile.avatar?.version || 0) + 1 };
  }

  avatar(id) {
    const profile = this.get(id);
    if (!profile?.avatar) return null;
    try {
      return { mime: profile.avatar.mime, buffer: fs.readFileSync(this._avatarFile(id)) };
    } catch {
      return null;
    }
  }

  // ── jogos ──────────────────────────────────────────────────────────
  saveGame(game) {
    this.games.set(game.id, game);
    this.version += 1;
    writeAtomic(path.join(this.dir, 'games', `${game.id}.json`), JSON.stringify(game));
  }

  listGames() {
    return [...this.games.values()].sort((a, b) => a.startedAt - b.startedAt);
  }
}

module.exports = ProfileStore;
