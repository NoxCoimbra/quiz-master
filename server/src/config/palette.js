// Contrato de cores das equipas (colorId 0-7), partilhado com o cliente.
// O servidor atribui o primeiro colorId livre no join; o cliente mapeia
// colorId -> token CSS --color-team-{colorId}.

module.exports = [
  { colorId: 0, name: 'vermelho', hex: '#FF4757' },
  { colorId: 1, name: 'azul', hex: '#1E90FF' },
  { colorId: 2, name: 'verde', hex: '#2ED573' },
  { colorId: 3, name: 'laranja', hex: '#FFA502' },
  { colorId: 4, name: 'roxo', hex: '#A55EEA' },
  { colorId: 5, name: 'rosa', hex: '#FF6B9D' },
  { colorId: 6, name: 'ciano', hex: '#00D2D3' },
  { colorId: 7, name: 'amarelo', hex: '#F9CA24' },
];
