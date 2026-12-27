const { test } = require('node:test');
const assert = require('node:assert');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const server = require('../src/core/protocol');
const { Phase } = require('../src/core/Round');

// O cliente tem uma cópia do contrato; um nome diferente falha em silêncio.
test('client/src/net/protocol.js é um espelho exato do protocolo do servidor', async () => {
  const client = await import(pathToFileURL(path.join(__dirname, '../../client/src/net/protocol.js')));
  assert.deepEqual({ ...client.C2S }, server.C2S);
  assert.deepEqual({ ...client.S2C }, server.S2C);
  assert.deepEqual({ ...client.Phase }, { ...Phase });
});
