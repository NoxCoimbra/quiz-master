// Pausa a meio de uma pergunta com vídeo/som: a cena, o HUD e o clip têm de ser os
// MESMOS elementos antes, durante e depois, e o clip continuar de onde ficou.
// Só rondas sem escolha de tema: há poucos temas com vídeo que chegue.
// Uso: node scripts/stage/pause.mjs [ronda,ronda,…] [pasta]
import { startRigged } from './rigged.mjs';

const rounds = (process.argv[2] || 'highStakes,batoteiro,wheel,finalCountdown').split(',');
const out = process.argv[3] || '/tmp/stage-shots/pause';
let failed = false;
for (const media of ['video', 'audio']) {
  const s = await startRigged({ teams: 4, out, media, effects: 'swapRandom' });
  const look = () =>
    s.page.evaluate(() => {
      const nodes = { canvas: document.querySelector('canvas'), hud: document.querySelector('[data-scene] > .fixed.inset-0.z-10 > div'), clip: document.querySelector('video, audio') };
      window.kept ??= nodes;
      return {
        same: Object.keys(nodes).filter((name) => nodes[name] && nodes[name] === window.kept[name]).join('+'),
        at: nodes.clip?.currentTime ?? null, running: nodes.clip ? !nodes.clip.paused : null, ended: nodes.clip?.ended, error: nodes.clip?.error?.message || null,
      };
    });
  for (const type of rounds) {
    await s.startRound(type);
    const asked = s.phase('question', 60000);
    s.admin.next();
    for (let step = 0; step < 100 && s.round.phase !== 'question'; step++) {
      const { phase, phaseData } = s.round;
      if (phase === 'stakePick') s.players.forEach((p) => p.pick('stake', 0));
      if (phase === 'wheel') s.player(phaseData.spinnerTeamId)?.pick('spin', true);
      if (phase === 'wheel' && phaseData.landed) s.admin.next();
      await s.sleep(400);
    }
    await asked;
    await s.sleep(2500);
    await s.page.evaluate(() => (window.kept = null));
    const before = await look();
    s.admin.socket.emit('admin:pause');
    await s.sleep(700);
    const paused = await look();
    await s.sleep(2500);
    const still = await look();
    await s.shot(`${media}-${type}-pausa`, 0);
    // um sync a meio da mesma fase também não pode remontar nada
    s.admin.adjust(s.players[0].teamId, 5);
    s.admin.socket.emit('admin:resume');
    await s.sleep(1200);
    const after = await look();
    const ok = [paused, still, after].every((now) => now.same === 'canvas+hud+clip') && paused.at === still.at && !still.running && (after.ended || after.at > still.at);
    if (!ok) failed = true;
    console.log(`${ok ? '✅' : '❌'} ${media} em ${type}: ${before.at?.toFixed(2)} → pausa ${paused.at?.toFixed(2)} / ${still.at?.toFixed(2)} → retoma ${after.at?.toFixed(2)}`, ok ? '' : { before, paused, still, after });
    s.admin.endRound();
    await s.sleep(600);
  }
  if (s.consoleErrors.length) console.log('erros de consola:', s.consoleErrors);
  await s.close();
}
process.exit(failed ? 1 : 0);
