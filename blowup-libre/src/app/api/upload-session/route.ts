import { NextResponse } from "next/server";
import { HttpError } from "@/lib/gemini";
import { body, fail, rateLimit, str } from "@/lib/http";

const MAX_MB = Number(process.env.MAX_VIDEO_MB || 200);

/**
 * Abre una sesión de subida resumible en la Files API de Gemini.
 * El navegador sube el video directo a la URL devuelta, así el archivo no pasa por la
 * función de Vercel (límite de 4.5 MB) y la API key nunca sale del servidor.
 */
export async function POST(req: Request) {
  try {
    rateLimit(req);
    const key = process.env.GEMINI_API_KEY;
    if (!key) throw new HttpError(500, "Falta GEMINI_API_KEY en el servidor.");
    const b = await body(req);
    const name = str(b.fileName, "fileName", { max: 200 });
    const mimeType = str(b.mimeType, "mimeType", { max: 100 });
    const size = Number(b.size);
    if (!/^video\//.test(mimeType)) throw new HttpError(400, "El archivo debe ser un video.");
    if (!Number.isFinite(size) || size <= 0) throw new HttpError(400, "Tamaño de archivo inválido.");
    if (size > MAX_MB * 1024 * 1024) throw new HttpError(413, `El video supera el máximo de ${MAX_MB} MB.`);

    const res = await fetch("https://generativelanguage.googleapis.com/upload/v1beta/files", {
      method: "POST",
      headers: {
        "x-goog-api-key": key,
        "Content-Type": "application/json",
        "X-Goog-Upload-Protocol": "resumable",
        "X-Goog-Upload-Command": "start",
        "X-Goog-Upload-Header-Content-Length": String(size),
        "X-Goog-Upload-Header-Content-Type": mimeType,
      },
      body: JSON.stringify({ file: { display_name: name.replace(/[^\w.\- ]/g, "_") } }),
    });
    if (!res.ok) {
      const text = await res.text();
      throw Object.assign(new Error(text || `Gemini respondió ${res.status}`), { status: res.status });
    }
    const uploadUrl = res.headers.get("x-goog-upload-url");
    if (!uploadUrl) throw new HttpError(502, "Gemini no devolvió una URL de subida.");
    if (new URL(uploadUrl).searchParams.has("key")) {
      throw new HttpError(500, "La URL de subida incluye la clave; se canceló por seguridad.");
    }
    return NextResponse.json({ uploadUrl });
  } catch (e) {
    return fail(e);
  }
}
