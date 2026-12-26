import { teamColor } from '../config';
import { characterThumb } from '../lib/characters';
import { t } from '../i18n';

const SIZES = {
  sm: 'size-9 text-sm',
  md: 'size-12 text-lg',
  lg: 'size-16 text-2xl',
  xl: 'size-28 text-5xl',
};

// Avatar da equipa: foto, miniatura da personagem ou inicial sobre a cor da equipa + ponto de ligação.
export function TeamAvatar({ team, size = 'md', showConnection = false }) {
  const color = teamColor(team.colorId);
  const image = team.avatarUrl || characterThumb(team.character);
  return (
    <div className="relative shrink-0">
      {image ? (
        <img
          src={image}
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
        <span className="absolute -right-1 -top-1 size-4 rounded-full border-2 border-stage-900 bg-danger" title={t('desligado', 'disconnected')} />
      )}
    </div>
  );
}
