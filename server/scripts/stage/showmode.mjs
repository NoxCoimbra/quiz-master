// Modo espetáculo na TV a sério: letreiro do modo no lobby, anel "segue em N",
// "Pausa: <equipa>" pedida de um telemóvel que não é o anfitrião, também depois de
// recarregar a TV em pausa. Falha se algum não aparecer.
// Uso: node scripts/stage/showmode.mjs [pasta]
import { startStage } from './harness.mjs';

const s = await startStage({ teams: 4, out: process.argv[2] || '/tmp/stage-shots/showmode' });
const seen = async (selector, text) => {
  const element = s.page.locator(selector).first();
  await element.waitFor({ state: 'visible', timeout: 60000 });
  const found = (await element.innerText()).replace(/\s+/g, ' ');
  if (!found.toLowerCase().includes(text.toLowerCase())) throw new Error(`${selector}: esperava "${text}", está "${found}"`);
  console.log('✓', selector, '→', found);
};
let show = null;
let paused = null;
s.admin.socket.on('state:sync', (snapshot) => ((show = snapshot.show), (paused = snapshot.game.paused)));
s.admin.socket.on('show:update', (update) => (show = update.show));
s.admin.socket.on('game:paused', (update) => (paused = update.paused));

await seen('[data-play-mode="show"]', 'Sempre a andar');
await s.shot('lobby-modo');

const intro = s.phase('intro');
s.admin.socket.emit('admin:show', { action: 'startShow', preset: 'quick' });
await intro;
await seen('[data-next-ring]', 'segue em');
await s.shot('anel-intro', 500);

s.players[2].socket.emit('player:pause', { paused: true });
await seen('[data-pause]', `Pausa: ${s.players[2].name}`);
if (await s.page.locator('[data-next-ring]').count()) throw new Error('o anel devia esconder-se em pausa');
const left = show.autoAdvance.remainingMs;
await s.shot('pausa', 1500);
await s.page.reload();
await s.sleep(2000);
await s.page.mouse.click(800, 450); // "toca no ecrã para começar"
await seen('[data-pause]', `Pausa: ${s.players[2].name}`);
await s.shot('pausa-depois-de-recarregar', 5000);

s.players[1].socket.emit('player:pause', { paused: false });
await seen('[data-next-ring]', 'segue em');
if (paused || Math.abs(show.autoAdvance.deadline - Date.now() - left) > 5000) throw new Error('a contagem não retomou de onde estava');
await s.page.locator('[data-pause]').waitFor({ state: 'detached' });
await s.shot('retomado', 500);

s.admin.socket.emit('admin:show', { action: 'skipRound' });
await s.sleep(1000);
await seen('[data-next-ring]', 'segue em');
await s.shot('classificacao', 1000);

console.log('erros na consola:', s.consoleErrors);
await s.close();
console.log('✅ SHOWMODE PASS');
process.exit(0);
