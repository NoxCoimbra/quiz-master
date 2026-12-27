import { useState } from 'react';
import { Pencil, Trash2 } from 'lucide-react';
import { admin } from '../net/socket';
import { Button, Card, Modal } from '../ui/primitives';
import { useApi } from './api';
import { games, sameName, wins } from './format';
import { ProfileAvatar } from './ProfileAvatar';
import { t } from '../i18n';

function RenameForm({ profile, profiles, onClose }) {
  const [name, setName] = useState(profile.name);
  const taken = profiles.some((p) => p.id !== profile.id && sameName(p.name, name));
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        admin.renameProfile(profile.id, name.trim());
        onClose();
      }}
      className="flex flex-col gap-4"
    >
      <input
        value={name}
        onChange={(e) => setName(e.target.value)}
        maxLength={20}
        aria-label={t('Nome do perfil', 'Profile name')}
        className="rounded-2xl border border-stage-line bg-stage-900 px-4 py-3 text-lg font-bold outline-none focus:border-accent"
      />
      {taken && <p className="font-bold text-danger">{t('Já há um perfil com este nome.', 'There is already a profile with this name.')}</p>}
      <div className="flex justify-end gap-2">
        <Button type="button" variant="ghost" onClick={onClose}>{t('Cancelar', 'Cancel')}</Button>
        <Button type="submit" disabled={taken || !name.trim()}>{t('Mudar nome', 'Rename')}</Button>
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
    <Card>
      <div className="mb-4 flex items-center justify-between gap-2">
        <h2 className="font-display text-lg text-accent">{t('Perfis', 'Profiles')} ({profiles.length})</h2>
        <a href="/records" target="_blank" rel="noreferrer" className="text-sm font-bold text-white/75 underline hover:text-white">
          {t('Quadro de honra', 'Hall of fame')}
        </a>
      </div>
      {profiles.length === 0 && <p className="text-white/60">{t('Guardam-se ao entrar no jogo', 'Saved when joining the game')}</p>}
      <ul className="flex flex-col gap-2">
        {profiles.map((p) => (
          <li key={p.id} className="flex items-center gap-3 rounded-xl bg-stage-800 px-3 py-2">
            <ProfileAvatar profile={p} size="sm" />
            <span className="min-w-0 flex-1">
              <span className="block truncate font-bold">{p.name}</span>
              <span className="block text-xs text-white/60">{games(p.games)}, {wins(p.wins)}</span>
            </span>
            <button onClick={() => setRenaming(p)} aria-label={t(`Mudar o nome de ${p.name}`, `Rename ${p.name}`)} className="p-2 text-white/60 hover:text-white">
              <Pencil className="size-4" />
            </button>
            <button onClick={() => setDeleting(p)} aria-label={t(`Apagar ${p.name}`, `Delete ${p.name}`)} className="p-2 text-white/60 hover:text-danger">
              <Trash2 className="size-4" />
            </button>
          </li>
        ))}
      </ul>

      <Modal open={!!renaming} title={t('Mudar nome', 'Rename')} onClose={() => setRenaming(null)}>
        {renaming && <RenameForm profile={renaming} profiles={profiles} onClose={() => setRenaming(null)} />}
      </Modal>
      <Modal open={!!deleting} title={t(`Apagar ${deleting?.name}?`, `Delete ${deleting?.name}?`)} onClose={() => setDeleting(null)}>
        <p className="mb-4 text-white/75">
          {t(
            'Perde o perfil, a foto e todas as conquistas. O nome continua na lista de jogos passados.',
            'The profile, photo and all achievements are lost. The name stays in the list of past games.'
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
