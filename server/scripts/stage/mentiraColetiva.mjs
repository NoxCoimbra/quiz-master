// Fotografa A Mentira Coletiva fase a fase, na TV e num telemóvel.
// Uso: node scripts/stage/mentiraColetiva.mjs [animated|classic] [pasta] [equipas] [pt|en]
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { startStage } from './harness.mjs';
import { checkAlive, checkHidden, finish, reloadTv } from './checks.mjs';

const mode = process.argv[2] || 'animated';
const out = process.argv[3] || `/tmp/stage-shots/mentiraColetiva-${mode}`;
// o telemóvel a sério guarda um perfil: não pode ir para o server/data verdadeiro
process.env.QUIZ_DATA_DIR = mkdtempSync(path.join(tmpdir(), 'quiz-palco-'));
const s = await startStage({ teams: Number(process.argv[4]) || 5, mode, lang: process.argv[5] || 'pt', out });

// um telemóvel a sério, além dos simulados
const phone = await (await s.page.context().browser().newContext({ viewport: { width: 390, height: 780 }, deviceScaleFactor: 1 })).newPage();
phone.on('pageerror', (error) => s.consoleErrors.push(`telemóvel: ${error.message}`));
await phone.goto(`${s.url}/join`);
const snap = (name) => phone.screenshot({ path: `${out}/telemovel-${name}.png` });
const lies = ['Um PINGUIM de óculos', 'batatas', 'O Rei de Espanha', 'uma coisa muito comprida para caber', 'BATATAS', 'gelado', 'três'];

await snap('entrada');
const joined = new Promise((resolve) => s.admin.socket.on('teams:update', ({ teams }) => teams.length > s.players.length && resolve()));
await phone.locator('input').first().fill('Telemóvel');
await phone.locator('button[type=submit], form button').last().click();
await joined;

await s.startRound('mentiraColetiva');
let next = s.phase('question', 60000);
s.admin.next();
const { question } = (await next).phaseData;
process.env.QUIZ_LANG = process.argv[5] || 'pt'; // o banco daqui tem de ser o do servidor
const { banks } = (await import('../../src/questions/index.js')).default;
const truth = banks.open.find((q) => q.id === question.id).correct;

let vote = s.phase('vote', 90000);
s.players.slice(0, 2).forEach((p, i) => p.pick('lie', lies[i]));
const field = phone.locator('input');
await field.fill(truth.toUpperCase());
await field.press('Enter');
await phone.waitForTimeout(400);
await snap('e-a-verdade');
await s.shot('escrever', 500);
await field.fill('A Minha MENTIRA');
await field.press('Enter');
await phone.waitForTimeout(400);
await snap('enviada');
s.players.slice(2).forEach((p, i) => p.pick('lie', lies[i + 2]));
const { options } = (await vote).phaseData;
await phone.waitForTimeout(700);
await snap('votar');
await checkHidden(s, 'autores durante a votação', ['mentira de', 'a lie by']);

let reveal = s.phase('reveal', 60000);
let paid = s.phase((p) => p.phase === 'reveal' && p.phaseData.paid, 90000);
await s.shot('votar', 800);
const mine = options.find((o) => o.text === 'minha mentira');
const wanted = [mine.id, mine.id, options.find((o) => o.text === 'batatas').id];
s.players.forEach((p, i) => p.pick('vote', wanted[i] ?? options[i % options.length].id));
await phone.getByRole('button', { name: truth.replace(/^(um|uma|o|a|the|an) /i, ''), exact: false }).first().click();
s.admin.skip();
await reveal;
await s.shot('primeira-mentira', 1500);
await snap('a-revelar');
await s.shot('a-meio', 2000);
await paid;
await phone.waitForTimeout(500);
await snap('resultado');
await s.shot('pontos', 1500);
await reloadTv(s);
await s.shot('pontos-depois-de-reload', 500);
await checkAlive(s, 'reveal');
await finish(s);
