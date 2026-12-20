"use client";
import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import { Card } from "./ui";

export type TikTokUser = {
  username?: string; display_name?: string; avatar_url?: string; bio_description?: string; is_verified?: boolean;
  follower_count?: number; following_count?: number; likes_count?: number; video_count?: number;
};
export type TikTokVideo = {
  id: string; title?: string; video_description?: string; duration?: number; cover_image_url?: string; share_url?: string;
  create_time?: number; view_count?: number; like_count?: number; comment_count?: number; share_count?: number;
};
type Me = { configured: boolean; connected: boolean; user?: TikTokUser };
type Ctx = { me: Me | null; user: TikTokUser | null; logout: () => Promise<void> };

const TikTokContext = createContext<Ctx>({ me: null, user: null, logout: async () => {} });
export const useTikTok = () => useContext(TikTokContext);

/** Carga una sola vez el estado de la cuenta de TikTok y lo comparte entre pestañas. */
export function TikTokProvider({ children }: { children: ReactNode }) {
  const [me, setMe] = useState<Me | null>(null);
  useEffect(() => {
    let alive = true;
    fetch("/api/tiktok/me")
      .then((r) => r.json())
      .then((j: Me) => alive && setMe(j))
      .catch(() => alive && setMe({ configured: false, connected: false }));
    return () => { alive = false; };
  }, []);
  const logout = useCallback(async () => {
    await fetch("/api/tiktok/logout", { method: "POST" });
    setMe((m) => m && { ...m, connected: false, user: undefined });
  }, []);
  return (
    <TikTokContext.Provider value={{ me, user: me?.connected ? me.user ?? null : null, logout }}>
      {children}
    </TikTokContext.Provider>
  );
}

export const fmt = (n?: number) => (n == null ? "—" : Intl.NumberFormat("es-MX", { notation: "compact" }).format(n));

const NOTICES: Record<string, string> = {
  ok: "✅ Cuenta de TikTok conectada.",
  denied: "Cancelaste la autorización en TikTok.",
  error: "No se pudo conectar con TikTok. Intenta de nuevo.",
  "no-config": "El servidor aún no tiene configuradas las credenciales de TikTok (TIKTOK_CLIENT_KEY y TIKTOK_CLIENT_SECRET).",
};

export function TikTokLogo() {
  return (
    <svg viewBox="0 0 24 24" className="h-5 w-5" fill="currentColor" aria-hidden>
      <path d="M16.6 5.82A4.28 4.28 0 0 1 15.54 3h-3.09v12.4a2.59 2.59 0 1 1-2.59-2.59c.27 0 .53.04.77.12V9.77a5.7 5.7 0 0 0-.77-.05 5.68 5.68 0 1 0 5.68 5.68V9.01a7.35 7.35 0 0 0 4.29 1.37V7.3a4.3 4.3 0 0 1-3.23-1.48Z" />
    </svg>
  );
}

/** Tarjeta de conexión: botón para conectar o resumen de la cuenta conectada. */
export function TikTokConnect({ notice, pitch }: { notice?: string | null; pitch?: string }) {
  const { me, user: u, logout } = useTikTok();
  return (
    <Card className="border-zinc-700">
      {notice && NOTICES[notice] && <p className="mb-3 text-sm text-zinc-300">{NOTICES[notice]}</p>}
      {!me && <p className="text-sm text-zinc-400">Revisando conexión con TikTok…</p>}
      {me && !u && (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="font-semibold">Conecta tu TikTok</p>
            <p className="text-sm text-zinc-400">{pitch ?? "Leemos tu perfil, estadísticas y videos publicados para analizarlos con datos reales. Solo lectura."}</p>
          </div>
          <a href="/api/tiktok/login" className="inline-flex items-center gap-2 rounded-xl bg-black px-4 py-2.5 font-semibold text-white ring-1 ring-zinc-700 hover:bg-zinc-900">
            <TikTokLogo /> Conectar con TikTok
          </a>
        </div>
      )}
      {u && (
        <div className="flex flex-wrap items-center gap-4">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {u.avatar_url && <img src={u.avatar_url} alt="" className="h-14 w-14 rounded-full ring-2 ring-fuchsia-500" />}
          <div className="min-w-0 flex-1">
            <p className="font-bold">{u.display_name} {u.is_verified && "✔️"} <span className="font-normal text-zinc-400">@{u.username}</span></p>
            <p className="truncate text-sm text-zinc-400">{u.bio_description}</p>
            <div className="mt-1 flex gap-4 text-sm">
              <span><b>{fmt(u.follower_count)}</b> seguidores</span>
              <span><b>{fmt(u.likes_count)}</b> likes</span>
              <span><b>{fmt(u.video_count)}</b> videos</span>
            </div>
          </div>
          <button type="button" onClick={logout} className="text-xs text-zinc-500 hover:text-red-400">Desconectar</button>
        </div>
      )}
    </Card>
  );
}

/** Cuadrícula de videos publicados de la cuenta para elegir uno. */
export function TikTokVideoPicker({ selected, onSelect }: { selected?: string; onSelect: (v: TikTokVideo) => void }) {
  const [videos, setVideos] = useState<TikTokVideo[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [shown, setShown] = useState(15);
  useEffect(() => {
    let alive = true;
    fetch("/api/tiktok/videos")
      .then(async (r) => {
        const j = await r.json();
        if (!r.ok) throw new Error(j.error);
        if (alive) setVideos(j.videos);
      })
      .catch((e) => alive && setError(e instanceof Error ? e.message : String(e)));
    return () => { alive = false; };
  }, []);
  if (error) return <p className="text-sm text-red-300">{error}</p>;
  if (!videos) return <p className="text-sm text-zinc-400">Cargando tus videos…</p>;
  if (!videos.length) return <p className="text-sm text-zinc-400">No encontramos videos públicos en tu cuenta.</p>;
  return (
    <div className="grid gap-3">
    <div className="grid grid-cols-3 gap-2 sm:grid-cols-4 md:grid-cols-5">
      {videos.slice(0, shown).map((v) => (
        <button
          key={v.id}
          type="button"
          onClick={() => onSelect(v)}
          className={`group relative aspect-[9/16] overflow-hidden rounded-xl bg-zinc-900 text-left ring-2 transition ${selected === v.id ? "ring-4 ring-fuchsia-500 ring-offset-2 ring-offset-zinc-950" : "ring-transparent hover:ring-zinc-600"}`}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {v.cover_image_url && <img src={v.cover_image_url} alt="" className="absolute inset-0 h-full w-full object-cover" loading="lazy" />}
          <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/90 to-transparent p-2">
            <p className="line-clamp-2 text-[11px] leading-tight text-zinc-200">{v.title || v.video_description}</p>
            <p className="mt-1 text-xs font-bold text-white">▶ {fmt(v.view_count)}</p>
          </div>
          {selected === v.id && <span className="absolute right-1.5 top-1.5 rounded-full bg-fuchsia-500 px-2 py-0.5 text-[10px] font-bold text-white">Elegido</span>}
        </button>
      ))}
    </div>
    {shown < videos.length && (
      <button type="button" onClick={() => setShown((n) => n + 15)} className="justify-self-center rounded-full bg-zinc-900 px-4 py-2 text-sm text-zinc-300 hover:bg-zinc-800">
        Ver más videos ({videos.length - shown})
      </button>
    )}
    </div>
  );
}
