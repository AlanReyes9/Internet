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
  ).then(() => sql!`
    CREATE TABLE IF NOT EXISTS chats (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      device_id text NOT NULL,
      title text NOT NULL,
      context jsonb,
      created_at timestamptz NOT NULL DEFAULT now(),
      updated_at timestamptz NOT NULL DEFAULT now()
    )`).then(() => sql!`
    CREATE TABLE IF NOT EXISTS chat_messages (
      id bigserial PRIMARY KEY,
      chat_id uuid NOT NULL REFERENCES chats(id) ON DELETE CASCADE,
      role text NOT NULL,
      content text NOT NULL,
      created_at timestamptz NOT NULL DEFAULT now()
    )`).then(() => sql!`CREATE INDEX IF NOT EXISTS chats_device_updated ON chats (device_id, updated_at DESC)`)
  .then(() => sql!`CREATE INDEX IF NOT EXISTS chat_messages_chat ON chat_messages (chat_id, id)`).catch((e) => {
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

/* ---------- Conversaciones con el coach ---------- */

export type ChatMsg = { role: "user" | "model"; content: string };
export type ChatContext = { label: string; data: unknown } | null;

export async function listChats() {
  const q = db();
  if (!q) return [];
  await ready;
  const device = await deviceId();
  return q`SELECT id, title, updated_at FROM chats WHERE device_id = ${device} ORDER BY updated_at DESC LIMIT 40`;
}

/** Devuelve la conversación (con su contexto y mensajes) si pertenece a este navegador. */
export async function getChat(id: string) {
  const q = db();
  if (!q) return null;
  await ready;
  const device = await deviceId();
  const rows = await q`SELECT id, title, context FROM chats WHERE id = ${id} AND device_id = ${device}`;
  if (!rows[0]) return null;
  const messages = await q`SELECT role, content FROM chat_messages WHERE chat_id = ${id} ORDER BY id`;
  return { id: rows[0].id as string, title: rows[0].title as string, context: rows[0].context as ChatContext, messages: messages as ChatMsg[] };
}

export async function createChat(title: string, context: ChatContext) {
  const q = db();
  if (!q) return null;
  await ready;
  const device = await deviceId();
  const rows = await q`
    INSERT INTO chats (device_id, title, context) VALUES (${device}, ${title.slice(0, 120)}, ${context ? JSON.stringify(context) : null})
    RETURNING id`;
  return rows[0].id as string;
}

export async function addMessages(chatId: string, msgs: ChatMsg[]) {
  const q = db();
  if (!q) return;
  await ready;
  for (const m of msgs) await q`INSERT INTO chat_messages (chat_id, role, content) VALUES (${chatId}, ${m.role}, ${m.content})`;
  await q`UPDATE chats SET updated_at = now() WHERE id = ${chatId}`;
}

export async function removeChat(id: string) {
  const q = db();
  if (!q) return;
  await ready;
  const device = await deviceId();
  await q`DELETE FROM chats WHERE id = ${id} AND device_id = ${device}`;
}
