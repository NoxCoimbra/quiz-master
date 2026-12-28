import { useState } from 'react';
import { Volume2 } from 'lucide-react';
import { setSound } from '../net/socket';
import { useMyTeam, useTeams } from '../state/store';
import { teamSoundById } from '../lib/teamSoundCatalog';
import { SoundPicker } from '../ui/SoundPicker';
import { Button, Modal } from '../ui/primitives';
import { t } from '../i18n';

// No lobby: o som com que a equipa se ouve na TV, e trocá-lo. Mostra sempre o que
// o servidor tem; se o som pedido já for de outra equipa, aparece trancado.
export function TeamSoundBar() {
  const [open, setOpen] = useState(false);
  const myTeam = useMyTeam();
  const teams = useTeams();
  const sound = teamSoundById(myTeam?.soundId);
  if (!sound) return null;
  return (
    <div className="px-4 pt-4">
      <button type="button" onClick={() => setOpen(true)} className="key key-thin mx-auto flex min-h-14 w-full max-w-md items-center gap-3 rounded-2xl px-4 py-2 text-left text-cream">
        <span className="text-3xl leading-none" aria-hidden="true">{sound.icon}</span>
        <span className="min-w-0 flex-1 leading-tight">
          <span className="block text-sm text-cream/85">{t('O teu som na TV', 'Your sound on the TV')}</span>
          <span className="block font-display text-lg">{t(sound.name.pt, sound.name.en)}</span>
        </span>
        <span className="flex shrink-0 items-center gap-1.5 font-bold text-accent">
          <Volume2 className="size-5" aria-hidden="true" /> {t('Mudar', 'Change')}
        </span>
      </button>
      <Modal open={open} title={t('Escolhe o teu som', 'Pick your sound')} onClose={() => setOpen(false)}>
        <SoundPicker value={sound.id} onChange={setSound} teams={teams.filter((team) => team !== myTeam)} />
        <Button onClick={() => setOpen(false)} className="mt-5 w-full font-display text-lg">{t('Pronto', 'Done')}</Button>
      </Modal>
    </div>
  );
}
