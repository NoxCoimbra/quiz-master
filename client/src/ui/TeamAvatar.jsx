import { TEAM_COLORS } from '../config';

const SIZES = {
  sm: 'size-9 text-sm',
  md: 'size-12 text-lg',
  lg: 'size-16 text-2xl',
  xl: 'size-28 text-5xl',
};

// Avatar da equipa: foto ou inicial sobre a cor da equipa + ponto de ligação.
export function TeamAvatar({ team, size = 'md', showConnection = false }) {
  const color = TEAM_COLORS[team.colorId % TEAM_COLORS.length];
  return (
    <div className="relative shrink-0">
      {team.avatarUrl ? (
        <img
          src={team.avatarUrl}
          alt={team.name}
          className={`rounded-2xl object-cover ${SIZES[size]}`}
          style={{ border: `3px solid ${color}` }}
        />
      ) : (
        <div
          className={`flex items-center justify-center rounded-2xl font-display text-white ${SIZES[size]}`}
          style={{ backgroundColor: color }}
        >
          {team.name?.charAt(0).toUpperCase() || '?'}
        </div>
      )}
      {showConnection && !team.connected && (
        <span className="absolute -right-1 -top-1 size-4 rounded-full border-2 border-stage-900 bg-danger" title="desligado" />
      )}
    </div>
  );
}
