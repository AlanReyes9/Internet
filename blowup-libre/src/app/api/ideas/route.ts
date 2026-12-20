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
      niche: str(b.niche, "nicho", { max: 200 }),
      audience: str(b.audience, "audiencia", { required: false, max: 300 }),
      platform: str(b.platform, "plataforma", { required: false, max: 40 }) || "TikTok",
      goal: str(b.goal, "objetivo", { required: false, max: 200 }) || "crecer seguidores",
    };
    const prompt = `Genera 8 ideas de videos cortos con alto potencial viral.
Nicho: ${input.niche}
Audiencia: ${input.audience || "no especificada"}
Plataforma: ${input.platform}
Objetivo: ${input.goal}
Cada idea debe tener un gancho escrito tal como se diría en los primeros 3 segundos, un formato concreto (tutorial, storytime, POV, antes/después, lista, reacción, etc.) y por qué funciona en el algoritmo.`;
    const output = await generateJson(prompt, schemas.ideas);
    const id = await save("ideas", `Ideas: ${input.niche}`, input, output);
    return NextResponse.json({ ...(output as object), _historyId: id });
  } catch (e) {
    return fail(e);
  }
}
