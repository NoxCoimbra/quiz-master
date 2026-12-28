const { newTeamId, normalizeName } = require('../utils/ids');
const { cleanName: clean } = require('../utils/names');
const { validateRecipe, defaultRecipe } = require('../players/recipe');
const { isSound, defaultSound } = require('../players/sound');

// Estado do jogo. Equipas SEMPRE indexadas por teamId (uuid) — nunca por socket.id.
// O socket é um detalhe de transporte: cai, volta, é substituído; a equipa sobrevive.

const MAX_AVATAR_BYTES = 512 * 1024;

class GameState {
  constructor({ maxTeams = 8 } = {}) {
    this.maxTeams = maxTeams;
    this.teams = new Map(); // teamId -> team
    this.socketToTeam = new Map(); // socket.id -> teamId
    this.avatars = new Map(); // teamId -> { buffer, mime, version }
    this.scoreLog = []; // trilho append-only de todas as mudanças de pontos
    this.usedQuestionIds = new Set();
    this.usedCategories = new Set();
    this.hostTeamId = null; // anfitrião-jogador (jogo remoto sem página de admin)
  }

  // Anfitrião = a equipa LIGADA que entrou primeiro. Auto-reparável e
  // determinístico: se o anfitrião cair, passa à seguinte mais antiga;
  // se voltar, recupera (foi a primeira a entrar). Devolve true se mudou.
  ensureHost() {
    const connected = [...this.teams.values()]
      .filter((t) => t.connected)
      .sort((a, b) => a.joinedAt - b.joinedAt);
    const next = connected.length ? connected[0].teamId : null;
    const changed = next !== this.hostTeamId;
    this.hostTeamId = next;
    return changed;
  }

  // team: { teamId, name, colorId, score, connected, socketId, avatarVersion, character, soundId, joinedAt }
  joinOrResume({ name, teamId, avatar, character, soundId }, socketId) {
    const cleanName = clean(name);

    // 1) resume por teamId (telemóvel guardou a identidade)
    let team = teamId ? this.teams.get(teamId) : null;

    // este socket já tem equipa (duplo toque em "Entrar"): devolve a mesma
    if (!team) team = this.teams.get(this.socketToTeam.get(socketId)) || null;

    // 2) resume por nome normalizado (telemóvel novo, mesmo nome de equipa)
    if (!team && cleanName) {
      team = this.teamByName(cleanName);
    }

    if (team) {
      const previousTeamId = this.socketToTeam.get(socketId);
      if (previousTeamId && previousTeamId !== team.teamId) this.markDisconnected(socketId);
      const replacedSocketId = team.socketId && team.socketId !== socketId ? team.socketId : null;
      if (replacedSocketId) this.socketToTeam.delete(replacedSocketId);
      team.socketId = socketId;
      team.connected = true;
      this.socketToTeam.set(socketId, team.teamId);
      if (avatar) this.setAvatar(team.teamId, avatar);
      if (character) this.setCharacter(team.teamId, character);
      if (soundId) this.setSound(team.teamId, soundId);
      return { ok: true, team, resumed: true, replacedSocketId };
    }

    // 3) criar equipa nova
    if (!cleanName) return { ok: false, code: 'nome_vazio' };
    if (this.teams.size >= this.maxTeams) return { ok: false, code: 'sala_cheia' };

    const id = newTeamId();
    team = {
      teamId: id,
      name: cleanName,
      colorId: this._nextColorId(),
      score: 0,
      connected: true,
      socketId,
      avatarVersion: 0,
      profileId: null, // perfil guardado (ver src/profiles) — null = convidado
      character: defaultRecipe(id, this.activeTeams().map((t) => t.character)),
      soundId: defaultSound(id, this.activeTeams().map((t) => t.soundId)),
      joinedAt: Date.now(),
    };
    this.teams.set(id, team);
    this.socketToTeam.set(socketId, id);
    if (avatar) this.setAvatar(id, avatar);
    if (character) this.setCharacter(id, character);
    if (soundId) this.setSound(id, soundId);
    return { ok: true, team, resumed: false, replacedSocketId: null };
  }

  _nextColorId() {
    const used = new Set([...this.teams.values()].map((t) => t.colorId));
    for (let c = 0; c < this.maxTeams; c++) {
      if (!used.has(c)) return c;
    }
    return 0;
  }

  // avatar: data URL "data:image/jpeg;base64,..."
  setAvatar(teamId, dataUrl) {
    const team = this.teams.get(teamId);
    if (!team || typeof dataUrl !== 'string') return false;
    const match = dataUrl.match(/^data:(image\/(?:jpeg|png|webp));base64,(.+)$/);
    if (!match) return false;
    const buffer = Buffer.from(match[2], 'base64');
    if (buffer.length > MAX_AVATAR_BYTES) return false;
    team.avatarVersion += 1;
    this.avatars.set(teamId, { buffer, mime: match[1], version: team.avatarVersion });
    return true;
  }

  // Receita inválida não impede ninguém de jogar: fica a personagem que já tinha.
  setCharacter(teamId, input) {
    const team = this.teams.get(teamId);
    const result = validateRecipe(input);
    if (!team || !result.ok) return false;
    team.character = result.recipe;
    return true;
  }

  // Som desconhecido ou já de outra equipa: fica o que tinha.
  setSound(teamId, soundId) {
    const team = this.teams.get(teamId);
    if (!team || !isSound(soundId)) return { ok: false, code: 'som_invalido' };
    if (this.activeTeams().some((t) => t !== team && t.soundId === soundId)) return { ok: false, code: 'som_ocupado' };
    team.soundId = soundId;
    return { ok: true };
  }

  getAvatar(teamId) {
    return this.avatars.get(teamId) || null;
  }

  resolveSocket(socketId) {
    return this.socketToTeam.get(socketId) || null;
  }

  getTeam(teamId) {
    return this.teams.get(teamId) || null;
  }

  markDisconnected(socketId) {
    const teamId = this.socketToTeam.get(socketId);
    if (!teamId) return null;
    this.socketToTeam.delete(socketId);
    const team = this.teams.get(teamId);
    if (team && team.socketId === socketId) {
      team.connected = false;
      team.socketId = null;
    }
    return teamId;
  }

  teamByProfile(profileId) {
    return this.activeTeams().find((t) => t.profileId === profileId) || null;
  }

  teamByName(name) {
    const norm = normalizeName(name);
    return this.activeTeams().find((t) => normalizeName(t.name) === norm) || null;
  }

  removeTeam(teamId) {
    const team = this.teams.get(teamId);
    if (!team) return false;
    if (team.socketId) this.socketToTeam.delete(team.socketId);
    this.teams.delete(teamId);
    this.avatars.delete(teamId);
    return true;
  }

  activeTeams() {
    return [...this.teams.values()];
  }

  // Equipas a quem faz sentido dar a vez (escolher tema, girar, descrever…):
  // as ligadas — ou todas, se por momentos não houver nenhuma.
  presentTeams() {
    const connected = this.activeTeams().filter((t) => t.connected);
    return connected.length > 0 ? connected : this.activeTeams();
  }

  publicTeams() {
    return [...this.teams.values()]
      .sort((a, b) => a.joinedAt - b.joinedAt)
      .map((t) => ({
        teamId: t.teamId,
        name: t.name,
        colorId: t.colorId,
        score: t.score,
        connected: t.connected,
        character: t.character,
        soundId: t.soundId,
        profileId: t.profileId,
        avatarUrl: this.avatars.has(t.teamId)
          ? `/api/avatars/${t.teamId}?v=${t.avatarVersion}`
          : null,
      }));
  }

  leaderboard() {
    return this.publicTeams().sort((a, b) => b.score - a.score);
  }

  // Jogo novo com as mesmas equipas. As perguntas já vistas ficam para o fim da
  // fila (ver questions/history.js), por isso não é preciso excluí-las aqui.
  resetScores() {
    for (const team of this.teams.values()) team.score = 0;
    this.scoreLog = [];
    this.usedQuestionIds.clear();
    this.usedCategories.clear();
  }

  reset() {
    this.teams.clear();
    this.socketToTeam.clear();
    this.avatars.clear();
    this.scoreLog = [];
    this.usedQuestionIds.clear();
    this.usedCategories.clear();
    this.hostTeamId = null;
  }
}

module.exports = GameState;
