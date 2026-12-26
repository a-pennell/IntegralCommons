import type { NextRequest } from 'next/server';
import { LocalStorageAdapter, selectStorageAdapter } from '@/lib/adapters/storage';

/**
 * Serve export bundles from local storage. The signed, one-hour URL is the
 * authorization, as with S3 presigned URLs (which bypass this route).
 */
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ key: string[] }> },
): Promise<Response> {
  const storage = selectStorageAdapter();
  const { key } = await params;
  const file =
    storage instanceof LocalStorageAdapter
      ? await storage.readSigned({
          key: key.join('/'),
          exp: request.nextUrl.searchParams.get('exp') ?? '',
          sig: request.nextUrl.searchParams.get('sig') ?? '',
        })
      : null;
  if (!file) return new Response('This export link is invalid or has expired.', { status: 404 });

  return new Response(new Uint8Array(file), {
    headers: {
      'content-type': 'application/gzip',
      'content-disposition': `attachment; filename="${key.at(-1)!.replace(/[^\w.-]/g, '')}"`,
      'cache-control': 'private, no-store',
    },
  });
}
