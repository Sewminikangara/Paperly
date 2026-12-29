import { connect } from 'node:net';
import type { ScanStatus } from '@paperly/shared';

export type ScanResult = ScanStatus | 'infected';

/** Integration point for malware scanning. `scan` must reject if no verdict can be reached. */
export interface MalwareScanner {
  scan(body: Buffer): Promise<ScanResult>;
}
export const SCANNER = Symbol('SCANNER');

/** Records honestly that nothing was scanned; production refuses it unless explicitly allowed. */
export class DisabledScanner implements MalwareScanner {
  async scan(): Promise<ScanResult> {
    return 'not_scanned';
  }
}

/** Streams the file to clamd with the INSTREAM command. */
export class ClamAvScanner implements MalwareScanner {
  constructor(
    private readonly host: string,
    private readonly port: number,
    private readonly timeoutMs = 30_000,
  ) {}

  scan(body: Buffer): Promise<ScanResult> {
    return new Promise((resolve, reject) => {
      const socket = connect({ host: this.host, port: this.port });
      let reply = '';
      socket.setTimeout(this.timeoutMs, () => socket.destroy(new Error('clamd timed out')));
      socket.on('error', reject);
      socket.on('data', (chunk) => (reply += chunk.toString()));
      socket.on('close', () => {
        const verdict = reply.replace(/\0/g, '').trim();
        if (verdict.endsWith('OK')) resolve('clean');
        else if (verdict.endsWith('FOUND')) resolve('infected');
        else reject(new Error(`Unexpected clamd reply: ${verdict || '(none)'}`));
      });
      socket.on('connect', () => {
        const length = Buffer.alloc(4);
        length.writeUInt32BE(body.length);
        socket.write('zINSTREAM\0');
        socket.write(length);
        socket.write(body);
        socket.write(Buffer.alloc(4));
      });
    });
  }
}
