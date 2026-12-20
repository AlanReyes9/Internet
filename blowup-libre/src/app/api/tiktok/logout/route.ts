import { NextResponse } from "next/server";
import { clearSession } from "@/lib/tiktok";

export async function POST() {
  await clearSession();
  return NextResponse.json({ ok: true });
}
