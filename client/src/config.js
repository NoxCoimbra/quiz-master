// Uma origem só: em produção o Express serve o cliente; em dev o Vite faz
// proxy de /socket.io e /api para :3000. O socket liga sempre à própria origem.
export const SOCKET_URL = window.location.origin;

// Metadados visuais por ronda (o catálogo autoritativo vem do servidor).
export const ROUND_META = {
  fastFinger: { icon: '⚡', accent: 'text-accent' },
  ordering: { icon: '🔢', accent: 'text-info' },
  pointThief: { icon: '🥷', accent: 'text-danger' },
  buzzQueue: { icon: '🔴', accent: 'text-danger' },
  memory: { icon: '🧠', accent: 'text-info' },
  streak: { icon: '🔥', accent: 'text-accent' },
  highStakes: { icon: '🎰', accent: 'text-accent' },
  dart: { icon: '🎯', accent: 'text-danger' },
  bomb: { icon: '💣', accent: 'text-danger' },
  reflex: { icon: '🫨', accent: 'text-info' },
  wheel: { icon: '🎡', accent: 'text-accent' },
  finalCountdown: { icon: '💀', accent: 'text-danger' },
  batoteiro: { icon: '🕵️', accent: 'text-accent' },
  interprete: { icon: '🗣️', accent: 'text-info' },
  confianca: { icon: '📊', accent: 'text-info' },
  cadeia: { icon: '⛓️', accent: 'text-accent' },
};

// Cor de uma equipa como variável CSS — fonte única da paleta: @theme em index.css.
export const teamColor = (colorId) => `var(--color-team-${Math.abs(colorId ?? 0) % 8})`;

export const ANSWER_LABELS = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H'];
