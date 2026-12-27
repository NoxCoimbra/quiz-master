// startStage com o servidor "viciado" por rig.cjs + ajudas comuns aos ensaios.
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { startStage } from './harness.mjs';

const RIG = fileURLToPath(new URL('./rig.cjs', import.meta.url));

export async function startRigged({ effects = '', media = 'none', reduced = !!process.env.REDUCED, ...options }) {
  const before = process.env.NODE_OPTIONS;
  Object.assign(process.env, { NODE_OPTIONS: `${before || ''} --require ${RIG}`.trim(), WHEEL_EFFECTS: effects, STAGE_MEDIA: media });
  const s = await startStage(options);
  if (before === undefined) delete process.env.NODE_OPTIONS;
  else process.env.NODE_OPTIONS = before;
  if (reduced) await s.page.emulateMedia({ reducedMotion: 'reduce' });

  const { banks } = (await import('../../src/questions/index.js')).default;
  return Object.assign(s, {
    // as opções são baralhadas por processo: o índice certo acha-se pelo texto
    correctOf(question) {
      const mine = banks.choice.find((q) => q.id === question.id);
      return question.options.indexOf(mine.options[mine.correct]);
    },
    orderOf(question) {
      const mine = banks.ordering.find((q) => q.id === question.id);
      return mine.correct.map((i) => question.options.indexOf(mine.options[i]));
    },
    // duas fotografias a ~1 s: têm de ser diferentes (a cena mexe)
    async checkMoving(label) {
      const digest = async () => createHash('md5').update(await s.page.screenshot()).digest('hex');
      const first = await digest();
      await s.sleep(1000);
      console.log(`${label}: a cena mexe →`, first !== (await digest()));
    },
    async reload(name, settleMs = 4000) {
      await s.page.reload();
      await s.sleep(800);
      await s.page.mouse.click(800, 450);
      await s.shot(name, settleMs);
    },
    async finish() {
      console.log('erros de consola:', s.consoleErrors.length ? s.consoleErrors : 'nenhum');
      await s.close();
      process.exit(0);
    },
  });
}
