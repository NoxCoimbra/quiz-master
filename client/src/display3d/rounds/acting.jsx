/* eslint-disable react-refresh/only-export-components */
import { Figure, NameTag } from './shared';

// Encenação partilhada pelos palcos do Batoteiro, das Palavras Proibidas e da
// Cadeia: tempo desde um instante do servidor e marcas de tempo para React. Quem
// desloca as personagens é o <Mover> de motion.jsx.

export { msSince, useBeats } from './beats';

// Altura da etiqueta: por cima dos chapéus mais altos (chef, cowboy).
export const tagHeight = (scale) => 3.12 * scale;

// Personagem + etiqueta larga por cima do chapéu. Os cones de luz dos palcos usam
// renderOrder -1 para nunca lavarem o nome.
export function Actor({ team, scale, dimmed = false, mood }) {
  return (
    <group>
      <Figure team={team} mood={mood} dimmed={dimmed} scale={scale} tag={false} />
      <NameTag team={team} y={tagHeight(scale)} width={1.45} dimmed={dimmed} />
    </group>
  );
}
