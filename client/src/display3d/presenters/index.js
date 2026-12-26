import { DoutorPerguntas } from './DoutorPerguntas';
import { PlaceholderHost } from './PlaceholderHost';
import { readPersistedParam } from '../../display/displayMode';

// Registo de apresentadores. Contrato (props) de cada componente:
//   mood    'idle' | 'intro' | 'asking' | 'thinking' | 'correct' | 'wrong' | 'celebrate' | 'taunt'
//   talking boolean — boca a mexer
//   lookAt  [x, y, z] em coordenadas do mundo, ou null = olhar para o público (+Z)
// O componente desenha-se com os pés em y=0, virado para +Z, ~2,4 unidades de
// altura e ~1,6 de largura; posição e luzes são do estúdio. Pode suspender (GLTF)
// ou ser React.lazy. Para adicionar um: criar o ficheiro aqui e registar o id.
// Escolhe-se com /display?mode=animated&presenter=<id>; o Doutor tem ainda &look=<id> (doutorLooks.js).
export const PRESENTERS = {
  doutor: DoutorPerguntas,
  placeholder: PlaceholderHost,
};

export const DEFAULT_PRESENTER = 'doutor';

export const readPresenterId = () =>
  readPersistedParam('presenter', 'quiz.presenter', Object.keys(PRESENTERS), DEFAULT_PRESENTER);
