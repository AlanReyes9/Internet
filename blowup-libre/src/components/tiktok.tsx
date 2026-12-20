"use client";
import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import { Panel } from "./ui";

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
  ok: "Cuenta de TikTok conectada.",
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

/** Estado compacto de la cuenta para la barra lateral / encabezado. */
export function TikTokStatus({ compact }: { compact?: boolean }) {
  const { me, user } = useTikTok();
  if (!me) return null;
  if (!user) {
    return (
      <a href="/api/tiktok/login" className={`inline-flex items-center gap-2 rounded-lg bg-ink font-semibold text-white hover:bg-black ${compact ? "px-3 py-1.5 text-sm" : "px-3 py-2.5"}`}>
        <TikTokLogo /> {compact ? "Conectar" : "Conectar TikTok"}
      </a>
    );
  }
  return (
    <div className="flex items-center gap-2.5 rounded-lg px-2 py-1.5">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {user.avatar_url ? <img src={user.avatar_url} alt="" className="h-8 w-8 rounded-full" /> : <span className="h-8 w-8 rounded-full bg-rule" />}
      {!compact && (
        <div className="min-w-0 leading-tight">
          <p className="truncate text-sm font-semibold">@{user.username}</p>
          <p className="text-xs text-good">Conectado</p>
        </div>
      )}
    </div>
  );
}

/** Bloque de conexión dentro de una herramienta: invitación a conectar o resumen de la cuenta. */
export function TikTokConnect({ notice, pitch }: { notice?: string | null; pitch?: string }) {
  const { me, user: u, logout } = useTikTok();
  const msg = notice ? NOTICES[notice] : null;
  return (
    <div className="grid gap-3">
      {msg && <p role="status" className={`rounded-lg px-4 py-3 text-sm ${notice === "ok" ? "bg-good/10 text-good" : "bg-rec/5 text-ink"}`}>{msg}</p>}
      {!me && <div className="h-[5.5rem] animate-pulse rounded-2xl bg-rule/60" aria-label="Revisando conexión con TikTok" />}
      {me && !u && (
        <Panel className="flex flex-wrap items-center justify-between gap-4">
          <div className="max-w-md">
            <p className="font-bold">Conecta tu cuenta de TikTok</p>
            <p className="text-graphite">{pitch ?? "Leemos tu perfil, estadísticas y videos publicados. Solo lectura: nunca publicamos nada."}</p>
          </div>
          <a href="/api/tiktok/login" className="inline-flex items-center gap-2 rounded-lg bg-ink px-4 py-3 font-semibold text-white transition-colors hover:bg-black">
            <TikTokLogo /> Conectar con TikTok
          </a>
        </Panel>
      )}
      {u && (
        <Panel className="flex flex-wrap items-center gap-5">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {u.avatar_url && <img src={u.avatar_url} alt="" className="h-16 w-16 rounded-full" />}
          <div className="min-w-[9rem] flex-1">
            <p className="text-lg font-bold">{u.display_name}{u.is_verified && <span className="ml-1 text-signal" title="Verificado">✓</span>}</p>
            <p className="text-graphite">@{u.username}</p>
          </div>
          <dl className="flex w-full gap-6 sm:w-auto">
            {([["Seguidores", u.follower_count], ["Likes", u.likes_count], ["Videos", u.video_count]] as const).map(([k, v]) => (
              <div key={k}>
                <dd className="figure text-2xl">{fmt(v)}</dd>
                <dt className="text-xs text-graphite">{k}</dt>
              </div>
            ))}
          </dl>
          <button type="button" onClick={logout} className="text-sm text-graphite underline hover:text-rec sm:ml-0">Desconectar</button>
        </Panel>
      )}
    </div>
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
  if (error) return <p role="alert" className="text-sm text-rec">{error}</p>;
  if (!videos) return (
    <div className="grid grid-cols-3 gap-2 sm:grid-cols-4 md:grid-cols-5" aria-label="Cargando tus videos">
      {Array.from({ length: 10 }, (_, i) => <div key={i} className="aspect-[9/16] animate-pulse rounded-xl bg-rule/60" />)}
    </div>
  );
  if (!videos.length) return <p className="text-graphite">Tu cuenta aún no tiene videos públicos. Publica uno o sube un archivo abajo.</p>;
  return (
    <div className="grid gap-3">
    <div className="grid grid-cols-3 gap-2 sm:grid-cols-4 md:grid-cols-5">
      {videos.slice(0, shown).map((v) => (
        <button
          key={v.id}
          type="button"
          onClick={() => onSelect(v)}
          className={`group relative aspect-[9/16] overflow-hidden rounded-xl bg-ink text-left outline-none ring-offset-2 ring-offset-surface transition focus-visible:ring-2 focus-visible:ring-rec ${selected === v.id ? "ring-[3px] ring-rec" : "hover:opacity-90"}`}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {v.cover_image_url && <img src={v.cover_image_url} alt="" className="absolute inset-0 h-full w-full object-cover" loading="lazy" />}
          <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/85 to-transparent p-2 pt-8">
            <p className="line-clamp-2 text-[11px] leading-tight text-white/85">{v.title || v.video_description}</p>
            <p className="figure mt-1 flex items-center gap-1 text-sm text-white"><svg viewBox="0 0 24 24" className="h-3 w-3" fill="currentColor" aria-hidden><path d="M7 4v16l13-8z" /></svg>{fmt(v.view_count)}</p>
          </div>
          {selected === v.id && <span className="absolute left-1.5 top-1.5 flex items-center gap-1 rounded-full bg-rec px-2 py-0.5 text-[10px] font-bold text-white"><span className="rec-dot h-1.5 w-1.5 rounded-full bg-white" />Elegido</span>}
        </button>
      ))}
    </div>
    {shown < videos.length && (
      <button type="button" onClick={() => setShown((n) => n + 15)} className="justify-self-center rounded-lg border border-rule px-4 py-2 text-sm font-semibold text-graphite hover:border-ink hover:text-ink">
        Ver más videos ({videos.length - shown})
      </button>
    )}
    </div>
  );
}
