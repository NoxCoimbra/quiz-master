import { ReflexHud } from './Hud';
import { ReflexStage } from './Stage';

// O Reflexo traz cenário, luzes e câmara (fixa): `shot` e `lighting` ficam só
// por contrato com o realizador.
const direct = () => ({ shot: 'wide', lighting: 'tense' });

export default { Stage: ReflexStage, Hud: ReflexHud, direct, studio: false, camera: false };
