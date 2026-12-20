import { cookies } from "next/headers";
import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";
import { HttpError } from "./gemini";

// TikTok Login Kit (web) + Display API. Docs: https://developers.tiktok.com/doc/login-kit-web
const AUTH_URL = "https://www.tiktok.com/v2/auth/authorize/";
const API = "https://open.tiktokapis.com/v2";
export const SCOPES = "user.info.basic,user.info.profile,user.info.stats,video.list";
const SESSION = "bul_tiktok";
export const STATE = "bul_tiktok_state";

export const tiktokConfigured = () => Boolean(process.env.TIKTOK_CLIENT_KEY && process.env.TIKTOK_CLIENT_SECRET);

export function redirectUri(req: Request) {
  if (process.env.TIKTOK_REDIRECT_URI) return process.env.TIKTOK_REDIRECT_URI;
  const u = new URL(req.url);
  return `${u.protocol}//${u.host}/api/tiktok/callback`;
}

export function authorizeUrl(req: Request, state: string) {
  const url = new URL(AUTH_URL);
  url.searchParams.set("client_key", process.env.TIKTOK_CLIENT_KEY!);
  url.searchParams.set("scope", SCOPES);
  url.searchParams.set("response_type", "code");
  url.searchParams.set("redirect_uri", redirectUri(req));
  url.searchParams.set("state", state);
  return url.toString();
}

// ---- Sesión cifrada en cookie (AES-256-GCM): los tokens nunca llegan al JavaScript del navegador.
type Session = { access: string; refresh: string; exp: number; refreshExp: number; openId: string };

const key = () => createHash("sha256").update(`bul:${process.env.TIKTOK_CLIENT_SECRET}`).digest();

function seal(s: Session) {
  const iv = randomBytes(12);
  const c = createCipheriv("aes-256-gcm", key(), iv);
  const data = Buffer.concat([c.update(JSON.stringify(s), "utf8"), c.final()]);
  return Buffer.concat([iv, c.getAuthTag(), data]).toString("base64url");
}

function unseal(v: string): Session | null {
  try {
    const buf = Buffer.from(v, "base64url");
    const d = createDecipheriv("aes-256-gcm", key(), buf.subarray(0, 12));
    d.setAuthTag(buf.subarray(12, 28));
    return JSON.parse(Buffer.concat([d.update(buf.subarray(28)), d.final()]).toString("utf8"));
  } catch {
    return null;
  }
}

async function store(s: Session) {
  (await cookies()).set(SESSION, seal(s), {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: Math.max(60, Math.floor((s.refreshExp - Date.now()) / 1000)),
  });
}

export async function clearSession() {
  const jar = await cookies();
  const s = jar.get(SESSION)?.value;
  jar.delete(SESSION);
  const sess = s ? unseal(s) : null;
  if (sess) {
    await fetch(`${API}/oauth/revoke/`, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        client_key: process.env.TIKTOK_CLIENT_KEY!,
        client_secret: process.env.TIKTOK_CLIENT_SECRET!,
        token: sess.access,
      }),
    }).catch(() => {});
  }
}

type TokenResponse = {
  access_token?: string; refresh_token?: string; expires_in?: number; refresh_expires_in?: number;
  open_id?: string; error?: string; error_description?: string;
};

async function tokenRequest(params: Record<string, string>) {
  const res = await fetch(`${API}/oauth/token/`, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded", "Cache-Control": "no-cache" },
    body: new URLSearchParams({
      client_key: process.env.TIKTOK_CLIENT_KEY!,
      client_secret: process.env.TIKTOK_CLIENT_SECRET!,
      ...params,
    }),
  });
  const t = (await res.json().catch(() => ({}))) as TokenResponse;
  if (!res.ok || t.error || !t.access_token || !t.refresh_token) {
    throw new HttpError(401, `TikTok rechazó la autorización: ${t.error_description || t.error || res.status}`);
  }
  const now = Date.now();
  const s: Session = {
    access: t.access_token,
    refresh: t.refresh_token,
    exp: now + (t.expires_in ?? 86400) * 1000,
    refreshExp: now + (t.refresh_expires_in ?? 15552000) * 1000,
    openId: t.open_id ?? "",
  };
  await store(s);
  return s;
}

export const exchangeCode = (code: string, req: Request) =>
  tokenRequest({ code, grant_type: "authorization_code", redirect_uri: redirectUri(req) });

/** Sesión vigente (refresca el token si expiró). null si no hay cuenta conectada. */
export async function session(): Promise<Session | null> {
  if (!tiktokConfigured()) return null;
  const raw = (await cookies()).get(SESSION)?.value;
  const s = raw ? unseal(raw) : null;
  if (!s || s.refreshExp < Date.now()) return null;
  if (s.exp - 60_000 > Date.now()) return s;
  try {
    return await tokenRequest({ grant_type: "refresh_token", refresh_token: s.refresh });
  } catch {
    return null;
  }
}

// ---- Display API
export type TikTokUser = {
  open_id: string; username?: string; display_name?: string; avatar_url?: string; bio_description?: string;
  profile_deep_link?: string; is_verified?: boolean; follower_count?: number; following_count?: number;
  likes_count?: number; video_count?: number;
};
export type TikTokVideo = {
  id: string; title?: string; video_description?: string; duration?: number; cover_image_url?: string;
  share_url?: string; create_time?: number; view_count?: number; like_count?: number; comment_count?: number; share_count?: number;
};

async function api<T>(s: Session, path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${API}${path}`, {
    ...init,
    headers: { Authorization: `Bearer ${s.access}`, "Content-Type": "application/json", ...init?.headers },
    cache: "no-store",
  });
  const j = await res.json().catch(() => ({}));
  if (!res.ok || (j.error?.code && j.error.code !== "ok")) {
    throw new HttpError(res.status === 401 ? 401 : 502, `TikTok: ${j.error?.message || j.error?.code || res.status}`);
  }
  return j.data as T;
}

const USER_FIELDS =
  "open_id,avatar_url,display_name,bio_description,profile_deep_link,is_verified,username,follower_count,following_count,likes_count,video_count";
const VIDEO_FIELDS =
  "id,title,video_description,duration,cover_image_url,share_url,create_time,view_count,like_count,comment_count,share_count";

export async function getUser(s: Session) {
  const d = await api<{ user: TikTokUser }>(s, `/user/info/?fields=${USER_FIELDS}`);
  return d.user;
}

export async function getVideos(s: Session, max = 40) {
  const out: TikTokVideo[] = [];
  let cursor: number | undefined;
  while (out.length < max) {
    const d = await api<{ videos: TikTokVideo[]; cursor: number; has_more: boolean }>(s, `/video/list/?fields=${VIDEO_FIELDS}`, {
      method: "POST",
      body: JSON.stringify({ max_count: 20, ...(cursor ? { cursor } : {}) }),
    });
    out.push(...(d.videos ?? []));
    if (!d.has_more) break;
    cursor = d.cursor;
  }
  return out.slice(0, max);
}

/** Texto con los datos reales de la cuenta para el prompt de Gemini. */
export function describe(u: TikTokUser, videos: TikTokVideo[]) {
  const lines = videos.map((v, i) => {
    const date = v.create_time ? new Date(v.create_time * 1000).toISOString().slice(0, 16).replace("T", " ") : "?";
    const er = v.view_count ? (((v.like_count ?? 0) + (v.comment_count ?? 0) + (v.share_count ?? 0)) / v.view_count * 100).toFixed(1) : "?";
    const text = (v.title || v.video_description || "(sin texto)").replace(/\s+/g, " ").slice(0, 160);
    return `${i + 1}. "${text}" · ${date} UTC · ${v.duration ?? "?"} s · ${v.view_count ?? "?"} vistas · ${v.like_count ?? "?"} likes · ${v.comment_count ?? "?"} comentarios · ${v.share_count ?? "?"} compartidos · ER ${er}%`;
  });
  return `DATOS REALES DE LA CUENTA DE TIKTOK (API oficial, cuenta conectada por el usuario):
Usuario: @${u.username ?? "?"} (${u.display_name ?? ""})${u.is_verified ? " · verificado" : ""}
Bio: ${u.bio_description || "(vacía)"}
Seguidores: ${u.follower_count ?? "?"} · Seguidos: ${u.following_count ?? "?"} · Likes totales: ${u.likes_count ?? "?"} · Videos: ${u.video_count ?? "?"}
Últimos ${videos.length} videos (más reciente primero; ER = (likes+comentarios+compartidos)/vistas):
${lines.join("\n")}`;
}

/** Descarga algunas portadas (las de más vistas) como imágenes en base64 para que Gemini vea la estética. */
export async function covers(videos: TikTokVideo[], n = 6) {
  const top = [...videos].filter((v) => v.cover_image_url).sort((a, b) => (b.view_count ?? 0) - (a.view_count ?? 0)).slice(0, n);
  const res = await Promise.all(
    top.map(async (v) => {
      try {
        const r = await fetch(v.cover_image_url!, { signal: AbortSignal.timeout(5000) });
        const type = r.headers.get("content-type") ?? "";
        if (!r.ok || !/^image\/(jpeg|png|webp)/.test(type)) return null;
        const buf = Buffer.from(await r.arrayBuffer());
        if (buf.length > 1_500_000) return null;
        return { data: buf.toString("base64"), mimeType: type.split(";")[0], title: v.title || v.video_description || v.id };
      } catch {
        return null;
      }
    }),
  );
  return res.filter((x): x is NonNullable<typeof x> => x !== null);
}

/** Detalle de videos propios por id (verifica que sean del usuario). */
export async function queryVideos(s: Session, ids: string[]) {
  const d = await api<{ videos: TikTokVideo[] }>(s, `/video/query/?fields=${VIDEO_FIELDS}`, {
    method: "POST",
    body: JSON.stringify({ filters: { video_ids: ids.slice(0, 20) } }),
  });
  return d.videos ?? [];
}

const median = (xs: number[]) => {
  if (!xs.length) return 0;
  const a = [...xs].sort((x, y) => x - y);
  const m = Math.floor(a.length / 2);
  return a.length % 2 ? a[m] : (a[m - 1] + a[m]) / 2;
};
const engagement = (v: TikTokVideo) =>
  v.view_count ? ((v.like_count ?? 0) + (v.comment_count ?? 0) + (v.share_count ?? 0)) / v.view_count : 0;

/** Compara un video con el resto de la cuenta (texto para el prompt). */
export function compareToAccount(v: TikTokVideo, all: TikTokVideo[]) {
  const others = all.filter((x) => x.id !== v.id && x.view_count != null);
  const views = others.map((x) => x.view_count ?? 0);
  const med = median(views);
  const avgEr = others.length ? others.reduce((a, x) => a + engagement(x), 0) / others.length : 0;
  const rank = [...all].sort((a, b) => (b.view_count ?? 0) - (a.view_count ?? 0)).findIndex((x) => x.id === v.id) + 1;
  const pct = (n: number) => (n * 100).toFixed(1) + "%";
  const ratio = med ? ((v.view_count ?? 0) / med).toFixed(2) : "?";
  return `VIDEO ELEGIDO (datos reales de la API de TikTok):
Texto/título: "${(v.title || v.video_description || "(sin texto)").replace(/\s+/g, " ")}"
Publicado: ${v.create_time ? new Date(v.create_time * 1000).toISOString().slice(0, 16).replace("T", " ") + " UTC" : "?"} · Duración: ${v.duration ?? "?"} s
Vistas: ${v.view_count ?? "?"} · Likes: ${v.like_count ?? "?"} · Comentarios: ${v.comment_count ?? "?"} · Compartidos: ${v.share_count ?? "?"}
Engagement (likes+comentarios+compartidos)/vistas: ${pct(engagement(v))}
COMPARACIÓN CON LA CUENTA (${others.length} videos recientes):
Mediana de vistas de la cuenta: ${Math.round(med)} → este video tiene ${ratio}x la mediana. Puesto #${rank} de ${all.length} por vistas.
Engagement promedio de la cuenta: ${pct(avgEr)}
Top 5 videos de la cuenta por vistas: ${[...others].sort((a, b) => (b.view_count ?? 0) - (a.view_count ?? 0)).slice(0, 5).map((x) => `"${(x.title || x.video_description || x.id).slice(0, 60)}" (${x.view_count} vistas, ${x.duration}s)`).join("; ")}`;
}
