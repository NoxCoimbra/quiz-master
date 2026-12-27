import { characterThumb } from '../lib/characters';

const SIZES = { sm: 'size-9 text-sm', md: 'size-14 text-xl', lg: 'size-20 text-3xl', xl: 'size-36 text-6xl' };

// Miniatura da personagem do perfil, ou a inicial.
export function ProfileAvatar({ profile, size = 'md' }) {
  const image = characterThumb(profile.character);
  const className = `shrink-0 rounded-2xl border-2 border-cream bg-teal ${SIZES[size]}`;
  return image ? (
    <img src={image} alt="" className={`object-cover ${className}`} />
  ) : (
    <span aria-hidden="true" className={`flex items-center justify-center font-display text-ink ${className}`}>
      {profile.name.charAt(0).toUpperCase()}
    </span>
  );
}
