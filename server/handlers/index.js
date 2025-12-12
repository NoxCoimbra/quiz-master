const playerHandlers = require('./playerHandlers');
const adminHandlers = require('./adminHandlers');
const categoryHandlers = require('./categoryHandlers');
const redButtonHandlers = require('./redButtonHandlers');

module.exports = (socket, io) => {
  playerHandlers(socket, io);
  adminHandlers(socket, io);
  categoryHandlers(socket, io);
  redButtonHandlers(socket, io);
};

