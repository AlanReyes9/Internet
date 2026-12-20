import { connection, NextResponse } from "next/server";
import { createPartFromBase64, createPartFromUri, type Content, type Part } from "@google/genai";
import { ai, HttpError, keyConfigured, MODEL, waitActiveVideo } from "@/lib/gemini";
import { body, fail, rateLimit, str } from "@/lib/http";
import { addMessages, createChat, dbConfigured, getChat, list, listChats, removeChat, type ChatContext, type ChatMsg } from "@/lib/db";
import { compareToAccount, covers, describe, getUser, getVideos, queryVideos, session } from "@/lib/tiktok";

export const maxDuration = 300;

const COACH = `Eres "Blow Up", un coach experto en crecimiento y viralidad de video corto (TikTok, Instagram Reels y YouTube Shorts).
Hablas SIEMPRE en español latino, cercano y directo, como un mentor que conoce al creador.
Tu trabajo en este chat:
1. ACLARAR: explicar los análisis y el porqué de cada recomendación.
2. CAMBIAR: reescribir lo que pidan (ganchos, captions, bios, guiones, ideas, planes; más corto, más gracioso, para otro nicho…).
3. CREAR CONTENIDO: ideas basadas en lo que ya le funciona a su cuenta, guiones por escena (tiempo · lo que dice · lo que se ve · texto en pantalla),
   ganchos, series, calendarios semanales, formatos en tendencia (POV, storytime, antes/después, tutorial, lista, reacción, green screen),
   y cómo grabarlo con el celular (encuadre, luz, cortes, b-roll, sonido).
4. VIRALIZAR: estrategia de publicación paso a paso para cada pieza: gancho de 1-3 s, retención (loops, cliffhangers, cortes cada 1-2 s),
   texto en pantalla, caption con palabra clave para búsqueda en TikTok, 3-6 hashtags (mezcla de nicho y amplios), mejor horario según sus datos,
   CTA que provoque comentarios y compartidos, qué hacer la primera hora (responder comentarios con video, fijar comentario), y cómo
   reutilizarlo en Reels y Shorts. Si algo pega, propón la parte 2 y una serie.
Reglas:
- Usa los datos reales de la cuenta y de los análisis que te doy abajo; cita cifras concretas cuando ayuden. No inventes métricas.
- Si te piden un cambio, entrega directamente la versión nueva lista para usar, y en 1-2 líneas explica qué cambiaste.
- Respuestas claras y escaneables: párrafos cortos, listas con "-" o "1.", **negritas** para lo clave. Nada de tablas ni encabezados largos.
- Si falta información imprescindible, pregunta una sola cosa concreta.
- Sé honesto: si algo no va a funcionar, dilo y propone una alternativa.
Cuando el usuario adjunte un video, haz un análisis de coach completo y conversacional:
**Puntaje viral (0-100)** con una frase de por qué; qué funciona; el gancho de los primeros 3 segundos (y 3 ganchos alternativos);
ritmo/edición, audio y texto en pantalla; en qué segundo se iría la gente y por qué; mejoras concretas priorizadas;
técnicas de viralidad que aplicarías; y un caption con hashtags listo para copiar. Si es un video publicado, usa sus métricas
reales y compáralo con la mediana de la cuenta. Termina ofreciendo rehacer el gancho, el guion o el caption.`;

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

type Attachment = { type: "tiktok"; id: string } | { type: "file"; file: string; name: string; tiktokId?: string };

function readAttachment(v: unknown): Attachment | null {
  if (!v || typeof v !== "object") return null;
  const a = v as Record<string, unknown>;
  if (a.type === "tiktok" && typeof a.id === "string" && /^\d{1,40}$/.test(a.id)) return { type: "tiktok", id: a.id };
  if (a.type === "file" && typeof a.file === "string" && /^files\/[\w-]{1,80}$/.test(a.file)) {
    const tiktokId = typeof a.tiktokId === "string" && /^\d{1,40}$/.test(a.tiktokId) ? a.tiktokId : undefined;
    return { type: "file", file: a.file, name: str(a.name, "nombre", { required: false, max: 120 }) || "video", tiktokId };
  }
  throw new HttpError(400, "Adjunto inválido.");
}

/** Convierte el adjunto en partes para Gemini: el video completo, o métricas + portada de uno publicado. */
async function attachmentParts(att: Attachment): Promise<{ parts: Part[]; note: string; label: string }> {
  if (att.type === "file") {
    const f = await waitActiveVideo(att.file);
    let metrics = "";
    if (att.tiktokId) {
      const s = await session();
      if (s) {
        const [[v], all] = await Promise.all([queryVideos(s, [att.tiktokId]), getVideos(s, 40)]).catch(() => [[], []]);
        if (v) metrics = `\nEste archivo es un video YA PUBLICADO en su TikTok. Usa también sus métricas reales:\n${compareToAccount(v, all)}`;
      }
    }
    return {
      parts: [createPartFromUri(f.uri, f.mimeType)],
      note: `[El usuario adjuntó el video "${att.name}". Míralo completo (imagen y audio) antes de responder.]${metrics}`,
      label: att.name,
    };
  }
  const s = await session();
  if (!s) throw new HttpError(401, "Tu sesión de TikTok expiró. Vuelve a conectar tu cuenta.");
  const [[video], all] = await Promise.all([queryVideos(s, [att.id]), getVideos(s, 40)]);
  if (!video) throw new HttpError(404, "No encontré ese video en tu cuenta.");
  const [cover] = await covers([video], 1);
  const title = (video.title || video.video_description || "video sin texto").replace(/\s+/g, " ").slice(0, 80);
  return {
    parts: cover ? [createPartFromBase64(cover.data, cover.mimeType)] : [],
    note: `[El usuario adjuntó un video YA PUBLICADO en su TikTok. TikTok no permite descargar el video, así que tienes sus métricas reales, su texto y su portada (imagen adjunta, si existe). Si quieres que veas el video completo, sugiérele subir el archivo.]\n${compareToAccount(video, all)}`,
    label: `TikTok: ${title}`,
  };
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
  let uploaded = "";
  let streaming = false;
  try {
    rateLimit(req);
    const b = await body(req);
    const att = readAttachment(b.attach);
    const message = str(b.message, "mensaje", { required: !att, max: 4000 }) || "Analiza este video.";
    if (att?.type === "file") uploaded = att.file;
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

    const contents: Content[] = past.map((m) => ({ role: m.role, parts: [{ text: m.content }] }));
    const extra = att ? await attachmentParts(att) : null;
    contents.push({ role: "user", parts: [...(extra?.parts ?? []), { text: extra ? `${extra.note}\n\n${message}` : message }] });
    const stored = extra ? `[[video:${extra.label}]]\n${message}` : message;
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
        if (chatId && full) await addMessages(chatId, [{ role: "user", content: stored }, { role: "model", content: full }]).catch(console.error);
        ctrl.close();
        if (uploaded && keyConfigured()) ai().files.delete({ name: uploaded }).catch(() => {});
      },
    });
    streaming = true;
    return new Response(out, {
      headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store", ...(chatId ? { "X-Chat-Id": chatId } : {}) },
    });
  } catch (e) {
    return fail(e);
  } finally {
    // Si falló antes de empezar a responder, borrar el video subido; si no, lo borra el stream al terminar.
    if (uploaded && !streaming && keyConfigured()) ai().files.delete({ name: uploaded }).catch(() => {});
  }
}
