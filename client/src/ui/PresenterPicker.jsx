import { Check } from 'lucide-react';
import LOOKS from '../../../shared/presenters/looks.json';
import { admin } from '../net/socket';
import { t } from '../i18n';
import { Card } from './primitives';

const NAMES = {
  classic: t('Clássico', 'Classic'),
  disco: 'Disco',
  silver: t('Prateado', 'Silver'),
};
const thumbUrl = (look) => `${import.meta.env.BASE_URL}models/presenters/thumbs/${look}.webp`;

// Visual do apresentador da TV animada. O servidor só aceita mudanças no lobby;
// a seleção mostrada é sempre a que ele devolve.
export function PresenterPicker({ selected }) {
  return (
    <Card className="mb-4 max-sm:p-4">
      <h2 id="presenter-title" className="mb-1 font-display text-lg text-accent">{t('Apresentador', 'Host')}</h2>
      <p id="presenter-hint" className="mb-4 text-sm text-cream/75">
        {t('Só aparece na TV em modo animado. Fica fechado quando o jogo começa.', 'Only shows on the TV in animated mode. Locked once the game starts.')}
      </p>
      <div role="group" aria-labelledby="presenter-title" aria-describedby="presenter-hint" className="grid max-w-2xl grid-cols-3 gap-2 sm:gap-4">
        {LOOKS.offered.map((look) => {
          const active = look === selected;
          return (
            <button
              key={look}
              type="button"
              aria-pressed={active}
              onClick={() => admin.setPresenterLook(look)}
              className={`overflow-hidden key key-thin rounded-2xl border-4 text-center font-bold ${
                active ? 'key-accent border-accent' : 'border-stage-line text-cream hover:border-cream/60'
              }`}
            >
              <img src={thumbUrl(look)} alt="" width="256" height="256" className="aspect-square w-full object-cover" />
              <span className="flex items-center justify-center gap-1 px-1 py-2 text-sm max-[350px]:text-xs sm:text-base">
                {active && <Check className="size-4 shrink-0" strokeWidth={4} aria-hidden="true" />}
                {NAMES[look]}
              </span>
            </button>
          );
        })}
      </div>
    </Card>
  );
}
