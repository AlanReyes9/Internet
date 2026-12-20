import { connection, NextResponse } from "next/server";
import { keyConfigured, MODEL } from "@/lib/gemini";
import { dbConfigured } from "@/lib/db";

export async function GET() {
  await connection(); // leer variables de entorno en cada solicitud, no al compilar
  return NextResponse.json({ ok: true, model: MODEL, keyConfigured: keyConfigured(), dbConfigured: dbConfigured() });
}
