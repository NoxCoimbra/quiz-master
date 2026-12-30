// Dificuldade das perguntas: `dificuldade: 1 | 2 | 3` na autoria (1 = fácil, 3 = difícil),
// `difficulty` na pergunta normalizada. É opcional: uma pergunta sem ela conta como média.
const LEVELS = [1, 2, 3];
const DEFAULT_DIFFICULTY = 2;

const isDifficulty = (value) => LEVELS.includes(value);
const difficultyOf = (question) => question.difficulty ?? DEFAULT_DIFFICULTY;

module.exports = { LEVELS, DEFAULT_DIFFICULTY, isDifficulty, difficultyOf };
