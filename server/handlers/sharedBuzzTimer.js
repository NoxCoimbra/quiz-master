// Shared buzz timer state for Red Button round
// Used by both redButtonHandlers and gamepadHandlers

let buzzTimer = null;
let buzzedPlayerId = null;

module.exports = {
  setTimer: (callback, delay) => {
    // Clear existing timer
    if (buzzTimer) {
      clearTimeout(buzzTimer);
    }
    buzzTimer = setTimeout(callback, delay);
  },
  
  clearTimer: () => {
    if (buzzTimer) {
      clearTimeout(buzzTimer);
      buzzTimer = null;
    }
  },
  
  setBuzzedPlayer: (playerId) => {
    buzzedPlayerId = playerId;
  },
  
  getBuzzedPlayer: () => {
    return buzzedPlayerId;
  },
  
  clearBuzzedPlayer: () => {
    buzzedPlayerId = null;
  },
  
  reset: () => {
    this.clearTimer();
    this.clearBuzzedPlayer();
  }
};

