import assert from 'node:assert/strict';
import { once } from 'node:events';
import { createServer } from 'node:net';
import test from 'node:test';
import { connectViaFixie, FixieStream, getFixieProxy } from '../src/lib/fixie-socks.ts';

test('Fixie accepts both credential formats and redacts malformed credentials', () => {
  assert.equal(getFixieProxy('   '), undefined);
  const credentials = 'fixie:abc%40xyz@proxy.example:1080';
  assert.deepEqual(getFixieProxy(credentials), getFixieProxy(`socks5://${credentials}`));
  assert.equal(getFixieProxy(credentials).password, 'abc@xyz');
  assert.throws(() => getFixieProxy(`http://${credentials}`), {
    message: 'FIXIE_SOCKS_HOST must be an authenticated SOCKS5 proxy address.',
  });
});

test('both driver transports send the database hostname through authenticated SOCKS5', { timeout: 5000 }, async t => {
  const hostname = 'staging-db.postgres.database.azure.com';
  const expected = [
    [Buffer.from([5, 2, 0, 2]), Buffer.from([5, 2])],
    [Buffer.concat([Buffer.from([1, 4]), Buffer.from('user'), Buffer.from([4]), Buffer.from('pass')]), Buffer.from([1, 0])],
    [Buffer.concat([Buffer.from([5, 1, 0, 3, hostname.length]), Buffer.from(hostname), Buffer.from([0x15, 0x38])]),
      Buffer.from([5, 0, 0, 1, 127, 0, 0, 1, 0x15, 0x38])],
  ];
  const handshakes = [];
  const server = createServer(socket => {
    const handshake = (async () => {
      for (const [request, response] of expected) {
        let data = socket.read(request.length);
        while (data === null) {
          await once(socket, 'readable');
          data = socket.read(request.length);
        }
        assert.deepEqual(data, request);
        socket.write(response);
      }
      socket.pipe(socket);
    })().catch(error => socket.destroy(error));
    socket.on('error', () => {});
    handshakes.push(handshake);
  });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(() => server.close());
  const proxy = getFixieProxy(`user:pass@127.0.0.1:${server.address().port}`);

  const pgStream = new FixieStream(proxy);
  t.after(() => pgStream.destroy());
  pgStream.connect(5432, hostname);
  await once(pgStream, 'connect');
  const pgSocket = await connectViaFixie(proxy, hostname, 5432);
  t.after(() => pgSocket.destroy());

  for (const stream of [pgStream, pgSocket]) {
    const response = once(stream, 'data');
    stream.write('test');
    assert.equal(String((await response)[0]), 'test');
    stream.destroy();
  }
  await Promise.all(handshakes);
  assert.equal(handshakes.length, 2);
});
