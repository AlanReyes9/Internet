import { NextResponse } from "next/server";
import { createPartFromBase64 } from "@google/genai";
import { generateJson, HttpError, schemas } from "@/lib/gemini";
import { body, fail, rateLimit, str } from "@/lib/http";
import { save } from "@/lib/db";
import { compareToAccount, covers, getVideos, queryVideos, session } from "@/lib/tiktok";

export const maxDuration = 120;

/** Analiza un video ya publicado usando sus métricas reales, su portada y su texto. */
export async function POST(req: Request) {
  try {
    rateLimit(req);
    const b = await body(req);
    const id = str(b.id, "id", { max: 40 });
    if (!/^\d+$/.test(id)) throw new HttpError(400, "id de video inválido.");
    const s = await session();
    if (!s) throw new HttpError(401, "Tu sesión de TikTok expiró. Vuelve a conectar tu cuenta.");

    const [[video], all] = await Promise.all([queryVideos(s, [id]), getVideos(s, 40)]);
    if (!video) throw new HttpError(404, "No encontré ese video en tu cuenta.");
    const [cover] = await covers([video], 1);

    const prompt = `Analiza este video de TikTok YA PUBLICADO como coach de viralidad. No puedes ver el video completo:
tienes sus métricas reales, su portada (adjunta si está disponible), su texto y la comparación con el resto de la cuenta.
${compareToAccount(video, all)}

Instrucciones:
- Decide el veredicto comparando con la mediana de la cuenta (≥3x = viral, >1.3x = por encima, 0.7–1.3x = promedio, <0.7x = por debajo).
- Explica con datos por qué funcionó o no (vistas vs. mediana, engagement vs. promedio, duración, horario, texto, portada) y deduce el nicho de la cuenta.
- Evalúa de 0 a 100 la portada (primer frame), el título/caption y la duración/formato.
- Estima la retención según duración y engagement y di en qué parte probablemente se pierde la gente.
- Da mejoras concretas, cómo rehacerlo para que rinda más, 3 ganchos alternativos, 4 técnicas de viralidad aplicadas a este video, un caption mejorado, hashtags (sin #) y un CTA.`;

    const parts = cover ? [createPartFromBase64(cover.data, cover.mimeType)] : [];
    const output = await generateJson(prompt, schemas.tiktokVideo, undefined, parts);
    const title = (video.title || video.video_description || id).slice(0, 80);
    const input = { id, title, view_count: video.view_count, share_url: video.share_url };
    const historyId = await save("tiktok_video", `TikTok: ${title}`, input, output);
    return NextResponse.json({ ...(output as object), _historyId: historyId, _video: video });
  } catch (e) {
    return fail(e);
  }
}
