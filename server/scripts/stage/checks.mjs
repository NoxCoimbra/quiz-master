// Verificações comuns aos ensaios fotográficos dos palcos.
import { sleep } from './harness.mjs';

// Duas capturas a ~1 s: um palco vivo nunca dá a mesma imagem.
export async function checkAlive(s, label) {
  const a = await s.page.screenshot();
  await sleep(1000);
  const b = await s.page.screenshot();
  console.log(`${a.equals(b) ? '❌ parado' : '✅ mexe'}: ${label}`);
}

// Recarrega a TV a meio da fase; quem chama fotografa a seguir para comparar.
export async function reloadTv(s) {
  await s.page.reload();
  await sleep(800);
  await s.page.mouse.click(800, 450);
  await sleep(4500);
}

// Nada do que é segredo pode estar no texto da TV.
export async function checkHidden(s, label, words) {
  const text = (await s.page.evaluate(() => document.body.innerText)).toLowerCase();
  const leaked = words.filter((word) => text.includes(String(word).toLowerCase()));
  console.log(`${leaked.length ? `❌ À VISTA (${leaked.join(', ')})` : '✅ escondido'}: ${label}`);
}

export function finish(s) {
  console.log('erros de consola:', s.consoleErrors.length ? s.consoleErrors : 'nenhum');
  return s.close().then(() => process.exit(0));
}
