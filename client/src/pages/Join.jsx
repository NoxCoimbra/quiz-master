import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Plus, Trophy } from 'lucide-react';
import { join } from '../net/socket';
import { useStore, useTeams, useYou } from '../state/store';
import { loadLastProfile } from '../state/identity';
import { useHello } from '../hooks/useHello';
import { cleanName } from '../lib/names';
import { PRESETS, presetFor } from '../lib/characters';
import { useApi } from '../profiles/api';
import { games, sameName, wins } from '../profiles/format';
import { ProfileAvatar } from '../profiles/ProfileAvatar';
import { CharacterStage } from '../ui/CharacterStage';
import { CharacterPicker } from '../ui/CharacterPicker';
import { SoundPicker } from '../ui/SoundPicker';
import { ConnectionBanner } from '../ui/ConnectionBanner';
import { NameInput } from '../ui/NameInput';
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

// ── Quem joga? ────────────────────────────────────────────────────────
function ProfileList({ profiles, onPick, onNew }) {
  const teams = useTeams();
  const lastId = loadLastProfile();
  const isPlaying = (id) => teams.some((team) => team.profileId === id && team.connected);
  // o perfil deste telemóvel primeiro; depois quem joga mais
  const sorted = [...profiles].sort((a, b) => (b.id === lastId) - (a.id === lastId) || b.games - a.games);

  return (
    <div className="flex w-full max-w-sm flex-col gap-4 animate-slide-up">
      <h2 className="mb-1 text-center font-display text-3xl">{t('Quem joga?', "Who's playing?")}</h2>
      {sorted.map((profile) => {
        const playing = isPlaying(profile.id);
        return (
          <button
            key={profile.id}
            type="button"
            disabled={playing}
            onClick={() => onPick(profile)}
            className="key flex min-w-0 items-center gap-4 rounded-2xl p-3 text-left text-cream disabled:opacity-50"
          >
            <ProfileAvatar profile={profile} size="md" />
            <span className="min-w-0">
              <span className="line-clamp-2 text-xl font-bold leading-tight [overflow-wrap:anywhere]">{profile.name}</span>
              <span className="block text-sm text-cream/80">
                {playing ? t('Já está a jogar', 'Already playing') : `${games(profile.games)}, ${wins(profile.wins)}`}
              </span>
            </span>
          </button>
        );
      })}
      <button
        type="button"
        onClick={onNew}
        className="key key-accent flex items-center gap-4 rounded-2xl p-3 text-left font-display text-xl"
      >
        <span className="flex size-14 shrink-0 items-center justify-center rounded-2xl bg-stage-950 text-accent">
          <Plus className="size-7" />
        </span>
        {t('Sou novo aqui', "I'm new here")}
      </button>
    </div>
  );
}

// ── Nome e personagem — de um perfil guardado ou de alguém novo ───────
function JoinForm({ profile, profiles, submitting, error, onJoin, onPickProfile, onBack }) {
  const [name, setName] = useState('');
  const [characterId, setCharacterId] = useState(() => presetFor(profile?.character)?.id ?? null);
  const [save, setSave] = useState(true);
  const [soundId, setSoundId] = useState(profile?.soundId ?? null);
  // o lugar deste jogador (caiu e está a voltar) não conta como "outra equipa"
  const others = useTeams().filter((team) => (profile ? team.profileId !== profile.id : true) && !sameName(team.name, profile?.name || cleanName(name)));

  const typed = cleanName(name);
  const namesake = !profile && profiles.find((p) => sameName(p.name, typed));
  const blocked = !profile && (!typed || (save && namesake));

  function onSubmit(e) {
    e.preventDefault();
    // vai a receita completa: um dia pode vir de um editor em vez de um preset
    const character = PRESETS.find((p) => p.id === characterId)?.recipe;
    // um som que entretanto ficou ocupado vai na mesma: o servidor dá outro
    const picked = soundId ?? undefined;
    onJoin(profile ? { profileId: profile.id, character, soundId: picked } : { name: typed, character, soundId: picked, saveProfile: save });
  }

  return (
    <form onSubmit={onSubmit} className="flex w-full max-w-sm flex-col items-center gap-5 animate-slide-up short:max-w-2xl">
      <CharacterStage
        key={characterId}
        // o nome que se escreve é o da personagem: aparece logo na placa dela
        nameplate={t('Sem nome', 'No name yet')}
        team={{ name: profile?.name || typed, character: PRESETS.find((p) => p.id === characterId)?.recipe ?? profile?.character }}
        size="min(42vw, 24dvh, 11rem)"
      />

      {!profile && (
        <>
          <div className="flex w-full flex-col gap-2">
            <label htmlFor="nome" className="text-center font-display text-lg">{t('Dá um nome à tua personagem', 'Name your character')}</label>
            <NameInput
              id="nome"
              value={name}
              onChange={setName}
              placeholder={t('O teu nome ou da equipa', 'Your name or team name')}
              autoComplete="off"
              className="px-3 py-4 text-center text-xl font-bold"
            />
          </div>
          {namesake && (
            <button
              type="button"
              onClick={() => onPickProfile(namesake)}
              className="key key-quiet flex w-full items-center gap-3 rounded-2xl p-3 text-left"
            >
              <ProfileAvatar profile={namesake} size="md" />
              <span>
                <span className="block font-bold">{t(`És o perfil ${namesake.name}?`, `Is that you, ${namesake.name}?`)}</span>
                <span className="block text-sm text-cream/85">{t('Toca para o usar, ou escolhe outro nome', 'Tap to use it, or choose another name')}</span>
              </span>
            </button>
          )}
          <label className="flex w-full items-center gap-3 rounded-2xl border-2 border-stage-line bg-stage-900 p-4">
            <input type="checkbox" checked={save} onChange={(e) => setSave(e.target.checked)} className="size-6 shrink-0 accent-accent" />
            <span>
              <span className="block font-bold">{t('Guardar o meu perfil', 'Save my profile')}</span>
              <span className="block text-sm text-cream/80">{t('Para os recordes e para a próxima vez', 'For the records and for next time')}</span>
            </span>
          </label>
        </>
      )}

      <CharacterPicker value={characterId} onChange={setCharacterId} />

      <fieldset className="w-full">
        <legend className="w-full text-center font-display text-lg">{t('Escolhe o teu som', 'Pick your sound')}</legend>
        <p className="mb-3 text-center text-sm text-cream/85">
          {t('Toca na TV quando carregas ou respondes. Sem escolha, calha-te um.', 'Plays on the TV when you buzz or answer. No pick? You get a random one.')}
        </p>
        <SoundPicker value={soundId} onChange={setSoundId} teams={others} />
      </fieldset>

      {error && <p role="alert" className="flex items-center gap-2 rounded-2xl bg-danger px-4 py-3 text-center font-bold text-white animate-shake">{error}</p>}

      <Button type="submit" disabled={submitting || !!blocked} className="sticky bottom-[max(1rem,env(safe-area-inset-bottom))] short:static z-10 w-full rounded-3xl py-4 font-display text-2xl [--key-depth:8px] disabled:text-cream disabled:opacity-100 disabled:[--key-face:var(--color-stage-700)]">
        {submitting ? t('A entrar…', 'Joining…') : t('Entrar no Jogo', 'Join the Game')}
      </Button>
      {onBack && (
        <button type="button" onClick={onBack} className="min-h-11 px-4 font-bold text-cream/90 underline underline-offset-4">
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
  const [attempt, setAttempt] = useState(undefined); // joinResult que havia ao carregar em "Entrar"
  const answered = attempt !== undefined && joinResult !== attempt;
  const submitting = attempt !== undefined && !answered;
  const error =
    answered && !joinResult?.ok
      ? ERROR_MESSAGES[joinResult?.code] || t('Não foi possível entrar. Tenta outra vez.', "Couldn't join. Try again.")
      : null;

  // sessão retomada (identidade válida) → direto para o comando
  useEffect(() => {
    if (you?.teamId) navigate('/play', { replace: true });
  }, [you, navigate]);

  useEffect(() => {
    if (joinResult?.ok) navigate('/play', { replace: true });
  }, [joinResult, navigate]);

  function choose(next) {
    setAttempt(undefined);
    setChoice(next);
  }

  const ready = data || loadError; // sem perfis legíveis entra-se na mesma, como novo
  const profiles = data?.profiles || [];
  // sem perfis salta-se a lista. Fica decidido: se outro telemóvel guardar um
  // entretanto, não se arranca o formulário das mãos a quem está a escrever.
  if (ready && !choice && profiles.length === 0) setChoice({ profile: null });

  return (
    <div className="app min-h-dvh flex flex-col items-center justify-center gap-7 p-5 pt-[max(1.5rem,env(safe-area-inset-top))] pb-[max(1.5rem,env(safe-area-inset-bottom))]">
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
          onPickProfile={(profile) => choose({ profile })}
          onBack={profiles.length > 0 ? () => choose(null) : null}
          onJoin={(payload) => {
            setAttempt(joinResult);
            join(payload);
          }}
        />
      )}

      {profiles.length > 0 && !choice && (
        <Link to="/records" className="flex min-h-11 items-center gap-2 font-bold text-cream/90 hover:text-accent">
          <Trophy className="size-5" /> {t('Ver o quadro de honra', 'See the hall of fame')}
        </Link>
      )}
    </div>
  );
}
