import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { gunzipSync } from 'node:zlib';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { eq } from 'drizzle-orm';
import { NextRequest } from 'next/server';
import { decisionRecords, issues, members, memberships, spaces } from '@/db/schema';
import { S3StorageAdapter } from '@/lib/adapters/storage/s3';
import { ulid } from '@/lib/ulid';
import { startTestDb, stopTestDb, type TestDatabase } from '../helpers/test-db';

let testDb: TestDatabase;
let dir: string;

beforeAll(async () => {
  testDb = await startTestDb();
  process.env.DATABASE_URL = testDb.container.getConnectionUri();
  dir = await mkdtemp(join(tmpdir(), 'exports-'));
  process.env.STORAGE_ADAPTER = 'local';
  process.env.STORAGE_LOCAL_PATH = dir;
  process.env.SESSION_SECRET = 'test-secret';
  delete process.env.NEXT_PUBLIC_APP_URL;
}, 120_000);

afterAll(async () => {
  await rm(dir, { recursive: true, force: true });
  await stopTestDb(testDb);
});

async function seedMember(spaceIds: string[]): Promise<string> {
  const id = ulid();
  await testDb.db.insert(members).values({ id, email: `${id}@test.test` });
  for (const spaceId of spaceIds) {
    await testDb.db
      .insert(memberships)
      .values({ id: ulid(), spaceId, memberId: id, status: 'active' });
  }
  return id;
}

async function seedSpace(): Promise<string> {
  const id = ulid();
  await testDb.db.insert(spaces).values({ id, name: id, slug: id.toLowerCase() });
  return id;
}

async function seedDecision(spaceId: string, memberId: string, structuredSections: object) {
  const issueId = ulid();
  const drId = ulid();
  await testDb.db.insert(issues).values({
    id: issueId,
    spaceId,
    createdByMemberId: memberId,
    title: 'T',
    slug: issueId.toLowerCase(),
    scope: 'S',
    structuredSections,
  });
  await testDb.db.insert(decisionRecords).values({
    id: drId,
    issueId,
    draftedByMemberId: memberId,
    finalizedByMemberId: memberId,
    whatText: 'What',
    howMethod: 'consent',
    rationaleText: 'Why',
    reviewDate: '2099-01-01',
    finalizedAt: new Date(),
  });
  await testDb.db
    .update(issues)
    .set({ status: 'decided', currentDecisionRecordId: drId })
    .where(eq(issues.id, issueId));
  return { issueId, drId };
}

async function download(url: string): Promise<Response> {
  const { GET } = await import('@/app/api/exports/[...key]/route');
  const request = new NextRequest(new URL(url, 'http://app.test'));
  const key = request.nextUrl.pathname.replace('/api/exports/', '').split('/');
  return GET(request, { params: Promise.resolve({ key }) });
}

describe('download link', () => {
  it('returns the member’s own data', async () => {
    const memberId = await seedMember([await seedSpace()]);
    const { buildOwnDataBundle, writeBundle } = await import('@/server/export');
    const bundle = await buildOwnDataBundle({ memberId });
    if (!bundle.ok) throw new Error('bundle failed');

    const { downloadUrl } = await writeBundle(bundle.value, `own/${memberId}`);
    expect(downloadUrl).toMatch(/^\/api\/exports\/own\//);

    const res = await download(downloadUrl);
    expect(res.status).toBe(200);
    expect(res.headers.get('content-disposition')).toMatch(/^attachment; filename=".+\.json\.gz"$/);
    const json = JSON.parse(gunzipSync(Buffer.from(await res.arrayBuffer())).toString());
    expect(json.memberId).toBe(memberId);
    expect(json.memberships).toHaveLength(1);
  });

  it('is refused when altered, expired or unsigned', async () => {
    const { selectStorageAdapter } = await import('@/lib/adapters/storage');
    const storage = selectStorageAdapter();
    await storage.put({ key: 'own/a/x.json.gz', body: Buffer.from('a'), contentType: 'x' });
    await storage.put({ key: 'own/b/x.json.gz', body: Buffer.from('b'), contentType: 'x' });
    const sign = async (expiresInSeconds: number) => {
      const r = await storage.signedGetUrl({ key: 'own/a/x.json.gz', expiresInSeconds });
      if (!r.ok) throw new Error(r.reason);
      return r.url;
    };
    const good = await sign(60);
    expect((await download(good)).status).toBe(200);
    expect((await download(good.replace('/own/a/', '/own/b/'))).status).toBe(404);
    expect((await download(good.replace(/exp=\d+/, 'exp=9999999999'))).status).toBe(404);
    expect((await download(good.split('?')[0]!)).status).toBe(404);
    expect((await download(await sign(-10))).status).toBe(404);
  });
});

describe('full Space export authorization', () => {
  async function attempt(spaceId: string, memberId: string, drId: string) {
    const { buildSpaceWideBundle } = await import('@/server/export');
    const r = await buildSpaceWideBundle({
      spaceId,
      requestingMemberId: memberId,
      authorizingDecisionRecordId: drId,
    });
    return r.ok ? 'exported' : r.error.kind;
  }
  const EXPORT = { changeType: 'space_export' };

  it('needs a standing export decision from this Space', async () => {
    const [spaceId, elsewhere] = [await seedSpace(), await seedSpace()];
    const memberId = await seedMember([spaceId, elsewhere]);

    const foreign = await seedDecision(elsewhere, memberId, EXPORT);
    expect(await attempt(spaceId, memberId, foreign.drId)).toBe('NotFound');

    const unrelated = await seedDecision(spaceId, memberId, {});
    expect(await attempt(spaceId, memberId, unrelated.drId)).toBe('NotAuthorized');

    const authorized = await seedDecision(spaceId, memberId, EXPORT);
    expect(await attempt(spaceId, memberId, authorized.drId)).toBe('exported');
    const outsider = await seedMember([]);
    expect(await attempt(spaceId, outsider, authorized.drId)).toBe('NotAuthorized');

    await testDb.db
      .update(issues)
      .set({ status: 'reopened' })
      .where(eq(issues.id, authorized.issueId));
    expect(await attempt(spaceId, memberId, authorized.drId)).toBe('NotAuthorized');
  });
});

describe('S3 storage', () => {
  it('uploads a bundle and mints a link that fetches it back', async () => {
    const objects = new Map<string, Buffer>();
    const server = createServer((req, res) => {
      const path = req.url!.split('?')[0]!;
      const chunks: Buffer[] = [];
      req.on('data', (c: Buffer) => chunks.push(c));
      req.on('end', () => {
        if (req.method === 'PUT' && req.headers.authorization?.startsWith('AWS4-HMAC-SHA256')) {
          objects.set(path, Buffer.concat(chunks));
          res.end();
        } else if (req.method === 'GET' && req.url!.includes('X-Amz-Signature=')) {
          res.end(objects.get(path));
        } else {
          res.writeHead(403).end();
        }
      });
    });
    await new Promise<void>((r) => server.listen(0, '127.0.0.1', r));
    try {
      const adapter = new S3StorageAdapter({
        endpoint: `http://127.0.0.1:${(server.address() as AddressInfo).port}`,
        region: 'us-east-1',
        bucket: 'b',
        accessKeyId: 'test',
        secretAccessKey: 'test',
      });
      const key = 'own/a/x.json.gz';
      const body = Buffer.from('bundle');
      expect(await adapter.put({ key, body, contentType: 'application/gzip' })).toEqual({
        ok: true,
      });
      expect([...objects.keys()]).toEqual([`/b/${key}`]);
      const link = await adapter.signedGetUrl({ key, expiresInSeconds: 3600 });
      if (!link.ok) throw new Error(link.reason);
      expect(link.url).toContain('X-Amz-Expires=3600');
      expect(await (await fetch(link.url)).text()).toBe('bundle');
    } finally {
      server.closeAllConnections();
      server.close();
    }
  });
});
