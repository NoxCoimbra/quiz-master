import { teamColor } from '../config';
import { characterThumb } from '../lib/characters';

// A personagem de uma equipa dentro de um televisor, à frente de raios
// a rodar. `mood` muda a animação e a luz: idle | wait | win | lose | out.
// `badge` é o carimbo no canto: diz por ícone o que a cor sugere.
// `nameplate`: true = placa com o nome da equipa; um texto = o que dizer enquanto não há nome.
export function CharacterStage({ team, mood = 'idle', size = 'min(46vw, 25dvh, 13rem)', badge = null, badgeTone = 'accent', nameplate = false }) {
  const image = characterThumb(team?.character);
  const plate = nameplate && (team?.name || (typeof nameplate === 'string' && nameplate));
  const tone = {
    accent: 'bg-accent text-stage-950',
    success: 'bg-success text-white',
    danger: 'bg-danger text-white',
    muted: 'bg-stage-700 text-cream',
    ink: 'bg-ink text-cream',
  }[typeof badge === 'string' ? 'ink' : badgeTone]; // emojis só se leem sobre escuro
  return (
    <div className="flex flex-col items-center">
      <div className="tv m-[calc(var(--tv-size)*0.1)]" data-mood={mood} style={{ '--tv-size': size }}>
        <div className="tv-rays" aria-hidden="true" />
        <div className="tv-set">
          <div className="tv-case">
            {image ? (
              <img src={image} alt="" className="size-full object-cover" />
            ) : (
              <span aria-hidden="true" className="flex size-full items-center justify-center bg-teal font-display text-[length:calc(var(--tv-size)*0.45)] text-ink">
                {team?.name?.charAt(0).toUpperCase() || '?'}
              </span>
            )}
          </div>
          {badge && (
            <span
              key={`${mood}-${badgeTone}`}
              className={`badge-stamp absolute -bottom-[14%] -right-[14%] flex size-[36%] items-center justify-center rounded-full border-4 border-cream font-display text-[length:calc(var(--tv-size)*0.17)] [&>svg]:size-[62%] ${tone}`}
              aria-hidden="true"
            >
              {badge}
            </span>
          )}
        </div>
      </div>
      {plate && (
        <div
          className="screen relative mt-3 max-w-[min(20rem,86vw)] truncate rounded-xl border-b-4 px-4 py-1.5 text-center font-display text-lg text-cream"
          style={{ borderColor: teamColor(team?.colorId) }}
        >
          {plate}
        </div>
      )}
    </div>
  );
}
