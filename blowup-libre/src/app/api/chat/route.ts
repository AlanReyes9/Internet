import { connection, NextResponse } from "next/server";
import type { Content } from "@google/genai";
import { ai, HttpError, MODEL } from "@/lib/gemini";
import { body, fail, rateLimit, str } from "@/lib/http";
import { addMessages, createChat, dbConfigured, getChat, list, listChats, removeChat, type ChatContext, type ChatMsg } from "@/lib/db";
import { describe, getUser, getVideos, session } from "@/lib/tiktok";

export const maxDuration = 120;

const COACH = `Eres "Blow Up", un coach experto en crecimiento y viralidad de video corto (TikTok, Instagram Reels y YouTube Shorts).
Hablas SIEMPRE en español latino, cercano y directo, como un mentor que conoce al creador.
Tu trabajo en este chat: aclarar dudas sobre los análisis, explicar el porqué de cada recomendación y hacer los CAMBIOS que te pidan
(reescribir ganchos, captions, bios, guiones, ideas, planes, hacerlos más cortos, más graciosos, para otro nicho, etc.).
Reglas:
- Usa los datos reales de la cuenta y de los análisis que te doy abajo; cita cifras concretas cuando ayuden. No inventes métricas.
- Si te piden un cambio, entrega directamente la versión nueva lista para usar, y en 1-2 líneas explica qué cambiaste.
- Respuestas claras y escaneables: párrafos cortos, listas con "-" o "1.", **negritas** para lo clave. Nada de tablas ni encabezados largos.
- Si falta información imprescindible, pregunta una sola cosa concreta.
- Sé honesto: si algo no va a funcionar, dilo y propone una alternativa.`;

const clip = (v: unknown, n: number) => {
  const s = typeof v === "string" ? v : JSON.stringify(v);
  return s.length > n ? s.slice(0, n) + "…" : s;
};

/** Contexto de fondo: cuenta de TikTok conectada y últimos análisis del historial. */
async function background() {
  const parts: string[] = [];
  try {
    const s = await session();
    if (s) {
      const [u, v] = await Promise.all([getUser(s), getVideos(s, 20)]);
      parts.push(describe(u, v));
    }
  } catch { /* sin TikTok: seguimos sin esos datos */ }
  try {
    const items = (await list(6)) as { kind: string; title: string; created_at: string; output: unknown }[];
    if (items.length) {
      parts.push("ÚLTIMOS ANÁLISIS DEL USUARIO EN LA APP (más reciente primero):\n" +
        items.map((it) => `- [${it.kind}] ${it.title} (${new Date(it.created_at).toISOString().slice(0, 10)}): ${clip(it.output, 1800)}`).join("\n"));
    }
  } catch { /* sin base de datos */ }
  return parts.join("\n\n");
}

function readContext(v: unknown): ChatContext {
  if (!v || typeof v !== "object") return null;
  const c = v as { label?: unknown; data?: unknown };
  const label = str(c.label, "contexto", { required: false, max: 160 });
  if (!label || c.data == null) return null;
  if (JSON.stringify(c.data).length > 40000) throw new HttpError(400, "El análisis es demasiado grande para el chat.");
  return { label, data: c.data };
}

function readHistory(v: unknown): ChatMsg[] {
  if (!Array.isArray(v)) return [];
  return v.slice(-30).flatMap((m) => {
    const r = (m as ChatMsg)?.role, c = (m as ChatMsg)?.content;
    return (r === "user" || r === "model") && typeof c === "string" ? [{ role: r, content: c.slice(0, 8000) }] : [];
  });
}

const isId = (id: string | null) => Boolean(id && /^[0-9a-f-]{36}$/.test(id));

/** Lista de conversaciones, o los mensajes de una (?id=). */
export async function GET(req: Request) {
  await connection();
  try {
    const id = new URL(req.url).searchParams.get("id");
    if (!dbConfigured()) return NextResponse.json({ enabled: false, chats: [] });
    if (id) {
      if (!isId(id)) throw new HttpError(400, "id inválido.");
      const chat = await getChat(id);
      if (!chat) throw new HttpError(404, "No encontramos esa conversación.");
      return NextResponse.json(chat);
    }
    return NextResponse.json({ enabled: true, chats: await listChats() });
  } catch (e) {
    return fail(e);
  }
}

export async function DELETE(req: Request) {
  try {
    const id = new URL(req.url).searchParams.get("id");
    if (!isId(id)) throw new HttpError(400, "id inválido.");
    await removeChat(id!);
    return NextResponse.json({ ok: true });
  } catch (e) {
    return fail(e);
  }
}

/** Envía un mensaje y devuelve la respuesta del coach en streaming (texto plano). */
export async function POST(req: Request) {
  try {
    rateLimit(req);
    const b = await body(req);
    const message = str(b.message, "mensaje", { max: 4000 });
    let chatId = typeof b.chatId === "string" && isId(b.chatId) ? b.chatId : null;
    let context = readContext(b.context);
    let past = readHistory(b.history);

    if (chatId) {
      const chat = await getChat(chatId);
      if (!chat) chatId = null;
      else { past = chat.messages.slice(-30); context = chat.context; }
    }
    if (!chatId && dbConfigured()) {
      const title = context ? `${context.label}` : message.replace(/\s+/g, " ").slice(0, 70);
      chatId = await createChat(title, context);
    }

    const bg = await background();
    const system = [
      COACH,
      bg && `\n--- DATOS DE FONDO ---\n${bg}`,
      context && `\n--- ANÁLISIS DEL QUE QUIERE HABLAR EL USUARIO: ${context.label} ---\n${clip(context.data, 30000)}`,
    ].filter(Boolean).join("\n");

    const contents: Content[] = [...past, { role: "user", content: message }].map((m) => ({ role: m.role, parts: [{ text: m.content }] }));
    const stream = await ai().models.generateContentStream({ model: MODEL, contents, config: { systemInstruction: system, temperature: 0.8 } });

    const enc = new TextEncoder();
    const out = new ReadableStream<Uint8Array>({
      async start(ctrl) {
        let full = "";
        try {
          for await (const chunk of stream) {
            const t = chunk.text ?? "";
            if (t) { full += t; ctrl.enqueue(enc.encode(t)); }
          }
        } catch (e) {
          const msg = "\n\n_(La respuesta se interrumpió. Intenta de nuevo.)_";
          full += msg; ctrl.enqueue(enc.encode(msg));
          console.error(e);
        }
        if (chatId && full) await addMessages(chatId, [{ role: "user", content: message }, { role: "model", content: full }]).catch(console.error);
        ctrl.close();
      },
    });
    return new Response(out, {
      headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store", ...(chatId ? { "X-Chat-Id": chatId } : {}) },
    });
  } catch (e) {
    return fail(e);
  }
}
