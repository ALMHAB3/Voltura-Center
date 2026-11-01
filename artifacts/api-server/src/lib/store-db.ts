import { pool } from "@workspace/db";
import type { PoolClient } from "pg";

export type StoreClient = Pick<PoolClient, "query">;
export const numericId = /^[1-9]\d{0,18}$/;
export class StoreError extends Error {
  constructor(public code: string, message: string, public status = 400) { super(message); }
}

export async function transaction<T>(work: (client: PoolClient) => Promise<T>): Promise<T> {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    await client.query("SET LOCAL lock_timeout = '5s'");
    const result = await work(client);
    await client.query("COMMIT");
    return result;
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally { client.release(); }
}

// Storefront-only metadata uses the existing settings facility, never schema DDL.
export async function setting<T>(key: string, fallback: T, client: StoreClient = pool): Promise<T> {
  const { rows } = await client.query("SELECT value FROM public.settings WHERE key=$1", [`voltura.web.${key}`]);
  return rows.length ? rows[0].value as T : fallback;
}
export async function saveSetting(key: string, value: unknown, client: StoreClient = pool) {
  await client.query(`INSERT INTO public.settings(key,value) VALUES($1,$2::jsonb)
    ON CONFLICT(key) DO UPDATE SET value=excluded.value,updated_at=now()`,
  [`voltura.web.${key}`, JSON.stringify(value)]);
}
export async function metadataLock(client: StoreClient, key: string) {
  await client.query("SELECT pg_advisory_xact_lock(hashtextextended($1,0))", [`voltura.web.${key}`]);
}
export function iso(value: Date | string) { return new Date(value).toISOString(); }
