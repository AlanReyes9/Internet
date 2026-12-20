import { NextResponse } from "next/server";
import { ai, generateJson, HttpError, keyConfigured, schemas } from "@/lib/gemini";
import { body, fail, rateLimit, str } from "@/lib/http";
import { save } from "@/lib/db";
import { compareToAccount, getVideos, queryVideos, session } from "@/lib/tiktok";

export const maxDuration = 300;

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

export async function POST(req: Request) {
  let fileName = "";
  try {
    rateLimit(req);
    const b = await body(req);
    fileName = str(b.file, "file", { max: 100 });
    if (!/^files\/[\w-]+$/.test(fileName)) throw new HttpError(400, "Identificador de archivo inválido.");
    const input = {
      niche: str(b.niche, "nicho", { required: false, max: 200 }),
      platform: str(b.platform, "plataforma", { required: false, max: 40 }) || "TikTok",
      title: str(b.title, "título", { required: false, max: 200 }),
    };

    // Esperar a que Gemini procese el video (estado ACTIVE).
    let file = await ai().files.get({ name: fileName });
    for (let i = 0; file.state === "PROCESSING" && i < 60; i++) {
      await sleep(2000);
      file = await ai().files.get({ name: fileName });
    }
    if (file.state !== "ACTIVE" || !file.uri || !file.mimeType) {
      throw new HttpError(422, "Gemini no pudo procesar el video. Prueba con otro archivo (MP4, MOV o WEBM).");
    }
    if (!file.mimeType.startsWith("video/")) throw new HttpError(400, "El archivo no es un video.");

    // Si el video ya está publicado en la cuenta conectada, añadir sus métricas reales.
    let metrics = "";
    const tiktokId = str(b.tiktokId, "tiktokId", { required: false, max: 40 });
    if (/^\d+$/.test(tiktokId)) {
      const s = await session();
      if (s) {
        const [[v], all] = await Promise.all([queryVideos(s, [tiktokId]), getVideos(s, 40)]).catch(() => [[], []]);
        if (v) metrics = `\nEste video ya está publicado. Usa sus métricas reales para explicar su rendimiento:\n${compareToAccount(v, all)}\n`;
      }
    }

    const prompt = `Analiza este video corto como un coach de viralidad.${metrics}
Plataforma: ${input.platform}
Nicho: ${input.niche || "dedúcelo del video"}
Evalúa del 0 al 100: el gancho (primeros 3 segundos), el ritmo y edición, y el audio y texto en pantalla.
Da un score_viral global realista, una predicción de en qué segundo la gente dejaría de ver y por qué,
mejoras concretas, 3 ganchos alternativos, 4 técnicas de viralidad que este video en particular debería aplicar (y cómo), un caption listo para publicar, hashtags relevantes (sin #) y un CTA.`;
    const output = await generateJson(prompt, schemas.video, { uri: file.uri, mimeType: file.mimeType });
    const id = await save("video", `Video: ${input.title || input.niche || "sin título"}`, input, output);
    return NextResponse.json({ ...(output as object), _historyId: id });
  } catch (e) {
    return fail(e);
  } finally {
    if (fileName && keyConfigured()) ai().files.delete({ name: fileName }).catch(() => {});
  }
}
