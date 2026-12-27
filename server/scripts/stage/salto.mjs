// Fotografa O Salto fase a fase. Uso: node scripts/stage/salto.mjs [animated|classic] [pasta] [pt|en] [equipas]
// WORST=1: 8 equipas de nome comprido e os piores palpites (1.ª: 5 iguais + os dois extremos; 2.ª: 8 quase iguais)
import { LONG_NAMES, startStage } from './harness.mjs';

const mode = process.argv[2] || 'animated';
const out = process.argv[3] || `/tmp/stage-shots/salto-${mode}`;
const lang = process.argv[4] || 'pt';
const teams = Number(process.argv[5] || (process.env.WORST ? 8 : 6));
const s = await startStage({ teams, mode, out, lang, port: Number(process.env.PORT) || 3922, ...(process.env.WORST ? { names: LONG_NAMES } : {}) });
process.env.QUIZ_LANG = lang; // o banco deste processo tem de ser o mesmo do servidor
const bank = (await import('../../src/questions/index.js')).default.banks.numeric;
const fullOf = (id) => bank.find((q) => q.id === id);
// palpite a `k` passos da resposta (negativo = aquém, positivo = passou), dentro do intervalo
const near = (q, k) => Math.min(q.max, Math.max(q.min, q.answer + k * q.step));
const span = (q) => Math.round((q.max - q.min) / q.step);

// REDUCED=1: TV com prefers-reduced-motion (o reveal mostra logo o estado final)
if (process.env.REDUCED) await s.page.emulateMedia({ reducedMotion: 'reduce' });

await s.startRound('salto');
await s.shot('intro');
s.admin.next();
let q = fullOf((await s.phase('question')).phaseData.question.id);
console.log('pergunta 1:', q.text, '→', q.answer);
// as promessas de fase criam-se ANTES das fotografias (GL por software é lento)
let reveal = s.phase('reveal', 20000);
// metade já saltou (com uma equipa só, a fotografia vem antes: a resposta dela fecha a pergunta)
const first = s.players.slice(0, Math.ceil(teams / 2));
if (teams === 1) await s.shot('pergunta', 3500);
const worst = process.env.WORST && [-1, -1, -1, 0, -1, -Infinity, Infinity, -2];
first.forEach((p, i) => p.answer(worst ? near(q, worst[i]) : near(q, -Math.round(span(q) * (0.04 + i * 0.07)))));
if (teams > 1) await s.shot('pergunta', 3500);
// os restantes: um quase em cheio, um que passa por pouco, um que passa por muito (o último não salta)
const rest = s.players.slice(first.length);
const late = [-1, Math.round(span(q) * 0.06), Math.round(span(q) * 0.3)];
rest.slice(0, worst ? rest.length : Math.max(1, rest.length - 1)).forEach((p, i) => p.answer(worst ? near(q, worst[first.length + i]) : near(q, late[i % late.length])));
if (teams > 1 && !worst) s.admin.reveal();
await reveal;
const t0 = Date.now();
const at = async (name, ms) => s.shot(name, Math.max(0, ms - (Date.now() - t0)));
await at('reveal-balanco', 900);
await at('reveal-salto', 3800);
await at('reveal-no-nevoeiro', 7400);
await at('reveal-nevoeiro-recua', 10300);
await at('reveal-queda', 12900);
await at('reveal-resultado', 17500);

// 2.ª pergunta: todos de volta à falésia; desta vez passam todos
let next = s.phase('question', 20000);
s.admin.next();
q = fullOf((await next).phaseData.question.id);
console.log('pergunta 2:', q.text, '→', q.answer);
await s.shot('pergunta-2-regresso', 3000);
reveal = s.phase('reveal', 20000);
s.players.forEach((p, i) => p.answer(near(q, worst ? -Math.floor(i / 3) : Math.max(1, Math.round(span(q) * 0.05 * (i + 1))))));
await reveal;
if (worst) await s.shot('reveal-2-no-nevoeiro', 7000);
await s.shot(worst ? 'reveal-2-empates' : 'reveal-2-todos-passam', worst ? 9500 : 17500);

console.log('erros de consola:', s.consoleErrors.length ? s.consoleErrors : 'nenhum');
await s.close();
process.exit(0);
