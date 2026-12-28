import { SaltoHud } from './Hud';
import { SaltoStage } from './Stage';

// O Salto traz o seu cenário (a ponte dos números, luzes próprias) e a sua câmara,
// fixa e de frente: `shot` e `lighting` ficam só por contrato com o realizador.
const direct = () => ({ shot: 'wide', lighting: 'tense' });

export default { Stage: SaltoStage, Hud: SaltoHud, direct, studio: false, camera: false };
