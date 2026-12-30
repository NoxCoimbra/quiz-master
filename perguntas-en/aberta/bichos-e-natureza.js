// Ronda A Mentira Coletiva. Formato e regras: ver perguntas/README.md
module.exports = {
  categoria: 'Animals & Nature',
  perguntas: [
    // wombat: fezes em cubo, moldadas pelo intestino
    {
      pergunta: 'What shape is a wombat\'s poop?',
      resposta: 'cubes',
      aceites: ['cube', 'square', 'squares', 'cubic'],
      iscos: ['spirals', 'stars', 'rings'],
    },
    // as borboletas têm recetores de sabor nas patas
    {
      pergunta: 'Which body part do butterflies use to taste food?',
      resposta: 'their feet',
      aceites: ['feet', 'legs', 'their legs'],
      iscos: ['their wings', 'their antennae', 'their eyes'],
    },
    // os gatos não têm o recetor funcional do doce
    {
      pergunta: 'Which taste are cats unable to detect?',
      resposta: 'sweet',
      aceites: ['sweetness', 'sugar'],
      iscos: ['salty', 'bitter', 'sour'],
    },
    // pinguim-gentoo: oferece pedras para o ninho
    {
      pergunta: 'What does a male gentoo penguin give a female to win her over?',
      resposta: 'a pebble',
      aceites: ['pebbles', 'stone', 'a stone', 'rock', 'a rock'],
      iscos: ['a fish', 'a feather', 'a shell'],
    },
    // a banana é, para a botânica, uma baga; o morango não
    {
      pergunta: 'To a botanist, what is a banana?',
      resposta: 'a berry',
      aceites: ['berries'],
      iscos: ['a nut', 'a root', 'a pod'],
    },
    // lei suíça de proteção animal, 2008: animais sociais têm de ter companhia
    {
      pergunta: 'In Switzerland it is illegal to own just one of this pet, because it gets lonely. Which one?',
      resposta: 'guinea pig',
      aceites: ['guinea pigs', 'cavy'],
      iscos: ['tortoise', 'ferret', 'iguana'],
    },
    // Vénus: roda em 243 dias, dá a volta ao Sol em 225
    {
      pergunta: 'On which planet does a day last longer than a year?',
      resposta: 'venus',
      iscos: ['mercury', 'neptune', 'saturn'],
    },
    // sulfureto de hidrogénio nas nuvens de Úrano, confirmado em 2018
    {
      pergunta: 'What do the clouds of Uranus smell like?',
      resposta: 'rotten eggs',
      aceites: ['rotten egg', 'eggs', 'sulfur', 'sulphur'],
      iscos: ['petrol', 'fish', 'garlic'],
    },
    // formiato de etilo em Sagittarius B2, detetado em 2009
    {
      pergunta: 'A gas cloud near the centre of our galaxy contains a chemical that gives which fruit its flavour?',
      resposta: 'raspberry',
      aceites: ['raspberries'],
      iscos: ['pineapple', 'watermelon', 'lemon'],
    },
    // relatos de várias missões Apollo
    {
      pergunta: 'According to the Apollo astronauts, what does moon dust smell like?',
      resposta: 'gunpowder',
      aceites: ['spent gunpowder', 'burnt gunpowder'],
      iscos: ['burnt rubber', 'wet soil', 'old cheese'],
    },
  ],
};
