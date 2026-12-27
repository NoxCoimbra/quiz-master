import { Link } from 'react-router-dom';
import { saveProfile } from '../net/socket';
import { useStore } from '../state/store';
import { Button } from '../ui/primitives';
import { AWARDS } from './awards';
import { t } from '../i18n';

const SAVE_ERRORS = {
  perfil_existe: t('Já há um perfil com este nome.', 'There is already a profile with this name.'),
  perfis_cheios: t('Já não cabem mais perfis.', 'There is no room for more profiles.'),
};

// Fim do jogo no telemóvel: o que ganhei, e guardar-me para a próxima.
export function MyNight({ gameResult, myTeamId }) {
  const profileId = useStore((s) => s.teams.find((team) => team.teamId === myTeamId)?.profileId);
  const saved = useStore((s) => s.profileSaved);
  const { awards = [], unlocks = [] } = gameResult?.highlights || {};
  const mine = [
    ...awards.filter((a) => a.teamId === myTeamId && AWARDS[a.id]).map((a) => ({
      key: a.id, icon: AWARDS[a.id].icon, name: AWARDS[a.id].title, text: AWARDS[a.id].format(a.value),
    })),
    ...unlocks.filter((u) => u.teamId === myTeamId).map((u) => ({ key: `u-${u.id}`, ...u })),
  ];

  return (
    <div className="mt-2 flex w-full max-w-sm flex-col gap-4">
      {mine.length > 0 && (
        <ul className="stagger flex flex-col gap-2 text-left">
          {mine.map(({ key, icon, name, text }) => (
            <li key={key} className="flex items-center gap-3 rounded-2xl border-2 border-stage-line bg-stage-900 px-4 py-3">
              <span className="text-3xl" aria-hidden="true">{icon}</span>
              <span>
                <span className="block font-bold">{name}</span>
                <span className="block text-sm text-cream/85">{text}</span>
              </span>
            </li>
          ))}
        </ul>
      )}
      {profileId ? (
        <Link to={`/records/${profileId}`} className="key key-accent rounded-2xl px-5 py-4 font-display text-lg">
          {t('Ver o meu perfil', 'See my profile')}
        </Link>
      ) : (
        <>
          <Button className="py-4 font-display text-lg" onClick={saveProfile}>{t('Guardar o meu perfil', 'Save my profile')}</Button>
          <p className="text-sm text-cream/85" role="status">
            {saved && !saved.ok
              ? SAVE_ERRORS[saved.code] || t('Não foi possível guardar. Tenta outra vez.', "Couldn't save. Try again.")
              : t('Este jogo fica a contar para os teus recordes.', 'This game will count towards your records.')}
          </p>
        </>
      )}
    </div>
  );
}
