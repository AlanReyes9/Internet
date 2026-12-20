import { connection, NextResponse } from "next/server";
import { fail } from "@/lib/http";
import { getUser, session, tiktokConfigured } from "@/lib/tiktok";

export async function GET() {
  await connection();
  try {
    if (!tiktokConfigured()) return NextResponse.json({ configured: false, connected: false });
    const s = await session();
    if (!s) return NextResponse.json({ configured: true, connected: false });
    return NextResponse.json({ configured: true, connected: true, user: await getUser(s) });
  } catch (e) {
    return fail(e);
  }
}
