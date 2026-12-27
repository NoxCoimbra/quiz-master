import { useEffect, useState } from 'react';
import { useApi } from './api';
import { ProfileAvatar } from './ProfileAvatar';
import { RANKINGS } from './rankings';

const EVERY_MS = 6000;

// Lobby da TV: um recorde de cada vez, para picar quem está a entrar.
export function RecordTicker() {
  const { data } = useApi('records');
  const [index, setIndex] = useState(0);
  useEffect(() => {
    const id = setInterval(() => setIndex((i) => i + 1), EVERY_MS);
    return () => clearInterval(id);
  }, []);

  const records = RANKINGS.filter(({ id }) => data?.rankings[id][0]);
  if (records.length === 0) return null;
  const { id, icon, title, format } = records[index % records.length];
  const [best] = data.rankings[id];
  const profile = data.profiles.find((p) => p.id === best.profileId);
  return (
    <div key={id} className="flex items-center gap-4 rounded-2xl bg-stage-800/80 px-6 py-3 text-xl animate-slide-up">
      {/* na TV mostra-se a personagem, nunca uma foto */}
      <ProfileAvatar profile={{ ...profile, avatarUrl: null }} size="md" />
      <span>
        <span className="block text-base text-white/70">{icon} {title}</span>
        <span className="block font-bold">{profile.name} · {format(best.value)}</span>
      </span>
    </div>
  );
}
