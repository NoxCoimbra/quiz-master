const os = require('os');

// Primeiro IPv4 não-interno — o endereço que os telemóveis usam na LAN.
function getLanIp() {
  const interfaces = os.networkInterfaces();
  for (const name of Object.keys(interfaces)) {
    for (const net of interfaces[name] || []) {
      if (net.family === 'IPv4' && !net.internal) return net.address;
    }
  }
  return 'localhost';
}

function getServerInfo(port) {
  const lanIp = getLanIp();
  return { lanIp, port, joinUrl: `http://${lanIp}:${port}` };
}

module.exports = { getLanIp, getServerInfo };
