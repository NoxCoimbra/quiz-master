import { useState } from 'react';
import { Pencil, Trash2 } from 'lucide-react';
import { admin } from '../net/socket';
import { cleanName } from '../lib/names';
import { NameInput } from '../ui/NameInput';
import { Button, Card, Modal } from '../ui/primitives';
import { useApi } from './api';
import { games, sameName, wins } from './format';
import { ProfileAvatar } from './ProfileAvatar';
import { t } from '../i18n';

function RenameForm({ profile, profiles, onClose }) {
  const [name, setName] = useState(profile.name);
  const typed = cleanName(name);
  const taken = profiles.some((p) => p.id !== profile.id && sameName(p.name, typed));
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        admin.renameProfile(profile.id, typed);
        onClose();
      }}
      className="flex flex-col gap-4"
    >
      <NameInput
        value={name}
        onChange={setName}
        aria-label={t('Nome do perfil', 'Profile name')}
        className="px-4 py-3 text-lg font-bold"
      />
      {taken && <p className="font-bold text-danger">{t('Já há um perfil com este nome.', 'There is already a profile with this name.')}</p>}
      <div className="flex justify-end gap-2">
        <Button type="button" variant="ghost" onClick={onClose}>{t('Cancelar', 'Cancel')}</Button>
        <Button type="submit" disabled={taken || !typed}>{t('Mudar nome', 'Rename')}</Button>
      </div>
    </form>
  );
}

// Painel do anfitrião: corrigir nomes e apagar perfis.
export function ProfilesPanel() {
  const { data } = useApi('profiles');
  const [renaming, setRenaming] = useState(null);
  const [deleting, setDeleting] = useState(null);
  const profiles = data?.profiles || [];

  return (
    <Card className="max-sm:p-4">
      <div className="mb-4 flex items-center justify-between gap-2">
        <h2 className="font-display text-xl text-accent">{t('Perfis', 'Profiles')} ({profiles.length})</h2>
        <a href="/records" target="_blank" rel="noreferrer" className="flex min-h-11 items-center text-sm font-bold text-cream/90 underline hover:text-accent">
          {t('Quadro de honra', 'Hall of fame')}
        </a>
      </div>
      {profiles.length === 0 && <p className="text-cream/80">{t('Guardam-se ao entrar no jogo', 'Saved when joining the game')}</p>}
      <ul className="flex flex-col gap-2">
        {profiles.map((p) => (
          <li key={p.id} className="flex items-center gap-2 rounded-2xl bg-stage-800 px-2.5 py-1.5">
            <ProfileAvatar profile={p} size="sm" />
            <span className="min-w-0 flex-1">
              <span className="block truncate font-bold">{p.name}</span>
              <span className="block text-sm text-cream/80">{games(p.games)}, {wins(p.wins)}</span>
            </span>
            <button onClick={() => setRenaming(p)} aria-label={t(`Mudar o nome de ${p.name}`, `Rename ${p.name}`)} className="flex size-11 items-center justify-center text-cream/85 hover:text-accent">
              <Pencil className="size-4" />
            </button>
            <button onClick={() => setDeleting(p)} aria-label={t(`Apagar ${p.name}`, `Delete ${p.name}`)} className="flex size-11 items-center justify-center text-cream/85 hover:text-danger">
              <Trash2 className="size-4" />
            </button>
          </li>
        ))}
      </ul>

      <Modal open={!!renaming} title={t('Mudar nome', 'Rename')} onClose={() => setRenaming(null)}>
        {renaming && <RenameForm profile={renaming} profiles={profiles} onClose={() => setRenaming(null)} />}
      </Modal>
      <Modal open={!!deleting} title={t(`Apagar ${deleting?.name}?`, `Delete ${deleting?.name}?`)} onClose={() => setDeleting(null)}>
        <p className="mb-4 text-cream/85">
          {t(
            'Perde o perfil e todas as conquistas. O nome continua na lista de jogos passados.',
            'The profile and all achievements are lost. The name stays in the list of past games.'
          )}
        </p>
        <div className="flex justify-end gap-2">
          <Button variant="ghost" onClick={() => setDeleting(null)}>{t('Cancelar', 'Cancel')}</Button>
          <Button
            variant="danger"
            onClick={() => {
              admin.deleteProfile(deleting.id);
              setDeleting(null);
            }}
          >
            {t('Apagar perfil', 'Delete profile')}
          </Button>
        </div>
      </Modal>
    </Card>
  );
}
