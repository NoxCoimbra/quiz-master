import { Check } from 'lucide-react';
import { PRESETS, thumbUrl } from '../lib/characters';
import { t } from '../i18n';

// Grelha de personagens no telemóvel. `value` = id do preset (ou null). As personagens
// não têm nome (é o de quem joga): `label` só descreve a figura a quem não a vê.
export function CharacterPicker({ value, onChange }) {
  return (
    <fieldset className="w-full">
      <legend className="mb-3 w-full text-center font-display text-lg">
        {t('Escolhe a tua personagem', 'Pick your character')}
      </legend>
      <div className="grid grid-cols-3 gap-x-2.5 gap-y-3.5 short:grid-cols-6">
        {PRESETS.map(({ id, label }) => {
          const selected = value === id;
          return (
            <button
              key={id}
              type="button"
              aria-pressed={selected}
              aria-label={t(label.pt, label.en)}
              onClick={() => onChange(id)}
              className={`key key-thin relative flex min-w-0 flex-col overflow-hidden rounded-2xl border-4 ${
                selected ? 'key-accent border-accent' : 'border-stage-800 text-cream'
              }`}
            >
              <img src={thumbUrl(id)} alt="" width="256" height="256" className="aspect-square w-full object-cover" />
              {selected && (
                <span className="badge-stamp absolute right-1 top-1 flex size-7 items-center justify-center rounded-full border-2 border-cream bg-accent">
                  <Check className="size-4" strokeWidth={4} aria-hidden="true" />
                </span>
              )}
            </button>
          );
        })}
      </div>
    </fieldset>
  );
}
