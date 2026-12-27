/* eslint-disable react-refresh/only-export-components */
import { PlayerCharacter } from './players/PlayerCharacter';
import { planTravel } from './rounds/travel';

// Como se deslocam as equipas nas cenas comuns (lobby, tema, roubo, classificação…).
// Quem as move é Podiums.jsx; aqui decide-se o percurso a pé e liga-se a personagem
// aos clips. As contas são as mesmas dos palcos (rounds/travel.js).

const LANE = 2.35; // corredor à frente de toda a gente
const FAR = 1.6; // m: abaixo disto sobe-se logo para o estrado
const SECONDS = 1.7; // por mais longe que seja, chega-se a horas (com um salto pelo meio, 1,1)

// Percurso de `from` a `to` ([x, y, z]). De ou para cima de um estrado (tambor da
// escolha, posto do ladrão) corre-se pela frente dos outros e salta-se à beira dele.
export function walkTo(from, to) {
  const side = Math.sign(to[0] - from[0]) || 1;
  const far = Math.abs(to[0] - from[0]) > FAR;
  const via = [];
  if (to[1] - from[1] > 0.2) {
    if (far) via.push([from[0] + side * 0.5, 0, LANE]);
    via.push([to[0] - side * 1.25, 0, to[2] + 0.75]);
  } else if (from[1] - to[1] > 0.2) {
    via.push([from[0] + side * 1.25, 0, from[2] + 0.75]);
    if (far) via.push([to[0] - side * 0.5, 0, LANE]);
  }
  return planTravel([from, ...via, to], { within: via.length ? 1.1 : SECONDS });
}

// `motion`: ref de makeMotion(), escrito a cada frame. `onFoot`: sem pódio à frente.
export function MovingCharacter({ onFoot = false, ...props }) {
  return <PlayerCharacter {...props} stance={onFoot ? 'free' : 'desk'} />;
}
