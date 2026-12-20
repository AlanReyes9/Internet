"use client";
import { useEffect, useState } from "react";
import { Card } from "./ui";

export type TikTokUser = {
  username?: string; display_name?: string; avatar_url?: string; bio_description?: string; is_verified?: boolean;
  follower_count?: number; following_count?: number; likes_count?: number; video_count?: number;
};
type Me = { configured: boolean; connected: boolean; user?: TikTokUser; error?: string };

const fmt = (n?: number) => (n == null ? "—" : Intl.NumberFormat("es-MX", { notation: "compact" }).format(n));

const NOTICES: Record<string, string> = {
  ok: "✅ Cuenta de TikTok conectada.",
  denied: "Cancelaste la autorización en TikTok.",
  error: "No se pudo conectar con TikTok. Intenta de nuevo.",
  "no-config": "El servidor aún no tiene configuradas las credenciales de TikTok (TIKTOK_CLIENT_KEY y TIKTOK_CLIENT_SECRET).",
};

function TikTokLogo() {
  return (
    <svg viewBox="0 0 24 24" className="h-5 w-5" fill="currentColor" aria-hidden>
      <path d="M16.6 5.82A4.28 4.28 0 0 1 15.54 3h-3.09v12.4a2.59 2.59 0 1 1-2.59-2.59c.27 0 .53.04.77.12V9.77a5.7 5.7 0 0 0-.77-.05 5.68 5.68 0 1 0 5.68 5.68V9.01a7.35 7.35 0 0 0 4.29 1.37V7.3a4.3 4.3 0 0 1-3.23-1.48Z" />
    </svg>
  );
}

/** Tarjeta para conectar la cuenta de TikTok. Llama onChange con el usuario conectado (o null). */
export function TikTokConnect({ notice, onChange }: { notice?: string | null; onChange: (u: TikTokUser | null) => void }) {
  const [me, setMe] = useState<Me | null>(null);

  useEffect(() => {
    let alive = true;
    fetch("/api/tiktok/me")
      .then((r) => r.json())
      .then((j: Me) => {
        if (!alive) return;
        setMe(j);
        onChange(j.connected ? j.user ?? null : null);
      })
      .catch(() => alive && setMe({ configured: false, connected: false }));
    return () => { alive = false; };
  }, [onChange]);

  async function logout() {
    await fetch("/api/tiktok/logout", { method: "POST" });
    setMe((m) => m && { ...m, connected: false, user: undefined });
    onChange(null);
  }

  const u = me?.user;
  return (
    <Card className="border-zinc-700">
      {notice && NOTICES[notice] && <p className="mb-3 text-sm text-zinc-300">{NOTICES[notice]}</p>}
      {!me && <p className="text-sm text-zinc-400">Revisando conexión con TikTok…</p>}
      {me && !me.connected && (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="font-semibold">Conecta tu TikTok</p>
            <p className="text-sm text-zinc-400">Leemos tu perfil, estadísticas y últimos videos con sus vistas para un análisis con datos reales. Solo lectura.</p>
          </div>
          <a href="/api/tiktok/login" className="inline-flex items-center gap-2 rounded-xl bg-black px-4 py-2.5 font-semibold text-white ring-1 ring-zinc-700 hover:bg-zinc-900">
            <TikTokLogo /> Conectar con TikTok
          </a>
        </div>
      )}
      {me?.connected && u && (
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
