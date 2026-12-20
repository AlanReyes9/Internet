import { NextResponse } from "next/server";
import { friendly, HttpError } from "./gemini";

// Límite de uso por IP (mejor esfuerzo: en serverless cada instancia tiene su propia memoria).
const hits = new Map<string, number[]>();
const WINDOW_MS = 60_000;
const MAX_PER_WINDOW = Number(process.env.RATE_LIMIT_PER_MIN || 10);

export function ipOf(req: Request) {
  return (
    req.headers.get("x-real-ip") ||
    req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    "local"
  );
}

export function rateLimit(req: Request) {
  const ip = ipOf(req);
  const now = Date.now();
  const recent = (hits.get(ip) ?? []).filter((t) => now - t < WINDOW_MS);
  if (recent.length >= MAX_PER_WINDOW) {
    throw new HttpError(429, "Demasiadas solicitudes. Espera un minuto.");
  }
  recent.push(now);
  hits.set(ip, recent);
}

export function str(v: unknown, field: string, { required = true, max = 4000 } = {}) {
  const s = typeof v === "string" ? v.trim() : "";
  if (required && !s) throw new HttpError(400, `Falta el campo "${field}".`);
  if (s.length > max) throw new HttpError(400, `El campo "${field}" es demasiado largo (máx. ${max}).`);
  return s;
}

export async function body(req: Request): Promise<Record<string, unknown>> {
  try {
    const b = await req.json();
    if (b && typeof b === "object") return b;
  } catch {}
  throw new HttpError(400, "Cuerpo JSON inválido.");
}

export function fail(err: unknown) {
  const { status, error } = friendly(err);
  if (status >= 500) console.error(err);
  return NextResponse.json({ error }, { status });
}
