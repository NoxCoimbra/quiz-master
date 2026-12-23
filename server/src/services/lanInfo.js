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

// PUBLIC_URL (jogo remoto por túnel — ver scripts/remote.sh) ganha ao IP da LAN:
// é o endereço que vai para o QR da TV, e um IP 192.168.x.x não serve a quem
// está fora de casa.
function getServerInfo(port) {
  const lanIp = getLanIp();
  const publicUrl = String(process.env.PUBLIC_URL || '').trim().replace(/\/+$/, '');
  return { lanIp, port, joinUrl: publicUrl || `http://${lanIp}:${port}`, remote: !!publicUrl };
}

module.exports = { getLanIp, getServerInfo };
