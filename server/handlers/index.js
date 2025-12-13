const playerHandlers = require('./playerHandlers');
const adminHandlers = require('./adminHandlers');
const categoryHandlers = require('./categoryHandlers');
const redButtonHandlers = require('./redButtonHandlers');
const orderingHandlers = require('./orderingHandlers');

module.exports = (socket, io) => {
  playerHandlers(socket, io);
  adminHandlers(socket, io);
  categoryHandlers(socket, io);
  redButtonHandlers(socket, io);
  orderingHandlers(socket, io);
};

