"use client";
import { useEffect, useState, type ReactNode } from "react";
import Image from "next/image";
import { fmt, loadVideos, TikTokLogo, useTikTok, type TikTokVideo } from "./tiktok";
import { CountUp, Skeleton, tone } from "./ui";

export type Go = (tab: "video" | "profile" | "ideas" | "script" | "chat" | "history") => void;

const PATHS = {
  users: "M16 20v-1a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v1M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8Zm13 9v-1a4 4 0 0 0-3-3.9M16 3.1a4 4 0 0 1 0 7.8",
  heart: "M12 20s-7-4.4-9.2-8.6C1.3 8.4 3 5 6.3 5c2 0 3.2 1 3.9 2.1h3.6C14.5 6 15.7 5 17.7 5 21 5 22.7 8.4 21.2 11.4 19 15.6 12 20 12 20Z",
  eye: "M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12Zm10 3a3 3 0 1 0 0-6 3 3 0 0 0 0 6Z",
  bolt: "M13 2 4 14h7l-1 8 9-12h-7l1-8Z",
  video: "M4 5h11a1 1 0 0 1 1 1v12a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1Zm12 5 5-3v10l-5-3",
  profile: "M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8Zm-7 9a7 7 0 0 1 14 0",
  ideas: "M9 18h6M10 21h4M12 3a6 6 0 0 0-3.5 10.9c.6.4 1 1.1 1 1.8V16h5v-.3c0-.7.4-1.4 1-1.8A6 6 0 0 0 12 3Z",
  script: "M7 3h7l5 5v12a1 1 0 0 1-1 1H7a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1Zm7 0v5h5M9 13h6M9 17h6",
  arrow: "M5 12h14m-6-6 6 6-6 6",
};
function Svg({ d, className = "h-5 w-5" }: { d: string; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth={1.9} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d={d} />
    </svg>
  );
}

const er = (v: TikTokVideo) => (v.view_count ? ((v.like_count ?? 0) + (v.comment_count ?? 0) + (v.share_count ?? 0)) / v.view_count : 0);
const compact = (n: number) => fmt(Math.round(n));

function Kpi({ icon, label, value, format, suffix, hint, i, accent }: {
  icon: string; label: string; value: number | null; format?: (n: number) => string; suffix?: string; hint?: ReactNode; i: number; accent: string;
}) {
  return (
    <div className="glass rise group relative min-w-0 overflow-hidden rounded-2xl p-3.5 sm:p-4 transition hover:-translate-y-0.5" style={{ ["--i" as string]: i }}>
      <span aria-hidden className={`pointer-events-none absolute -right-8 -top-8 h-24 w-24 rounded-full opacity-25 blur-2xl transition group-hover:opacity-50 ${accent}`} />
      <div className="flex items-center justify-between">
        <p className="truncate text-sm font-medium text-graphite">{label}</p>
        <span className={`flex h-8 w-8 items-center justify-center rounded-lg text-white ${accent}`}><Svg d={icon} className="h-4 w-4" /></span>
      </div>
      <p className="display mt-3 truncate text-3xl sm:text-4xl">
        {value == null ? <span className="text-mute">—</span> : <><CountUp value={value} format={format} />{suffix}</>}
      </p>
      {hint && <p className="mt-1 text-xs text-mute">{hint}</p>}
    </div>
  );
}

/** Barras de vistas por video, de más antiguo a más reciente. */
function ViewsChart({ videos }: { videos: TikTokVideo[] | null }) {
  const data = videos ? [...videos].slice(0, 14).reverse() : null;
  const max = data ? Math.max(1, ...data.map((v) => v.view_count ?? 0)) : 1;
  const best = data?.reduce<TikTokVideo | null>((b, v) => ((v.view_count ?? 0) > (b?.view_count ?? -1) ? v : b), null);
  return (
    <div className="glass rise flex flex-col rounded-2xl p-5" style={{ ["--i" as string]: 4 }}>
      <div className="mb-4 flex flex-wrap items-end justify-between gap-2">
        <div>
          <h2 className="font-bold">Vistas de tus últimos videos</h2>
          <p className="text-sm text-graphite">El más alto, resaltado. Pasa el cursor para ver cada uno.</p>
        </div>
        {best && <p className="text-sm text-graphite">Récord: <span className="figure text-lg text-spark">{fmt(best.view_count)}</span></p>}
      </div>
      <div className="flex min-h-48 flex-1 items-end gap-1.5 sm:gap-2" role="img" aria-label="Gráfica de vistas por video">
        {data
          ? data.map((v, i) => {
              const h = Math.max(3, ((v.view_count ?? 0) / max) * 100);
              return (
                <div key={v.id} className="group relative flex h-full flex-1 items-end">
                  <div
                    className={`bar-grow w-full rounded-t-md transition group-hover:brightness-125 ${v.id === best?.id ? "bg-gradient-to-t from-flame to-spark shadow-[0_0_20px_#7fe3ff66]" : "bg-gradient-to-t from-rec/70 to-flame/80"}`}
                    style={{ height: `${h}%`, animationDelay: `${i * 50}ms` }}
                  />
                  <span className="pointer-events-none absolute bottom-full left-1/2 z-10 mb-2 hidden w-max max-w-[12rem] -translate-x-1/2 rounded-lg bg-raised px-2.5 py-1.5 text-xs shadow-lg group-hover:block">
                    <span className="figure block text-base">{fmt(v.view_count)} vistas</span>
                    <span className="line-clamp-2 text-graphite">{v.title || v.video_description || "Sin título"}</span>
                  </span>
                </div>
              );
            })
          : Array.from({ length: 14 }, (_, i) => (
              <div key={i} className="flex h-full flex-1 items-end"><Skeleton className="w-full !rounded-b-none" style={{ height: `${25 + ((i * 37) % 70)}%` }} /></div>
            ))}
      </div>
    </div>
  );
}

function TopVideos({ videos, go }: { videos: TikTokVideo[] | null; go: Go }) {
  const top = videos ? [...videos].sort((a, b) => (b.view_count ?? 0) - (a.view_count ?? 0)).slice(0, 4) : null;
  return (
    <div className="glass rise grid content-start gap-3 rounded-2xl p-5" style={{ ["--i" as string]: 5 }}>
      <div className="flex items-center justify-between">
        <h2 className="font-bold">Tus mejores videos</h2>
        <button onClick={() => go("video")} className="text-sm font-semibold text-rec hover:underline">Analizar</button>
      </div>
      {top
        ? top.map((v, i) => (
            <button key={v.id} onClick={() => go("video")} className="flex items-center gap-3 rounded-xl p-1.5 text-left transition hover:bg-raised">
              <span className="relative h-14 w-10 shrink-0 overflow-hidden rounded-md bg-raised">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                {v.cover_image_url && <img src={v.cover_image_url} alt="" className="h-full w-full object-cover" loading="lazy" />}
                <span className="absolute left-0.5 top-0.5 rounded bg-black/70 px-1 text-[10px] font-bold">{i + 1}</span>
              </span>
              <span className="min-w-0 flex-1">
                <span className="line-clamp-1 text-sm font-medium">{v.title || v.video_description || "Sin título"}</span>
                <span className="text-xs text-graphite"><span className="figure text-sm text-ink">{fmt(v.view_count)}</span> vistas · {(er(v) * 100).toFixed(1)}% interacción</span>
              </span>
            </button>
          ))
        : [0, 1, 2, 3].map((i) => <div key={i} className="flex items-center gap-3"><Skeleton className="h-14 w-10" /><div className="grid flex-1 gap-2"><Skeleton className="h-3.5" /><Skeleton className="h-3 w-1/2" /></div></div>)}
      {top && !top.length && <p className="text-sm text-graphite">Aún no tienes videos públicos.</p>}
    </div>
  );
}

type Item = { id: string; kind: string; title: string; created_at: string; output?: { score_viral?: number; puntuacion_perfil?: number } };
const KIND: Record<string, string> = { video: "Video", tiktok_video: "TikTok", ideas: "Ideas", script: "Guion", profile: "Perfil" };

function Recent({ go }: { go: Go }) {
  const [items, setItems] = useState<Item[] | null>(null);
  const [enabled, setEnabled] = useState(true);
  useEffect(() => {
    let alive = true;
    fetch("/api/history")
      .then((r) => r.json())
      .then((j) => { if (!alive) return; setEnabled(Boolean(j.enabled)); setItems((j.items ?? []).slice(0, 5)); })
      .catch(() => alive && setItems([]));
    return () => { alive = false; };
  }, []);
  return (
    <div className="glass rise grid content-start gap-3 rounded-2xl p-5" style={{ ["--i" as string]: 6 }}>
      <div className="flex items-center justify-between">
        <h2 className="font-bold">Actividad reciente</h2>
        {!!items?.length && <button onClick={() => go("history")} className="text-sm font-semibold text-rec hover:underline">Ver todo</button>}
      </div>
      {!items && [0, 1, 2].map((i) => <Skeleton key={i} className="h-11" />)}
      {items?.map((it) => {
        const score = it.output?.score_viral ?? it.output?.puntuacion_perfil;
        return (
          <button key={it.id} onClick={() => go("history")} className="flex items-center gap-3 rounded-xl p-2 text-left transition hover:bg-raised">
            <span className="w-14 shrink-0 rounded-md bg-rec/15 px-1.5 py-0.5 text-center text-xs font-bold text-rec">{KIND[it.kind] ?? it.kind}</span>
            <span className="min-w-0 flex-1 truncate text-sm">{it.title}</span>
            {score != null && <span className={`figure text-lg ${tone(score)}`}>{Math.round(score)}</span>}
          </button>
        );
      })}
      {items && !items.length && (
        <p className="text-sm text-graphite">
          {enabled ? "Tus análisis aparecerán aquí. Empieza por auditar tu perfil." : "Activa el historial conectando una base de datos Neon (DATABASE_URL)."}
        </p>
      )}
    </div>
  );
}

const TOOLS = [
  { id: "profile", icon: PATHS.profile, title: "Auditar mi perfil", text: "Nicho, métricas, mejoras priorizadas y plan de 7 días.", accent: "from-rec to-indigo" },
  { id: "video", icon: PATHS.video, title: "Analizar un video", text: "Puntaje viral, gancho, ritmo y qué cambiar.", accent: "from-flame to-rec" },
  { id: "ideas", icon: PATHS.ideas, title: "Generar ideas", text: "Ocho ideas con gancho y formato para tu nicho.", accent: "from-spark to-flame" },
  { id: "script", icon: PATHS.script, title: "Escribir un guion", text: "Escenas con lo que dices y lo que se ve.", accent: "from-signal to-indigo" },
] as const;

export function Dashboard({ go }: { go: Go }) {
  const { me, user } = useTikTok();
  const [videos, setVideos] = useState<TikTokVideo[] | null>(null);
  const [videoError, setVideoError] = useState(false);
  useEffect(() => {
    if (!user) return;
    let alive = true;
    loadVideos().then((v) => alive && setVideos(v)).catch(() => alive && setVideoError(true));
    return () => { alive = false; };
  }, [user]);

  const vids = user ? (videoError ? [] : videos) : null;
  const avgViews = vids?.length ? vids.reduce((s, v) => s + (v.view_count ?? 0), 0) / vids.length : null;
  const avgEr = vids?.length ? (vids.reduce((s, v) => s + er(v), 0) / vids.length) * 100 : null;
  const loadingStats = Boolean(user) && !vids;

  return (
    <div className="grid gap-5">
      {/* Portada */}
      <section className="glass rise relative overflow-hidden rounded-3xl p-5 sm:p-6 md:p-8">
        <span aria-hidden className="pointer-events-none absolute -right-20 -top-28 h-80 w-80 rounded-full bg-rec/30 blur-3xl" />
        <span aria-hidden className="pointer-events-none absolute -bottom-32 right-40 h-72 w-72 rounded-full bg-flame/20 blur-3xl" />
        <div className="relative flex flex-col-reverse items-start gap-6 md:flex-row md:items-center">
          <div className="w-full min-w-0 flex-1">
            <p className="mb-3 inline-flex items-center gap-2 rounded-full border border-rule bg-raised/70 px-3 py-1 text-xs font-semibold text-graphite">
              <span className="rec-dot h-2 w-2 rounded-full bg-rec" /> Coach de viralidad con IA
            </p>
            <h1 className="display text-4xl [overflow-wrap:anywhere] sm:text-5xl md:text-7xl">
              {user ? <>Hola, <span className="text-brand break-all">@{user.username}</span></> : <>Haz que tu contenido <span className="text-brand">explote</span></>}
            </h1>
            <p className="mt-3 max-w-xl text-base text-graphite sm:text-lg">
              {user
                ? "Este es el pulso de tu cuenta. Elige un video o audita tu perfil y te decimos exactamente qué cambiar."
                : "Conecta tu TikTok y analizamos tu perfil y tus videos publicados en automático: métricas, mejoras y técnicas para crecer."}
            </p>
            <div className="mt-5 grid grid-cols-2 gap-2 sm:flex sm:flex-wrap sm:gap-3">
              {user ? (
                <button onClick={() => go("profile")} className="col-span-2 inline-flex items-center justify-center gap-2 rounded-xl bg-brand px-4 py-2.5 text-sm font-semibold sm:px-5 sm:py-3 sm:text-base text-white glow transition hover:brightness-110 active:scale-[0.98]">
                  Auditar mi perfil <Svg d={PATHS.arrow} className="h-4 w-4" />
                </button>
              ) : me?.configured !== false ? (
                <a href="/api/tiktok/login" className="col-span-2 inline-flex items-center justify-center gap-2 rounded-xl bg-brand px-4 py-2.5 text-sm font-semibold sm:px-5 sm:py-3 sm:text-base text-white glow transition hover:brightness-110 active:scale-[0.98]">
                  <TikTokLogo /> Conectar TikTok
                </a>
              ) : null}
              <button onClick={() => go("video")} className="inline-flex items-center justify-center gap-2 rounded-xl border border-rule bg-raised px-4 py-2.5 text-sm font-semibold sm:px-5 sm:py-3 sm:text-base transition hover:border-graphite">
                <span className="sm:hidden">Analizar video</span><span className="hidden sm:inline">Analizar un video</span>
              </button>
              <button onClick={() => go("chat")} className="inline-flex items-center justify-center gap-2 rounded-xl border border-rule bg-raised px-4 py-2.5 text-sm font-semibold sm:px-5 sm:py-3 sm:text-base transition hover:border-graphite">
                <span className="sm:hidden">Coach IA</span><span className="hidden sm:inline">Hablar con el coach</span>
              </button>
            </div>
          </div>
          <div className="relative h-20 w-20 shrink-0 sm:h-28 sm:w-28 md:h-44 md:w-44">
            <span aria-hidden className="absolute inset-4 rounded-full bg-rec/40 blur-2xl" />
            <Image src="/logo-mark.png" alt="Blow Up Libre" fill sizes="176px" priority className="boom rounded-[2rem] object-contain" />
          </div>
        </div>
      </section>

      {/* Indicadores */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Kpi i={1} icon={PATHS.users} label="Seguidores" accent="bg-rec" value={user?.follower_count ?? null} format={compact} hint={user ? `Sigues a ${fmt(user.following_count)}` : "Conecta TikTok"} />
        <Kpi i={2} icon={PATHS.heart} label="Likes totales" accent="bg-flame" value={user?.likes_count ?? null} format={compact} hint={user ? `${fmt(user.video_count)} videos publicados` : "Conecta TikTok"} />
        <Kpi i={3} icon={PATHS.eye} label="Vistas promedio" accent="bg-indigo" value={avgViews} format={compact} hint={loadingStats ? "Calculando…" : vids ? `Últimos ${vids.length} videos` : "Conecta TikTok"} />
        <Kpi i={4} icon={PATHS.bolt} label="Interacción" accent="bg-signal" value={avgEr} format={(n) => n.toFixed(1)} suffix="%" hint={avgEr == null ? (loadingStats ? "Calculando…" : "Conecta TikTok") : avgEr >= 6 ? "Por encima de lo típico" : avgEr >= 3 ? "En el rango típico" : "Por debajo de lo típico"} />
      </div>

      {/* Gráfica y ranking */}
      {user && (
        <div className="grid gap-5 lg:grid-cols-[1.6fr_1fr]">
          <ViewsChart videos={vids} />
          <TopVideos videos={vids} go={go} />
        </div>
      )}

      {/* Herramientas y actividad */}
      <div className="grid gap-5 lg:grid-cols-[1.6fr_1fr]">
        <div className="grid grid-cols-2 gap-3">
          {TOOLS.map((t, i) => (
            <button key={t.id} onClick={() => go(t.id)} style={{ ["--i" as string]: 6 + i }}
              className="glass rise group flex flex-col gap-3 rounded-2xl p-4 text-left sm:p-5 transition hover:-translate-y-1 hover:shadow-[0_18px_40px_-18px_#2f8bff99]">
              <span className={`flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-br text-white shadow-lg ${t.accent}`}><Svg d={t.icon} /></span>
              <span>
                <span className="flex items-center gap-2 font-bold">{t.title}<Svg d={PATHS.arrow} className="h-4 w-4 -translate-x-1 opacity-0 transition group-hover:translate-x-0 group-hover:opacity-100" /></span>
                <span className="hidden text-sm text-graphite sm:block">{t.text}</span>
              </span>
            </button>
          ))}
        </div>
        <Recent go={go} />
      </div>
    </div>
  );
}
