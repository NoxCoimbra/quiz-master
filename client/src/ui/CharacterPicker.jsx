import { Check } from 'lucide-react';
import { PRESETS, thumbUrl } from '../lib/characters';
import { t } from '../i18n';

// Grelha de personagens no telemóvel. `value` = id do preset (ou null).
export function CharacterPicker({ value, onChange }) {
  return (
    <fieldset className="w-full">
      <legend className="mb-3 w-full text-center font-display text-lg">
        {t('Escolhe a tua personagem', 'Pick your character')}
      </legend>
      <div className="grid grid-cols-3 gap-x-2.5 gap-y-4 short:grid-cols-6">
        {PRESETS.map(({ id, name }) => {
          const selected = value === id;
          return (
            <button
              key={id}
              type="button"
              aria-pressed={selected}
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
              <span className="flex min-h-10 w-full flex-1 items-center justify-center px-1 py-1 text-center text-[0.8rem] font-bold leading-tight [overflow-wrap:anywhere]">
                {t(name.pt, name.en)}
              </span>
            </button>
          );
        })}
      </div>
    </fieldset>
  );
}
