import { NextResponse } from "next/server";
import { generateJson, schemas } from "@/lib/gemini";
import { body, fail, rateLimit, str } from "@/lib/http";
import { save } from "@/lib/db";

export const maxDuration = 60;

export async function POST(req: Request) {
  try {
    rateLimit(req);
    const b = await body(req);
    const input = {
      idea: str(b.idea, "idea", { max: 1000 }),
      niche: str(b.niche, "nicho", { required: false, max: 200 }),
      duration: str(b.duration, "duración", { required: false, max: 20 }) || "30",
      tone: str(b.tone, "tono", { required: false, max: 60 }) || "cercano y enérgico",
      platform: str(b.platform, "plataforma", { required: false, max: 40 }) || "TikTok",
    };
    const prompt = `Escribe un guion completo para un video corto.
Idea: ${input.idea}
Nicho: ${input.niche || "general"}
Duración objetivo: ${input.duration} segundos
Tono: ${input.tone}
Plataforma: ${input.platform}
Divide el video en escenas con marca de tiempo (ej. "0-3s"), lo que se dice en voz y lo que se ve en pantalla (incluye texto en pantalla). El gancho debe atrapar en menos de 3 segundos.`;
    const output = await generateJson(prompt, schemas.script);
    const id = await save("script", `Guion: ${input.idea}`, input, output);
    return NextResponse.json({ ...(output as object), _historyId: id });
  } catch (e) {
    return fail(e);
  }
}
