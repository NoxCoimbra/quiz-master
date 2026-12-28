import { Check, Lock } from 'lucide-react';
import { TEAM_SOUNDS, previewTeamSound } from '../lib/teamSoundCatalog';
import { t } from '../i18n';

// Grelha dos sons de equipa: tocar num ouve-o e escolhe-o. Os que outra equipa já
// tem ficam trancados, com o nome dela. `teams` = as outras equipas em jogo.
export function SoundPicker({ value, onChange, teams }) {
  return (
    <div className="grid w-full grid-cols-4 gap-x-2 gap-y-3 short:grid-cols-8">
      {TEAM_SOUNDS.map(({ id, icon, name }) => {
        const owner = teams.find((team) => team.soundId === id);
        const selected = value === id && !owner;
        const label = t(name.pt, name.en);
        return (
          <button
            key={id}
            type="button"
            disabled={!!owner}
            aria-pressed={selected}
            aria-label={owner ? t(`${label}: já é de ${owner.name}`, `${label}: taken by ${owner.name}`) : label}
            onClick={() => {
              previewTeamSound(id);
              onChange(id);
            }}
            className={`key key-thin relative flex min-h-[4.75rem] min-w-0 flex-col items-center justify-center gap-1 rounded-2xl border-4 px-0.5 py-1.5 ${
              selected ? 'key-accent border-accent' : 'border-stage-800 text-cream'
            } ${owner ? 'opacity-75' : ''}`}
          >
            <span className={`text-3xl leading-none ${owner ? 'grayscale' : ''}`} aria-hidden="true">{icon}</span>
            <span className="flex w-full items-center justify-center gap-0.5 text-center text-xs font-bold leading-tight">
              {owner && <Lock className="size-3 shrink-0" aria-hidden="true" />}
              <span className={owner ? 'truncate' : ''}>{owner ? owner.name : label}</span>
            </span>
            {selected && (
              <span className="badge-stamp absolute -right-1.5 -top-1.5 flex size-6 items-center justify-center rounded-full border-2 border-cream bg-accent">
                <Check className="size-3.5" strokeWidth={4} aria-hidden="true" />
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}
