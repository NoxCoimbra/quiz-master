const { Router } = require('express');
const { profileStats, rivalries, hallOfFame, summarizeGame } = require('./stats');

// Leitura pública de perfis e recordes. Escrever só pelos sockets: entrar no
// jogo cria/atualiza um perfil, o admin (com PIN) renomeia e apaga.
function profilesApi(store, config) {
  const router = Router();
  const roundNames = Object.fromEntries(config.rounds.map((r) => [r.type, r.name]));
  let cache = { version: null, hall: null };

  const publicProfile = (p) => ({
    id: p.id,
    name: p.name,
    character: p.character,
    soundId: p.soundId,
    avatarUrl: p.avatar ? `/api/profiles/${p.id}/avatar?v=${p.avatar.version}` : null,
  });

  const hall = () => {
    if (cache.version !== store.version) {
      cache = { version: store.version, hall: hallOfFame(store.list(), store.listGames()) };
    }
    return cache.hall;
  };

  router.get('/profiles', (_req, res) => {
    const summaries = new Map(hall().players.map((p) => [p.profileId, p]));
    res.json({
      profiles: store.list().map((p) => ({
        ...publicProfile(p),
        games: summaries.get(p.id).games,
        wins: summaries.get(p.id).wins,
      })),
    });
  });

  router.get('/profiles/:id', (req, res) => {
    const profile = store.get(req.params.id);
    if (!profile) return res.status(404).json({ code: 'perfil_inexistente' });
    const games = store.listGames();
    const mine = games.filter((g) => g.teams.some((t) => t.profileId === profile.id));
    return res.json({
      roundNames,
      profile: publicProfile(profile),
      stats: profileStats(profile.id, games),
      rivals: rivalries(profile.id, games, store.list()).map((r) => ({ ...r, profile: publicProfile(store.get(r.profileId)) })),
      games: mine.slice(-10).reverse().map(summarizeGame),
    });
  });

  router.get('/profiles/:id/avatar', (req, res) => {
    const avatar = store.avatar(req.params.id);
    if (!avatar) return res.status(404).end();
    res.set('Content-Type', avatar.mime);
    res.set('Cache-Control', 'public, max-age=86400, immutable');
    return res.send(avatar.buffer);
  });

  router.get('/records', (_req, res) => {
    res.json({ ...hall(), roundNames, profiles: store.list().map(publicProfile) });
  });

  return router;
}

module.exports = profilesApi;
