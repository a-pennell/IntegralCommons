import { cp, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { drizzle } from 'drizzle-orm/node-postgres';
import { migrate } from 'drizzle-orm/node-postgres/migrator';
import { Pool } from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { MIGRATIONS_DIR, startTestDb, stopTestDb, type TestDatabase } from '../helpers/test-db';

type Journal = { entries: Array<{ idx: number; when: number; tag: string }> };

let testDb: TestDatabase;
let journal: Journal;

beforeAll(async () => {
  testDb = await startTestDb();
  process.env.DATABASE_URL = testDb.container.getConnectionUri();
  journal = JSON.parse(await readFile(join(MIGRATIONS_DIR, 'meta/_journal.json'), 'utf8'));
}, 120_000);

afterAll(async () => {
  await stopTestDb(testDb);
});

async function invariants(pool: Pool) {
  const triggers = await pool.query<{ name: string }>(
    `SELECT tgname AS name FROM pg_trigger WHERE NOT tgisinternal ORDER BY 1`,
  );
  const fks = await pool.query<{ name: string }>(
    `SELECT conname AS name FROM pg_constraint WHERE contype = 'f' AND condeferred ORDER BY 1`,
  );
  return { triggers: triggers.rows.map((r) => r.name), fks: fks.rows.map((r) => r.name) };
}

const EXPECTED = {
  triggers: [
    'decision_records_no_mutate_when_finalized_trigger',
    'issue_status_consistency_trigger',
    'official_summaries_no_mutate_trigger',
    'referenda_no_update_when_closed_trigger',
  ],
  fks: [
    'delegations_revoked_by_referendum_fk',
    'issues_current_decision_record_fk',
    'memberships_departure_issue_fk',
  ],
};

describe('migrations', () => {
  it('lists each migration once', () => {
    const tags = journal.entries.map((e) => e.tag);
    expect(new Set(tags).size).toBe(tags.length);
    expect(journal.entries.map((e) => e.idx)).toEqual(tags.map((_, i) => i));
  });

  it('no migration after 0002 is older than one before it (it would be skipped)', () => {
    const newest = Math.max(...journal.entries.slice(0, 2).map((e) => e.when));
    const later = journal.entries.slice(3).map((e) => e.when);
    expect(later).toEqual([...later].sort((a, b) => a - b));
    expect(Math.min(...later)).toBeGreaterThan(newest);
  });

  it('a fresh database gets every trigger and deferred foreign key', async () => {
    expect(await invariants(testDb.pool)).toEqual(EXPECTED);
  });

  it('a database that skipped 0002 gets them on upgrade', async () => {
    const name = `upgrade_${Date.now()}`;
    await testDb.pool.query(`CREATE DATABASE ${name}`);
    const uri = new URL(testDb.container.getConnectionUri());
    uri.pathname = `/${name}`;
    const pool = new Pool({ connectionString: uri.toString() });
    const partial = await mkdtemp(join(tmpdir(), 'migrations-'));
    try {
      const migrateFrom = async (count: number) => {
        await cp(MIGRATIONS_DIR, partial, { recursive: true });
        await writeFile(
          join(partial, 'meta/_journal.json'),
          JSON.stringify({ ...journal, entries: journal.entries.slice(0, count) }),
        );
        await migrate(drizzle(pool), { migrationsFolder: partial });
      };
      await migrateFrom(2);
      await migrateFrom(6);
      expect(await invariants(pool)).toEqual({ triggers: [], fks: [] });

      await migrate(drizzle(pool), { migrationsFolder: MIGRATIONS_DIR });
      expect(await invariants(pool)).toEqual(EXPECTED);
    } finally {
      await pool.end();
      await rm(partial, { recursive: true, force: true });
    }
  });
});
