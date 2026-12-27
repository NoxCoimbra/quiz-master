import LOOKS from '../../../../shared/presenters/looks.json';
import { useStore } from '../../state/store';

// Visuais do Doutor Perguntas, gerados por tools/presenter (variants.py).
// Cada um é um modelo próprio (cabelo, bigode, óculos, roupa) com os mesmos ossos,
// clips e morphs; `orange` é o clássico com outras cores, por isso reutiliza o
// modelo dele (cores copiadas de variants.py).
// Os ids aceites vivem em shared/presenters/looks.json (o servidor valida por lá).
export const DOUTOR_LOOKS = {
  classic: { model: 'doutor-perguntas.glb' },
  orange: {
    model: 'doutor-perguntas.glb',
    colors: {
      Suit: '#e4572e', Lapel: '#b8401d', Trousers: '#b8401d', Tie: '#4a2a1a', Hair: '#2e1a10', Moustache: '#2e1a10',
      Lens: '#f29a0c', Rim: '#2a1a12', Sole: '#4a2a1a',
    },
  },
  crooner: { model: 'doutor-crooner.glb' },
  shaggy: { model: 'doutor-shaggy.glb' },
  silver: { model: 'doutor-silver.glb' },
  disco: { model: 'doutor-disco.glb' },
};

const known = (id) => (LOOKS.looks.includes(id) && DOUTOR_LOOKS[id] ? id : LOOKS.default);

export const doutorModelUrl = (look) => `${import.meta.env.BASE_URL}models/${DOUTOR_LOOKS[look].model}`;

// O visual é o que o admin escolheu (estado do servidor). Um &look=<id> explícito no
// URL ganha, só nesse ecrã e sem ficar guardado. null = ainda não chegou o estado.
const urlLook = new URLSearchParams(window.location.search).get('look');
const lookFrom = ({ game }) => {
  if (urlLook) return known(urlLook);
  return game ? known(game.presenterLook) : null;
};

export const usePresenterLook = () => useStore(lookFrom);
export const currentPresenterLook = () => lookFrom(useStore.getState());
