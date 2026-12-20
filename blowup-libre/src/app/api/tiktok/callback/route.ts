import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { exchangeCode, STATE } from "@/lib/tiktok";

export async function GET(req: Request) {
  const url = new URL(req.url);
  const back = (status: string) => NextResponse.redirect(new URL(`/?tab=profile&tiktok=${status}`, req.url));
  const jar = await cookies();
  const expected = jar.get(STATE)?.value;
  jar.delete(STATE);

  if (url.searchParams.get("error")) return back("denied");
  const code = url.searchParams.get("code");
  if (!code || !expected || url.searchParams.get("state") !== expected) return back("error");
  try {
    await exchangeCode(code, req);
    return back("ok");
  } catch (e) {
    console.error("TikTok callback", e);
    return back("error");
  }
}
