const { Round, Phase } = require('../core/Round');

// STUB — a implementar. Passa do INTRO diretamente à classificação.
class TheFloorRound extends Round {
  onAdminNext() {
    if (this.guard(Phase.INTRO)) return this.finish();
  }
}

module.exports = TheFloorRound;
