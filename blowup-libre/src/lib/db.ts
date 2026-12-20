import { neon, type NeonQueryFunction } from "@neondatabase/serverless";
import { cookies } from "next/headers";
import { randomUUID } from "node:crypto";

export type Kind = "video" | "tiktok_video" | "ideas" | "script" | "profile";

const url = process.env.DATABASE_URL || process.env.POSTGRES_URL;
let sql: NeonQueryFunction<false, false> | null = null;
let ready: Promise<unknown> | null = null;

export const dbConfigured = () => Boolean(url);

function db() {
  if (!url) return null;
  sql ??= neon(url);
  ready ??= sql`
    CREATE TABLE IF NOT EXISTS history (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      device_id text NOT NULL,
      kind text NOT NULL,
      title text NOT NULL,
      input jsonb NOT NULL,
      output jsonb NOT NULL,
      created_at timestamptz NOT NULL DEFAULT now()
    )`.then(
    () => sql!`CREATE INDEX IF NOT EXISTS history_device_created ON history (device_id, created_at DESC)`,
  ).catch((e) => {
    ready = null; // reintentar en la próxima solicitud
    throw e;
  });
  return sql;
}

const COOKIE = "bul_device";

/** Identificador anónimo del navegador (no hay cuentas): el historial es por dispositivo. */
export async function deviceId() {
  const jar = await cookies();
  let id = jar.get(COOKIE)?.value;
  if (!id || !/^[0-9a-f-]{36}$/.test(id)) {
    id = randomUUID();
    jar.set(COOKIE, id, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      maxAge: 60 * 60 * 24 * 365,
      path: "/",
    });
  }
  return id;
}

/** Guarda en el historial; si no hay base de datos o falla, no rompe la respuesta. */
export async function save(kind: Kind, title: string, input: unknown, output: unknown) {
  const q = db();
  if (!q) return null;
  try {
    await ready;
    const device = await deviceId();
    const rows = await q`
      INSERT INTO history (device_id, kind, title, input, output)
      VALUES (${device}, ${kind}, ${title.slice(0, 200)}, ${JSON.stringify(input)}, ${JSON.stringify(output)})
      RETURNING id`;
    return (rows[0]?.id as string) ?? null;
  } catch (e) {
    console.error("No se pudo guardar el historial", e);
    return null;
  }
}

export async function list(limit = 50) {
  const q = db();
  if (!q) return [];
  await ready;
  const device = await deviceId();
  return q`
    SELECT id, kind, title, input, output, created_at
    FROM history WHERE device_id = ${device}
    ORDER BY created_at DESC LIMIT ${limit}`;
}

export async function remove(id: string) {
  const q = db();
  if (!q) return;
  await ready;
  const device = await deviceId();
  await q`DELETE FROM history WHERE id = ${id} AND device_id = ${device}`;
}
