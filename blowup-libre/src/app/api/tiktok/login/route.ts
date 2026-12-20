import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { randomBytes } from "node:crypto";
import { authorizeUrl, STATE, tiktokConfigured } from "@/lib/tiktok";

export async function GET(req: Request) {
  if (!tiktokConfigured()) {
    return NextResponse.redirect(new URL("/?tab=profile&tiktok=no-config", req.url));
  }
  const state = randomBytes(16).toString("hex");
  (await cookies()).set(STATE, state, {
    httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/", maxAge: 600,
  });
  return NextResponse.redirect(authorizeUrl(req, state));
}
