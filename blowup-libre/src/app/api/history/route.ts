import { NextResponse } from "next/server";
import { dbConfigured, list, remove } from "@/lib/db";
import { fail } from "@/lib/http";
import { HttpError } from "@/lib/gemini";

export async function GET() {
  try {
    if (!dbConfigured()) return NextResponse.json({ enabled: false, items: [] });
    return NextResponse.json({ enabled: true, items: await list() });
  } catch (e) {
    return fail(e);
  }
}

export async function DELETE(req: Request) {
  try {
    const id = new URL(req.url).searchParams.get("id") ?? "";
    if (!/^[0-9a-f-]{36}$/.test(id)) throw new HttpError(400, "id inválido.");
    await remove(id);
    return NextResponse.json({ ok: true });
  } catch (e) {
    return fail(e);
  }
}
