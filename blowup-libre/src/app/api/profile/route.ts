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
      handle: str(b.handle, "usuario", { required: false, max: 100 }),
      bio: str(b.bio, "bio", { required: false, max: 500 }),
      niche: str(b.niche, "nicho", { max: 200 }),
      posts: str(b.posts, "publicaciones", { max: 8000 }),
    };
    const prompt = `Analiza este perfil de creador de contenido corto.
Usuario: ${input.handle || "(sin usuario)"}
Bio actual: ${input.bio || "(vacía)"}
Nicho: ${input.niche}
Publicaciones recientes (pegadas por el usuario; pueden incluir títulos, captions, vistas y likes):
"""
${input.posts}
"""
Detecta patrones de lo que funciona y lo que no, propone pilares de contenido, una bio mejorada (máx. 150 caracteres) y un plan de 7 días.`;
    const output = await generateJson(prompt, schemas.profile);
    const id = await save("profile", `Perfil: ${input.handle || input.niche}`, input, output);
    return NextResponse.json({ ...(output as object), _historyId: id });
  } catch (e) {
    return fail(e);
  }
}
