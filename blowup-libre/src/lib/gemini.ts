import { GoogleGenAI, createPartFromUri, type Part } from "@google/genai";

export const MODEL = process.env.GEMINI_MODEL || "gemini-2.5-flash";

export const SYSTEM = `Eres un coach experto en contenido de video corto (TikTok, Instagram Reels y YouTube Shorts).
Conoces cómo funcionan los algoritmos, la retención, los ganchos de los primeros 3 segundos, las tendencias y el copywriting para redes.
Respondes SIEMPRE en español latino, con consejos concretos, accionables y honestos (sin halagos vacíos).
Devuelves exclusivamente JSON válido que cumpla el esquema pedido.`;

let client: GoogleGenAI | null = null;
export function keyConfigured() {
  return Boolean(process.env.GEMINI_API_KEY);
}
export function ai() {
  if (!process.env.GEMINI_API_KEY) throw new HttpError(500, "Falta GEMINI_API_KEY en el servidor.");
  client ??= new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
  return client;
}

export class HttpError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

type Schema = Record<string, unknown>;
const S = { type: "string" } as const;
const N = { type: "integer", minimum: 0, maximum: 100 } as const;
const arr = (items: Schema) => ({ type: "array", items });
const obj = (properties: Record<string, Schema>) => ({
  type: "object",
  properties,
  required: Object.keys(properties),
});
const scored = obj({ score: N, feedback: S });

export const schemas = {
  video: obj({
    score_viral: N,
    resumen: S,
    gancho: scored,
    ritmo: scored,
    audio_y_texto: scored,
    retencion_prediccion: S,
    mejoras: arr(S),
    ganchos_alternativos: arr(S),
    tecnicas_para_viralizar: arr(obj({ tecnica: S, como_aplicarla: S })),
    caption: S,
    hashtags: arr(S),
    cta: S,
  }),
  tiktokVideo: obj({
    score_viral: N,
    veredicto: { type: "string", enum: ["viral", "por encima del promedio", "promedio", "por debajo del promedio"] },
    resumen: S,
    por_que_funciono_o_no: arr(S),
    portada: scored,
    titulo_y_caption: scored,
    duracion_y_formato: scored,
    retencion_estimada: S,
    mejoras: arr(S),
    como_rehacerlo: S,
    ganchos_alternativos: arr(S),
    tecnicas_para_viralizar: arr(obj({ tecnica: S, como_aplicarla: S })),
    caption: S,
    hashtags: arr(S),
    cta: S,
  }),
  ideas: obj({
    ideas: arr(
      obj({
        titulo: S,
        gancho: S,
        formato: S,
        por_que_funciona: S,
        dificultad: { type: "string", enum: ["fácil", "media", "difícil"] },
      }),
    ),
  }),
  script: obj({
    titulo: S,
    gancho: S,
    escenas: arr(obj({ tiempo: S, voz: S, visual: S })),
    cierre_cta: S,
    caption: S,
    hashtags: arr(S),
    notas_de_edicion: arr(S),
  }),
  profile: obj({
    puntuacion_perfil: N,
    resumen: S,
    puntuaciones: obj({
      bio_y_branding: N,
      ganchos: N,
      consistencia: N,
      engagement: N,
      claridad_de_nicho: N,
    }),
    metricas: obj({
      seguidores: S,
      engagement_estimado: S,
      frecuencia_de_publicacion: S,
      promedio_de_vistas: S,
      lectura: S,
    }),
    analisis_bio: S,
    analisis_visual: S,
    fortalezas: arr(S),
    oportunidades: arr(S),
    mejoras: arr(
      obj({
        area: S,
        problema: S,
        accion: S,
        prioridad: { type: "string", enum: ["alta", "media", "baja"] },
        impacto_esperado: S,
      }),
    ),
    tecnicas_para_viralizar: arr(obj({ tecnica: S, como_aplicarla: S, ejemplo: S })),
    bio_mejorada: S,
    bios_alternativas: arr(S),
    mejores_publicaciones: arr(obj({ publicacion: S, por_que_funciono: S })),
    publicaciones_debiles: arr(obj({ publicacion: S, que_fallo: S, como_rehacerla: S })),
    pilares_de_contenido: arr(obj({ pilar: S, descripcion: S })),
    patrones_detectados: arr(S),
    horarios_recomendados: S,
    plan_7_dias: arr(obj({ dia: S, idea: S, formato: S, gancho: S })),
  }),
} satisfies Record<string, Schema>;

export async function generateJson<T = unknown>(
  prompt: string,
  schema: Schema,
  file?: { uri: string; mimeType: string },
  extraParts: Part[] = [],
): Promise<T> {
  const media = file ? [createPartFromUri(file.uri, file.mimeType), ...extraParts] : extraParts;
  const contents = media.length ? [...media, prompt] : prompt;
  const res = await ai().models.generateContent({
    model: MODEL,
    contents,
    config: {
      systemInstruction: SYSTEM,
      responseMimeType: "application/json",
      responseJsonSchema: schema,
      temperature: 0.8,
    },
  });
  const text = res.text;
  if (!text) throw new HttpError(502, "El modelo no devolvió respuesta. Intenta de nuevo.");
  try {
    return JSON.parse(text) as T;
  } catch {
    throw new HttpError(502, "El modelo devolvió un JSON inválido. Intenta de nuevo.");
  }
}

/** Convierte cualquier error (incluidos los de Gemini) en un mensaje amigable en español. */
export function friendly(err: unknown): { status: number; error: string } {
  if (err instanceof HttpError) return { status: err.status, error: err.message };
  const raw = err instanceof Error ? err.message : String(err);
  let msg = raw;
  try {
    const start = raw.indexOf("{");
    if (start >= 0) {
      const parsed = JSON.parse(raw.slice(start));
      msg = parsed?.error?.message ?? msg;
    }
  } catch {}
  const status = (err as { status?: number })?.status;
  if (status === 429 || /quota|rate.?limit|RESOURCE_EXHAUSTED/i.test(raw)) {
    return {
      status: 429,
      error: "Se alcanzó el límite de la capa gratuita de Gemini. Espera un minuto y vuelve a intentar.",
    };
  }
  if (/API key not valid|API_KEY_INVALID/i.test(raw)) {
    return { status: 500, error: "La GEMINI_API_KEY del servidor no es válida." };
  }
  return { status: typeof status === "number" && status >= 400 ? status : 500, error: msg };
}

/** Espera a que Gemini termine de procesar un archivo subido (estado ACTIVE) y valida que sea video. */
export async function waitActiveVideo(name: string) {
  const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
  let file = await ai().files.get({ name });
  for (let i = 0; file.state === "PROCESSING" && i < 60; i++) {
    await sleep(2000);
    file = await ai().files.get({ name });
  }
  if (file.state !== "ACTIVE" || !file.uri || !file.mimeType) {
    throw new HttpError(422, "Gemini no pudo procesar el video. Prueba con otro archivo (MP4, MOV o WEBM).");
  }
  if (!file.mimeType.startsWith("video/")) throw new HttpError(400, "El archivo no es un video.");
  return { uri: file.uri, mimeType: file.mimeType };
}
