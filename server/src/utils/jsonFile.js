const fs = require('fs');
const path = require('path');

// Ficheiros JSON do que sobrevive entre jogos (perfis, jogos, perguntas já vistas).
const DATA_DIR = path.join(__dirname, '../../data');

// tmp + rename: uma falha de energia a meio nunca deixa um ficheiro truncado.
function writeAtomic(file, data) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const tmp = `${file}.tmp`;
  fs.writeFileSync(tmp, data);
  fs.renameSync(tmp, file);
}

// Ficheiro ilegível: põe-se de lado (não se apaga) e o jogo arranca na mesma.
function readJson(file) {
  let raw;
  try {
    raw = fs.readFileSync(file, 'utf8');
  } catch (err) {
    if (err.code !== 'ENOENT') console.error(`⚠️  não foi possível ler ${file}:`, err.message);
    return null;
  }
  try {
    return JSON.parse(raw);
  } catch {
    console.error(`⚠️  ${file} está corrompido — guardado como .corrompido e ignorado`);
    fs.renameSync(file, `${file}.corrompido`);
    return null;
  }
}

module.exports = { writeAtomic, readJson, DATA_DIR };
