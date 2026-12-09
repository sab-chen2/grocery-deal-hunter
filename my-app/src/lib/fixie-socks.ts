import type { Socket } from 'node:net';
import { Duplex } from 'node:stream';
import { SocksClient, type SocksProxy } from 'socks';

export function getFixieProxy(value = process.env.FIXIE_SOCKS_HOST): SocksProxy | undefined {
  const address = value?.trim();
  if (!address) return undefined;

  try {
    const url = new URL(address.includes('://') ? address : `socks5://${address}`);
    if ((url.protocol === 'socks5:' || url.protocol === 'socks:') && url.hostname && url.port !== '0' &&
      url.username && url.password && ['', '/'].includes(url.pathname) && !url.search && !url.hash) {
      return {
        type: 5,
        host: url.hostname.replace(/^\[|\]$/g, ''),
        port: Number(url.port || 1080),
        userId: decodeURIComponent(url.username),
        password: decodeURIComponent(url.password),
      };
    }
  } catch {
    // A malformed URL can appear in the parser's error, including its credentials.
  }
  throw new Error('FIXIE_SOCKS_HOST must be an authenticated SOCKS5 proxy address.');
}

export async function connectViaFixie(proxy: SocksProxy, host: string, port: number) {
  try {
    const { socket } = await SocksClient.createConnection({
      command: 'connect', proxy, destination: { host, port }, timeout: 8000,
    });
    return socket;
  } catch {
    // The SOCKS client attaches the original options, including credentials, to its errors.
    throw new Error('Could not connect to PostgreSQL through Fixie SOCKS.');
  }
}

// node-postgres needs a stream synchronously and starts TLS after its connect event.
export class FixieStream extends Duplex {
  private readonly proxy: SocksProxy;
  private socket?: Socket;

  constructor(proxy: SocksProxy) {
    super({ allowHalfOpen: false });
    this.proxy = proxy;
  }

  connect(port: number, host: string) {
    void connectViaFixie(this.proxy, host, port).then(socket => {
      if (this.destroyed) {
        socket.destroy();
        return;
      }
      this.socket = socket;
      socket.setNoDelay(true);
      socket.on('data', chunk => {
        if (!this.push(chunk)) socket.pause();
      });
      socket.once('end', () => this.push(null));
      socket.once('error', error => this.destroy(error));
      socket.once('close', () => this.destroy());
      this.emit('connect');
    }, error => this.destroy(error));
    return this;
  }

  setNoDelay() {
    return this;
  }

  setKeepAlive(enable: boolean, initialDelay: number) {
    this.socket?.setKeepAlive(enable, initialDelay);
    return this;
  }

  override _read() {
    this.socket?.resume();
  }

  override _write(chunk: Buffer, encoding: BufferEncoding, callback: (error?: Error | null) => void) {
    if (!this.socket) return callback(new Error('The Fixie SOCKS connection is closed.'));
    this.socket.write(chunk, encoding, callback);
  }

  override _final(callback: (error?: Error | null) => void) {
    if (!this.socket) return callback();
    this.socket.end(callback);
  }

  override _destroy(error: Error | null, callback: (error?: Error | null) => void) {
    this.socket?.destroy();
    callback(error);
  }
}
