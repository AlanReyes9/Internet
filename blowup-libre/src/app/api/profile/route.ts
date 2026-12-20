import { NextResponse } from "next/server";
import { createPartFromBase64 } from "@google/genai";
import { generateJson, HttpError, schemas } from "@/lib/gemini";
import { body, fail, rateLimit, str } from "@/lib/http";
import { save } from "@/lib/db";
import { youtubeConfigured, youtubeProfile } from "@/lib/youtube";

export const maxDuration = 120;

const MAX_IMAGES = 8;

export async function POST(req: Request) {
  try {
    rateLimit(req);
    const b = await body(req);
    const input = {
      handle: str(b.handle, "usuario", { required: false, max: 200 }),
      platform: str(b.platform, "plataforma", { required: false, max: 40 }) || "TikTok",
      bio: str(b.bio, "bio", { required: false, max: 500 }),
      niche: str(b.niche, "nicho", { max: 200 }),
      goal: str(b.goal, "objetivo", { required: false, max: 200 }),
      followers: str(b.followers, "seguidores", { required: false, max: 30 }),
      following: str(b.following, "seguidos", { required: false, max: 30 }),
      likes: str(b.likes, "likes", { required: false, max: 30 }),
      posts: str(b.posts, "publicaciones", { required: false, max: 12000 }),
    };

    // Capturas de pantalla del perfil (comprimidas en el navegador).
    const raw = Array.isArray(b.images) ? b.images.slice(0, MAX_IMAGES) : [];
    const images = raw.map((img) => {
      const m = typeof img === "string" ? /^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/.exec(img) : null;
      if (!m) throw new HttpError(400, "Imagen inválida.");
      return createPartFromBase64(m[2], m[1]);
    });

    let youtube: string | null = null;
    if (/youtube/i.test(input.platform) && input.handle && youtubeConfigured()) {
      youtube = await youtubeProfile(input.handle).catch((e) => {
        console.error("YouTube API", e);
        return null;
      });
    }

    if (!input.posts && !images.length && !youtube) {
      throw new HttpError(400, "Agrega capturas de tu perfil o pega tus publicaciones para poder analizarlo.");
    }

    const prompt = `Haz una AUDITORÍA COMPLETA de este perfil de creador de contenido corto y entrega mejoras concretas.
Plataforma: ${input.platform}
Usuario: ${input.handle || "(no indicado)"}
Nicho: ${input.niche}
Objetivo: ${input.goal || "crecer y conseguir más vistas"}
Bio actual: ${input.bio || "(ver capturas o vacía)"}
Seguidores: ${input.followers || "?"} · Seguidos: ${input.following || "?"} · Likes totales: ${input.likes || "?"}
${youtube ? `\n${youtube}\n` : ""}
${input.posts ? `Publicaciones pegadas por el usuario (títulos, captions, vistas, likes…):\n"""\n${input.posts}\n"""` : ""}
${images.length ? `Se adjuntan ${images.length} captura(s) de pantalla del perfil (bio, foto, cuadrícula de videos con sus vistas, estadísticas). Léelas con cuidado: extrae números de vistas, títulos de portadas, estilo visual y consistencia.` : ""}

Instrucciones:
- Usa solo datos que veas; si estimas algo (engagement, promedio de vistas) dilo. Si falta un dato pon "sin datos".
- engagement_estimado: (likes+comentarios)/vistas o likes/seguidores, indicando cuál usaste.
- Evalúa de 0 a 100 la bio y branding (foto, nombre, propuesta de valor, link), los ganchos/portadas, la consistencia (frecuencia, formato, estética), el engagement y la claridad de nicho.
- "mejoras": de 8 a 12 acciones concretas ordenadas por prioridad (alta primero), cada una con el problema detectado, la acción exacta a hacer y el impacto esperado. Nada genérico: cita publicaciones o datos del perfil.
- "tecnicas_para_viralizar": de 6 a 8 técnicas probadas de viralidad (ganchos de patrón interrumpido, loops, bucle de retención, texto en pantalla, tendencias/sonidos, series, controversia sana, CTA de comentarios, colaboraciones, etc.) elegidas para ESTE perfil, cada una con cómo aplicarla aquí y un ejemplo listo para grabar en su nicho.
- Identifica las mejores y peores publicaciones y explica cómo rehacer las débiles.
- Propón una bio mejorada (máx. 150 caracteres) y 2 alternativas, pilares de contenido, horarios recomendados y un plan de 7 días con gancho para cada día.`;

    const output = await generateJson(prompt, schemas.profile, undefined, images);
    const id = await save("profile", `Perfil: ${input.handle || input.niche}`, { ...input, images: images.length }, output);
    return NextResponse.json({ ...(output as object), _historyId: id, _youtube: Boolean(youtube) });
  } catch (e) {
    return fail(e);
  }
}
