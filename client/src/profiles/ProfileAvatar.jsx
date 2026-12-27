import { characterThumb } from '../lib/characters';

const SIZES = { sm: 'size-9 text-sm', md: 'size-14 text-xl', lg: 'size-20 text-3xl', xl: 'size-36 text-6xl' };

// Foto do perfil, ou a miniatura da personagem, ou a inicial.
export function ProfileAvatar({ profile, size = 'md' }) {
  const image = profile.avatarUrl || characterThumb(profile.character);
  const className = `shrink-0 rounded-2xl bg-stage-700 ${SIZES[size]}`;
  return image ? (
    <img src={image} alt="" className={`object-cover ${className}`} />
  ) : (
    <span aria-hidden="true" className={`flex items-center justify-center font-display text-white ${className}`}>
      {profile.name.charAt(0).toUpperCase()}
    </span>
  );
}
