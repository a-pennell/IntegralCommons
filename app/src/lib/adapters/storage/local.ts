import { createHmac, timingSafeEqual } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, join, resolve, sep } from 'node:path';
import type {
  PutObjectInput,
  PutObjectResult,
  SignedUrlInput,
  SignedUrlResult,
  StorageAdapter,
} from './types.ts';

/**
 * LocalStorageAdapter — writes to the filesystem rooted at `basePath`.
 * Suitable for self-hosters running a single-node install.
 *
 * `signedGetUrl` produces a URL against `publicUrlBase` with an HMAC-signed
 * expiry. The route at `/api/exports/[...key]` passes the request back to
 * `readSigned`, which verifies the signature before returning the file.
 */
export class LocalStorageAdapter implements StorageAdapter {
  readonly name = 'local';

  constructor(
    private readonly basePath: string,
    private readonly publicUrlBase: string,
    private readonly signingSecret: string,
  ) {}

  async put(input: PutObjectInput): Promise<PutObjectResult> {
    try {
      const abs = this.pathFor(input.key);
      if (!abs) return { ok: false, reason: 'path-escape' };
      await mkdir(dirname(abs), { recursive: true });
      await writeFile(abs, input.body);
      return { ok: true };
    } catch (err) {
      return { ok: false, reason: err instanceof Error ? err.message : String(err) };
    }
  }

  async signedGetUrl(input: SignedUrlInput): Promise<SignedUrlResult> {
    const expiresAt = new Date(Date.now() + input.expiresInSeconds * 1000);
    const expiresAtUnix = Math.floor(expiresAt.getTime() / 1000).toString();
    const sig = this.sign(input.key, expiresAtUnix);
    const url = `${this.publicUrlBase}${join('/', input.key)}?exp=${expiresAtUnix}&sig=${sig}`;
    return { ok: true, url, expiresAt };
  }

  /** Return the file for a signed URL, or null if the link is invalid, expired or gone. */
  async readSigned(input: {
    readonly key: string;
    readonly exp: string;
    readonly sig: string;
  }): Promise<Buffer | null> {
    const expected = Buffer.from(this.sign(input.key, input.exp));
    const given = Buffer.from(input.sig);
    if (given.length !== expected.length || !timingSafeEqual(given, expected)) return null;
    if (!(Number(input.exp) * 1000 > Date.now())) return null;

    const abs = this.pathFor(input.key);
    if (!abs) return null;
    try {
      return await readFile(abs);
    } catch (e) {
      if ((e as NodeJS.ErrnoException).code === 'ENOENT') return null;
      throw e;
    }
  }

  private sign(key: string, exp: string): string {
    return createHmac('sha256', this.signingSecret).update(`${key}|${exp}`).digest('hex');
  }

  private pathFor(key: string): string | null {
    const base = resolve(this.basePath);
    const abs = resolve(base, key);
    return abs.startsWith(base + sep) ? abs : null;
  }
}
