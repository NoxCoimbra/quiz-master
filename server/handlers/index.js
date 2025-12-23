const playerHandlers = require('./playerHandlers');
const adminHandlers = require('./adminHandlers');
const categoryHandlers = require('./categoryHandlers');
const redButtonHandlers = require('./redButtonHandlers');
const orderingHandlers = require('./orderingHandlers');
const streakHandlers = require('./streakHandlers');
const lifestealerHandlers = require('./lifestealerHandlers');
const decreasingHandlers = require('./decreasingHandlers');
const gamepadHandlers = require('./gamepadHandlers');

module.exports = (socket, io) => {
  playerHandlers(socket, io);
  adminHandlers(socket, io);
  categoryHandlers(socket, io);
  redButtonHandlers(socket, io);
  orderingHandlers(socket, io);
  streakHandlers(socket, io);
  lifestealerHandlers(socket, io);
  decreasingHandlers(socket, io);
  gamepadHandlers(socket, io);
};

