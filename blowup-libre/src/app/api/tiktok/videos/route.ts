import { connection, NextResponse } from "next/server";
import { fail } from "@/lib/http";
import { HttpError } from "@/lib/gemini";
import { getVideos, session } from "@/lib/tiktok";

/** Videos publicados de la cuenta conectada (para elegir cuál analizar). */
export async function GET() {
  await connection();
  try {
    const s = await session();
    if (!s) throw new HttpError(401, "Conecta tu cuenta de TikTok.");
    const videos = await getVideos(s, 60);
    return NextResponse.json({ videos });
  } catch (e) {
    return fail(e);
  }
}
