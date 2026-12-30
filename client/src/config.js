// Uma origem só: em produção o Express serve o cliente; em dev o Vite faz
// proxy de /socket.io e /api para :3000. O socket liga sempre à própria origem.
export const SOCKET_URL = window.location.origin;

// Metadados visuais por ronda (o catálogo autoritativo vem do servidor).
export const ROUND_META = {
  fastFinger: { icon: '⚡', accent: 'text-accent' },
  ordering: { icon: '🔢', accent: 'text-info' },
  pointThief: { icon: '🥷', accent: 'text-danger' },
  highStakes: { icon: '🎰', accent: 'text-accent' },
  dart: { icon: '🎯', accent: 'text-danger' },
  bomb: { icon: '💣', accent: 'text-danger' },
  reflex: { icon: '🫨', accent: 'text-info' },
  wheel: { icon: '🎡', accent: 'text-accent' },
  finalCountdown: { icon: '💀', accent: 'text-danger' },
  batoteiro: { icon: '🕵️', accent: 'text-accent' },
  mentiraColetiva: { icon: '🤥', accent: 'text-danger' },
  interprete: { icon: '🗣️', accent: 'text-info' },
  cadeia: { icon: '⛓️', accent: 'text-accent' },
  chaoCai: { icon: '🕳️', accent: 'text-danger' },
  cofre: { icon: '💰', accent: 'text-accent' },
  oQueEIsto: { icon: '🔍', accent: 'text-info' },
  salto: { icon: '🦘', accent: 'text-accent' },
  theFloor: { icon: '🗺️', accent: 'text-info' },
};

// Cor de uma equipa como variável CSS — fonte única da paleta: @theme em index.css.
export const teamColor = (colorId) => `var(--color-team-${Math.abs(colorId ?? 0) % 8})`;

export const ANSWER_LABELS = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I'];
