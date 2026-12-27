import { PRESETS, thumbUrl } from '../lib/characters';
import { t } from '../i18n';

// Grelha de personagens no telemóvel. `value` = id do preset (ou null).
export function CharacterPicker({ value, onChange }) {
  return (
    <fieldset className="w-full">
      <legend className="mb-3 w-full text-center font-bold text-white/80">
        {t('Escolhe a tua personagem', 'Pick your character')}
      </legend>
      <div className="grid grid-cols-3 gap-2.5">
        {PRESETS.map(({ id, name }) => {
          const selected = value === id;
          return (
            <button
              key={id}
              type="button"
              aria-pressed={selected}
              onClick={() => onChange(id)}
              className={`flex flex-col overflow-hidden rounded-2xl border-4 bg-stage-800 transition-transform active:scale-95 ${
                selected ? 'border-accent' : 'border-transparent'
              }`}
            >
              <img src={thumbUrl(id)} alt="" width="256" height="256" className="aspect-square w-full object-cover" />
              <span
                className={`flex min-h-10 w-full flex-1 items-center justify-center px-1 py-1 text-center text-[0.8rem] font-bold leading-tight ${
                  selected ? 'bg-accent text-stage-950' : 'text-white/85'
                }`}
              >
                {t(name.pt, name.en)}
              </span>
            </button>
          );
        })}
      </div>
    </fieldset>
  );
}
