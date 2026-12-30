// Guião do reveal da Mentira Coletiva, em ms desde phaseData.revealAt. Os tempos vêm do
// servidor (steps, leadMs, stepMs); TV 3D, TV clássica e sons leem todos daqui.
//   show    a opção acende e aparece quem votou nela
//   author  sabe-se quem a escreveu (o último passo é a verdade: não tem autor)
export const revealMarks = ({ steps = [], leadMs = 0, stepMs = 0 }) =>
  steps.map((id, i) => ({ id, show: leadMs + i * stepMs, author: leadMs + (i + 0.45) * stepMs }));

export const flatMarks = (data) => revealMarks(data).flatMap(({ show, author }) => [show, author]);

// O que já se vê com `beat` marcas passadas: opções acesas, com autor, e a que está em foco.
// Depois de pagos os pontos vê-se tudo, incluindo as mentiras em que ninguém caiu.
export function revealState({ steps = [], options = [], paid }, beat) {
  if (paid) {
    const all = options.map((option) => option.id);
    return { shown: all, authored: all, current: null };
  }
  const shown = steps.slice(0, Math.ceil(beat / 2));
  return { shown, authored: steps.slice(0, Math.floor(beat / 2)), current: shown.at(-1) ?? null };
}
