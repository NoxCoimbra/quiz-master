import { readPersistedParam } from '../../display/displayMode';

// Visuais do Doutor Perguntas, gerados por tools/presenter (variants.py).
// Cada um é um modelo próprio (cabelo, bigode, óculos, roupa) com os mesmos ossos,
// clips e morphs; `orange` é o clássico com outras cores, por isso reutiliza o
// modelo dele (cores copiadas de variants.py).
// Escolhe-se com /display?mode=animated&presenter=doutor&look=<id>.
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

export const DEFAULT_DOUTOR_LOOK = 'classic';

export const readDoutorLook = () =>
  readPersistedParam('look', 'quiz.presenterLook', Object.keys(DOUTOR_LOOKS), DEFAULT_DOUTOR_LOOK);
