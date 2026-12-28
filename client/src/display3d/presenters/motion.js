// Canal entre quem leva o apresentador (HostSpot) e quem o desenha. É um ref escrito a
// cada frame, sem passar pelo React:
//   speed    m/s no chão → andar ou correr (negativa = às arrecuas)
//   turning  rad/s a rodar no sítio → passinhos
//   act      clip que faz parado (ACTS em acting.js) · time segundos desde que começou
//   look     ponto do mundo para onde olha ([x, y, z])
export const makeHostMotion = () => ({ speed: 0, turning: 0, act: 'Idle', time: 0, look: null });
