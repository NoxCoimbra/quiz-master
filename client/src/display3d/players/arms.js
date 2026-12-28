import { MathUtils, Matrix4, Quaternion, Vector3 } from 'three';

// Braços por cinemática inversa, por cima do clip: as palmas vão ter a um ponto (a
// bomba, a outra mão) seja qual for o corpo. Tudo no espaço do modelo (pés em y=0,
// virado para +Z). Os ossos não têm rotação de repouso: rotação local = diferença.

const SIDES = [['L', 1], ['R', -1]];
const ANGLE = MathUtils.degToRad(38); // os braços nascem 38° abaixo da horizontal
const REACH = 0.985; // nunca estica o cotovelo até ao fim
const PALM = { along: 0.115, off: 0.062 }; // do pulso ao centro da palma

const flip = (v, m) => v.set(v.x * m, v.y, v.z);
const REST = Object.fromEntries(
  SIDES.map(([side, m]) => [side, {
    along: flip(new Vector3(Math.cos(ANGLE), -Math.sin(ANGLE), 0), m),
    palm: flip(new Vector3(-Math.sin(ANGLE), -Math.cos(ANGLE), 0), m),
  }])
);

const basis = (along, palm) => {
  const f = along.clone().normalize();
  const p = palm.clone().addScaledVector(f, -palm.dot(f)).normalize();
  return new Matrix4().makeBasis(f, p, new Vector3().crossVectors(f, p));
};
const restBasis = Object.fromEntries(SIDES.map(([side]) => [side, basis(REST[side].along, REST[side].palm).invert()]));

export function findArms(root) {
  return Object.fromEntries(
    SIDES.map(([side, m]) => {
      const bone = (name) => root.getObjectByName(`${name}_${side}`);
      const hinge = new Vector3().crossVectors(REST[side].along, REST[side].palm);
      const fingers = ['index', 'middle', 'pinky'].flatMap((name) => [[bone(`${name}1`), 1], [bone(`${name}2`), 1]]);
      const thumb = [[bone('thumb1'), 0.3], [bone('thumb2'), 0.6]];
      return [side, { m, upper: bone('uarm'), fore: bone('fore'), hand: bone('hand'), curls: [...fingers, ...thumb], hinge }];
    })
  );
}

// ossos que se mexem aqui: quem chama guarda e repõe a pose do clip
export const armBones = (arms) => Object.values(arms).flatMap(({ upper, fore, hand, curls }) => [upper, fore, hand, ...curls.map(([bone]) => bone)]);

const inverse = new Matrix4();
const frame = new Matrix4();
const shoulder = new Vector3();
const scale = new Vector3();
const parentTurn = new Quaternion();

// Matriz de um osso no espaço do modelo (já com a pose deste frame).
export function boneInModel(model, bone, out = new Matrix4()) {
  bone.updateWorldMatrix(true, false);
  return out.multiplyMatrices(inverse.copy(model.matrixWorld).invert(), bone.matrixWorld);
}

// contact: ponto que a palma toca · fingers: para onde apontam os dedos · palm: para
// onde vira a palma · curl 0–1 · weight 0–1 (0 = pose do clip)
export function placeHand(model, arm, side, { contact, fingers, palm, pole, curl = 0.3 }, weight) {
  if (weight <= 0) return;
  const { upper, fore, hand, curls, hinge } = arm;
  boneInModel(model, upper.parent, frame);
  shoulder.copy(upper.position).applyMatrix4(frame);
  frame.decompose(new Vector3(), parentTurn, scale);
  const size = (scale.x + scale.y + scale.z) / 3;
  const l1 = fore.position.length() * size;
  const l2 = hand.position.length() * size;

  const f = fingers.clone().normalize();
  const p = palm.clone().addScaledVector(f, -palm.dot(f)).normalize();
  const wrist = contact.clone().addScaledVector(f, -PALM.along * size).addScaledVector(p, -PALM.off * size);
  const way = wrist.clone().sub(shoulder);
  const distance = MathUtils.clamp(way.length(), Math.abs(l1 - l2) + 0.05, (l1 + l2) * REACH);
  way.normalize();
  const bend = pole.clone().addScaledVector(way, -pole.dot(way)).normalize();
  const cos = (l1 * l1 + distance * distance - l2 * l2) / (2 * l1 * distance);
  const elbow = way.clone().multiplyScalar(cos).addScaledVector(bend, Math.sqrt(Math.max(0, 1 - cos * cos)));
  const reach = way.clone().multiplyScalar(distance).addScaledVector(elbow, -l1).normalize();

  const d1 = fore.position.clone().normalize();
  const d2 = hand.position.clone().normalize();
  const upperTurn = new Quaternion().setFromUnitVectors(d1.applyQuaternion(parentTurn), elbow).multiply(parentTurn);
  const foreTurn = new Quaternion().setFromUnitVectors(d2.clone().applyQuaternion(upperTurn), reach).multiply(upperTurn);
  const handTurn = new Quaternion().setFromRotationMatrix(basis(f, p).multiply(restBasis[side]));
  // metade da torção do pulso vai para o antebraço
  const relative = foreTurn.clone().invert().multiply(handTurn);
  let twist = 2 * Math.atan2(d2.x * relative.x + d2.y * relative.y + d2.z * relative.z, relative.w);
  twist = MathUtils.euclideanModulo(twist + Math.PI, Math.PI * 2) - Math.PI;
  foreTurn.multiply(new Quaternion().setFromAxisAngle(d2, twist / 2));

  upper.quaternion.slerp(parentTurn.clone().invert().multiply(upperTurn), weight);
  fore.quaternion.slerp(upperTurn.clone().invert().multiply(foreTurn), weight);
  hand.quaternion.slerp(foreTurn.clone().invert().multiply(handTurn), weight);
  for (const [bone, share] of curls) bone.quaternion.slerp(new Quaternion().setFromAxisAngle(hinge, curl * share), weight);
}

const v = (x, y, z) => new Vector3(x, y, z);

// Mãos dos dois lados de uma bola, um pouco por baixo e do lado do corpo. `ball`:
// centro; `radii`: raio em cada eixo do modelo; `gap`: folga (mãos abertas à espera).
export function holdBall(model, arms, { ball, radii, gap = 0, turn = null }, weight) {
  for (const [side, m] of SIDES) {
    const normal = v(0.86 * m, -0.42, -0.2).normalize();
    const fingers = v(-0.22 * m, 0.12, 1);
    const pole = v(0.75 * m, -0.7, -0.35);
    if (turn) [normal, fingers, pole].forEach((one) => one.applyQuaternion(turn));
    const contact = ball.clone().add(normal.clone().multiply(radii)).addScaledVector(normal, gap);
    placeHand(model, arms[side], side, { contact, fingers, palm: normal.clone().negate(), pole, curl: 0.42 - Math.min(0.3, gap * 2) }, weight);
  }
}

// Palmas: `beat` 0 = mãos afastadas, 1 = encostadas.
export function clapHands(model, arms, { y, z, beat }, weight) {
  for (const [side, m] of SIDES) {
    placeHand(model, arms[side], side, {
      contact: v(m * (0.012 + 0.17 * (1 - beat)), y - 0.03 * (1 - beat), z),
      fingers: v(-0.12 * m, 0.72, 0.62),
      palm: v(-m, 0, 0),
      pole: v(0.8 * m, -0.6, -0.1),
      curl: 0.12,
    }, weight);
  }
}
