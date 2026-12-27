import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Camera, Plus, Trophy } from 'lucide-react';
import { join } from '../net/socket';
import { useStore, useTeams, useYou } from '../state/store';
import { loadLastProfile } from '../state/identity';
import { useHello } from '../hooks/useHello';
import { compressImage } from '../lib/compressImage';
import { PRESETS, presetFor } from '../lib/characters';
import { useApi } from '../profiles/api';
import { games, sameName, wins } from '../profiles/format';
import { ProfileAvatar } from '../profiles/ProfileAvatar';
import { CharacterPicker } from '../ui/CharacterPicker';
import { ConnectionBanner } from '../ui/ConnectionBanner';
import { LogoLockup } from '../ui/LogoLockup';
import { Button } from '../ui/primitives';
import { t } from '../i18n';

const ERROR_MESSAGES = {
  sala_cheia: t('O jogo está cheio (máx. 8 equipas)', 'The game is full (max 8 teams)'),
  nome_vazio: t('Escreve um nome', 'Enter a name'),
  perfil_em_uso: t('Este perfil já está a jogar noutro telemóvel', 'This profile is already playing on another phone'),
  perfil_existe: t('Já há um perfil com este nome', 'There is already a profile with this name'),
  perfil_inexistente: t('Este perfil foi apagado', 'This profile was deleted'),
};
const PHOTO_ERROR = t('Não foi possível usar essa foto', "Couldn't use that photo");

// ── Quem joga? ────────────────────────────────────────────────────────
function ProfileList({ profiles, onPick, onNew }) {
  const teams = useTeams();
  const lastId = loadLastProfile();
  const isPlaying = (id) => teams.some((team) => team.profileId === id && team.connected);
  // o perfil deste telemóvel primeiro; depois quem joga mais
  const sorted = [...profiles].sort((a, b) => (b.id === lastId) - (a.id === lastId) || b.games - a.games);

  return (
    <div className="flex w-full max-w-sm flex-col gap-3 animate-slide-up">
      <h2 className="mb-1 text-center font-display text-2xl">{t('Quem joga?', "Who's playing?")}</h2>
      {sorted.map((profile) => {
        const playing = isPlaying(profile.id);
        return (
          <button
            key={profile.id}
            type="button"
            disabled={playing}
            onClick={() => onPick(profile)}
            className="flex items-center gap-4 rounded-2xl bg-stage-800 p-3 text-left transition-transform active:scale-[0.98] disabled:opacity-50"
          >
            <ProfileAvatar profile={profile} size="md" />
            <span className="min-w-0">
              <span className="block truncate text-xl font-bold">{profile.name}</span>
              <span className="block text-sm text-white/70">
                {playing ? t('Já está a jogar', 'Already playing') : `${games(profile.games)}, ${wins(profile.wins)}`}
              </span>
            </span>
          </button>
        );
      })}
      <button
        type="button"
        onClick={onNew}
        className="flex items-center gap-4 rounded-2xl border-2 border-dashed border-stage-line p-3 text-left text-xl font-bold transition-transform active:scale-[0.98]"
      >
        <span className="flex size-14 shrink-0 items-center justify-center rounded-2xl bg-stage-800">
          <Plus className="size-7" />
        </span>
        {t('Sou novo aqui', "I'm new here")}
      </button>
    </div>
  );
}

// ── Nome, foto e personagem — de um perfil guardado ou de alguém novo ─
function JoinForm({ profile, profiles, submitting, error, onError, onJoin, onPickProfile, onBack }) {
  const [name, setName] = useState('');
  const [avatar, setAvatar] = useState(null);
  const [characterId, setCharacterId] = useState(() => presetFor(profile?.character)?.id ?? null);
  const [save, setSave] = useState(true);
  const fileRef = useRef(null);

  const photo = avatar || profile?.avatarUrl;
  const namesake = !profile && profiles.find((p) => sameName(p.name, name));
  const blocked = !profile && (!name.trim() || (save && namesake));

  async function onPickAvatar(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      setAvatar(await compressImage(file));
    } catch {
      onError(PHOTO_ERROR);
    }
  }

  function onSubmit(e) {
    e.preventDefault();
    // vai a receita completa: um dia pode vir de um editor em vez de um preset
    const character = PRESETS.find((p) => p.id === characterId)?.recipe;
    onJoin(profile ? { profileId: profile.id, avatar, character } : { name: name.trim(), avatar, character, saveProfile: save });
  }

  return (
    <form onSubmit={onSubmit} className="flex w-full max-w-sm flex-col items-center gap-5 animate-slide-up">
      <button
        type="button"
        onClick={() => fileRef.current?.click()}
        aria-label={t('Escolher foto', 'Choose photo')}
        className="group relative size-32 overflow-hidden rounded-full border-4 border-dashed border-stage-line bg-stage-800 transition-colors hover:border-accent"
      >
        {photo ? (
          <img src={photo} alt="" className="size-full object-cover" />
        ) : (
          <span className="flex size-full flex-col items-center justify-center gap-1 text-white/60">
            <Camera className="size-8" />
            <span className="text-xs">{t('Foto (opcional)', 'Photo (optional)')}</span>
          </span>
        )}
      </button>
      <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={onPickAvatar} />

      {profile ? (
        <h2 className="font-display text-3xl">{profile.name}</h2>
      ) : (
        <>
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            maxLength={20}
            placeholder={t('O teu nome ou da equipa', 'Your name or team name')}
            autoComplete="off"
            className="w-full rounded-2xl border border-stage-line bg-stage-800 px-5 py-4 text-center text-xl font-bold text-white placeholder-white/40 outline-none focus:border-accent"
          />
          {namesake && (
            <button
              type="button"
              onClick={() => onPickProfile(namesake)}
              className="flex w-full items-center gap-3 rounded-2xl bg-stage-700 p-3 text-left active:scale-[0.98]"
            >
              <ProfileAvatar profile={namesake} size="md" />
              <span>
                <span className="block font-bold">{t(`És o perfil ${namesake.name}?`, `Is that you, ${namesake.name}?`)}</span>
                <span className="block text-sm text-white/75">{t('Toca para o usar, ou escolhe outro nome', 'Tap to use it, or choose another name')}</span>
              </span>
            </button>
          )}
          <label className="flex w-full items-center gap-3 rounded-2xl bg-stage-800 p-4">
            <input type="checkbox" checked={save} onChange={(e) => setSave(e.target.checked)} className="size-6 shrink-0 accent-accent" />
            <span>
              <span className="block font-bold">{t('Guardar o meu perfil', 'Save my profile')}</span>
              <span className="block text-sm text-white/70">{t('Para os recordes e para a próxima vez', 'For the records and for next time')}</span>
            </span>
          </label>
        </>
      )}

      <CharacterPicker value={characterId} onChange={setCharacterId} />

      {error && <p role="alert" className="font-bold text-danger">{error}</p>}

      <Button type="submit" disabled={submitting || !!blocked} className="sticky bottom-4 z-10 w-full py-4 text-xl shadow-2xl disabled:bg-stage-700 disabled:text-white disabled:opacity-100">
        {submitting ? t('A entrar…', 'Joining…') : t('Entrar no Jogo', 'Join the Game')}
      </Button>
      {onBack && (
        <button type="button" onClick={onBack} className="min-h-11 font-bold text-white/75">
          {t('Não sou eu', 'Not me')}
        </button>
      )}
    </form>
  );
}

export default function Join() {
  const navigate = useNavigate();
  useHello('player');
  const you = useYou();
  const joinResult = useStore((s) => s.joinResult);
  const { data, error: loadError } = useApi('profiles');

  // null = lista de perfis; { profile } = confirmar esse perfil ou (sem ele) alguém novo
  const [choice, setChoice] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState(null);

  // sessão retomada (identidade válida) → direto para o comando
  useEffect(() => {
    if (you?.teamId) navigate('/play', { replace: true });
  }, [you, navigate]);

  useEffect(() => {
    if (!joinResult) return;
    if (joinResult.ok) {
      navigate('/play', { replace: true });
    } else {
      setSubmitting(false);
      setError(ERROR_MESSAGES[joinResult.code] || t('Não foi possível entrar. Tenta outra vez.', "Couldn't join. Try again."));
    }
  }, [joinResult, navigate]);

  function choose(next) {
    setError(null);
    setChoice(next);
  }

  const ready = data || loadError; // sem perfis legíveis entra-se na mesma, como novo
  const profiles = data?.profiles || [];
  // sem perfis salta-se a lista. Fica decidido: se outro telemóvel guardar um
  // entretanto, não se arranca o formulário das mãos a quem está a escrever.
  if (ready && !choice && profiles.length === 0) setChoice({ profile: null });

  return (
    <div className="min-h-dvh flex flex-col items-center justify-center gap-8 p-6 pt-[max(1.5rem,env(safe-area-inset-top))] pb-[max(1.5rem,env(safe-area-inset-bottom))]">
      <ConnectionBanner />
      <div className="animate-slide-up text-center">
        <LogoLockup />
      </div>

      {ready && !choice && <ProfileList profiles={profiles} onPick={(profile) => choose({ profile })} onNew={() => choose({ profile: null })} />}
      {ready && choice && (
        <JoinForm
          key={choice.profile?.id ?? 'novo'}
          profile={choice.profile}
          profiles={profiles}
          submitting={submitting}
          error={error}
          onError={setError}
          onPickProfile={(profile) => choose({ profile })}
          onBack={profiles.length > 0 ? () => choose(null) : null}
          onJoin={(payload) => {
            setError(null);
            setSubmitting(true);
            join(payload);
          }}
        />
      )}

      {profiles.length > 0 && !choice && (
        <Link to="/records" className="flex min-h-11 items-center gap-2 font-bold text-white/75 hover:text-white">
          <Trophy className="size-5" /> {t('Ver o quadro de honra', 'See the hall of fame')}
        </Link>
      )}
    </div>
  );
}
