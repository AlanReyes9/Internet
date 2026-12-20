"use client";
import { useEffect, useRef, useState } from "react";
import { fmt, TikTokConnect, TikTokVideoPicker, useTikTok, type TikTokVideo } from "./tiktok";
import { AskBar } from "./chat";
import { AiLoader, ErrorBox, Field, formData, inputCls, PlatformSelect, postJson, Submit } from "./ui";

const STEPS = {
  video: ["Subiendo tu video", "Gemini está viendo cada escena", "Midiendo el gancho y el ritmo", "Escribiendo mejoras y técnicas"],
  tiktok: ["Leyendo las métricas del video", "Comparando con el resto de tu cuenta", "Revisando portada y caption", "Escribiendo mejoras y técnicas"],
  ideas: ["Estudiando tu nicho", "Buscando ángulos que enganchan", "Escribiendo ganchos"],
  script: ["Armando la estructura", "Escribiendo el gancho", "Dividiendo en escenas", "Puliendo el cierre"],
  profile: ["Leyendo tu perfil", "Revisando tus últimos videos", "Calculando tus métricas", "Detectando patrones", "Priorizando mejoras", "Armando tu plan de 7 días"],
};
import {
  IdeasView, ProfileView, ScriptView, TikTokVideoView, VideoView,
  type IdeasResult, type ProfileResult, type ScriptResult, type TikTokVideoResult, type VideoResult,
} from "./results";

function useRun<T>() {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<T | null>(null);
  async function run(fn: () => Promise<T>) {
    setLoading(true); setError(null); setResult(null);
    try { setResult(await fn()); } catch (e) { setError(e instanceof Error ? e.message : String(e)); }
    finally { setLoading(false); }
  }
  return { loading, error, result, run };
}

const form = "glass rise grid gap-5 rounded-2xl p-5 md:p-6";

/** Sube el archivo directo a Gemini con la URL resumible que abrió el servidor. */
function uploadToGemini(url: string, file: File, onProgress: (p: number) => void) {
  return new Promise<string>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("POST", url);
    xhr.setRequestHeader("X-Goog-Upload-Command", "upload, finalize");
    xhr.setRequestHeader("X-Goog-Upload-Offset", "0");
    xhr.upload.onprogress = (e) => e.lengthComputable && onProgress(Math.round((e.loaded / e.total) * 100));
    xhr.onload = () => {
      try {
        const name = JSON.parse(xhr.responseText)?.file?.name;
        if (xhr.status >= 200 && xhr.status < 300 && name) resolve(name);
        else reject(new Error(`La subida a Gemini falló (${xhr.status}).`));
      } catch { reject(new Error(`La subida a Gemini falló (${xhr.status}).`)); }
    };
    xhr.onerror = () => reject(new Error("No se pudo subir el video (error de red o CORS)."));
    xhr.send(file);
  });
}

/** Sube un archivo y lo analiza con Gemini (opcionalmente ligado a un video publicado). */
async function analyzeFile(file: File, extra: Record<string, unknown>, setStage: (s: string) => void) {
  setStage("Preparando subida…");
  const { uploadUrl } = await postJson<{ uploadUrl: string }>("/api/upload-session", {
    fileName: file.name, mimeType: file.type || "video/mp4", size: file.size,
  });
  const name = await uploadToGemini(uploadUrl, file, (p) => setStage(`Subiendo video… ${p}%`));
  setStage("Gemini está viendo tu video (puede tardar 1-2 min)…");
  try {
    return await postJson<VideoResult>("/api/analyze-video", { file: name, title: file.name, ...extra });
  } finally { setStage(""); }
}

const fileCls = `${inputCls} cursor-pointer py-2`;

/** Videos publicados en la cuenta conectada: elegir uno y analizarlo. */
function PublishedVideos() {
  const [picked, setPicked] = useState<TikTokVideo | null>(null);
  const quick = useRun<TikTokVideoResult>();
  const full = useRun<VideoResult>();
  const [stage, setStage] = useState("");
  const loading = quick.loading || full.loading;
  const detailRef = useRef<HTMLElement>(null);
  const analyze = (v: TikTokVideo) => {
    setTimeout(() => detailRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }), 50);
    return quick.run(() => postJson("/api/tiktok/analyze-video", { id: v.id }));
  };

  return (
    <div className="grid gap-6">
      <section className={form}>
        <div>
          <h2 className="text-lg font-bold">Tus videos publicados</h2>
          <p className="text-graphite">Toca un video y lo analizamos al instante con sus métricas reales.</p>
        </div>
        <TikTokVideoPicker selected={picked?.id} onSelect={(v) => { setPicked(v); if (!loading) analyze(v); }} />
      </section>
      {picked && (
        <section ref={detailRef} className={form}>
          <div className="flex flex-wrap items-center gap-3">
            <div className="min-w-0 flex-1">
              <p className="line-clamp-2 text-lg font-bold">{picked.title || picked.video_description || "Video sin texto"}</p>
              <dl className="mt-2 flex flex-wrap gap-x-6 gap-y-2">
                {([["Vistas", fmt(picked.view_count)], ["Likes", fmt(picked.like_count)], ["Comentarios", fmt(picked.comment_count)], ["Compartidos", fmt(picked.share_count)], ["Duración", `${picked.duration ?? "?"} s`]] as const).map(([k, v]) => (
                  <div key={k}><dd className="figure text-xl">{v}</dd><dt className="text-xs text-graphite">{k}</dt></div>
                ))}
              </dl>
            </div>
            {picked.share_url && <a href={picked.share_url} target="_blank" rel="noreferrer" className="text-sm font-semibold text-ink underline hover:text-rec">Ver en TikTok</a>}
          </div>
          <p className="border-t border-rule pt-4 text-graphite">
            {quick.loading ? "Analizando con las métricas de tu cuenta…" : "TikTok no permite descargar el video por su API, así que este análisis usa métricas, portada y texto. Para que la IA también vea el video, sube el archivo original:"}
          </p>
          <input type="file" accept="video/*" disabled={loading} className={fileCls} onChange={(e) => {
            const file = e.currentTarget.files?.[0];
            if (file) full.run(() => analyzeFile(file, { tiktokId: picked.id, platform: "TikTok" }, setStage));
          }} />
          {stage && <p className="flex items-center gap-2 text-sm text-graphite"><span className="rec-dot h-2 w-2 rounded-full bg-rec" />{stage}</p>}
          <ErrorBox error={quick.error || full.error} />
        </section>
      )}
      {quick.loading && <AiLoader steps={STEPS.tiktok} />}
      {full.loading && <AiLoader steps={STEPS.video} stage={stage} />}
      {full.result && <><h2 className="display text-3xl">Análisis completo: video y métricas</h2><VideoView r={full.result} /><AskBar label={`Análisis completo: ${picked?.title || picked?.video_description || "video de TikTok"}`.slice(0, 150)} data={full.result} /></>}
      {quick.result && <><TikTokVideoView r={quick.result} /><AskBar label={`Video publicado: ${picked?.title || picked?.video_description || "sin título"}`.slice(0, 150)} data={{ video: picked, analisis: quick.result }} /></>}
    </div>
  );
}

function UploadVideo() {
  const { loading, error, result, run } = useRun<VideoResult>();
  const [stage, setStage] = useState("");
  return (
    <div className="grid gap-6">
      <form className={form} onSubmit={(e) => {
        e.preventDefault();
        const f = formData(e);
        const file = (e.currentTarget.elements.namedItem("video") as HTMLInputElement).files?.[0];
        run(async () => {
          if (!file) throw new Error("Elige un video.");
          return analyzeFile(file, { niche: f.niche, platform: f.platform }, setStage);
        }).finally(() => setStage(""));
      }}>
        <Field label="Video (MP4, MOV o WEBM, idealmente < 60 s)">
          <input name="video" type="file" accept="video/*" required className={fileCls} />
        </Field>
        <div className="grid gap-4 md:grid-cols-2">
          <Field label="Nicho (opcional)"><input name="niche" className={inputCls} placeholder="lo deducimos del video" /></Field>
          <Field label="Plataforma"><PlatformSelect /></Field>
        </div>
        <Submit loading={loading}>Analizar video</Submit>
        <ErrorBox error={error} />
      </form>
      {loading && <AiLoader steps={STEPS.video} stage={stage} />}
      {result && <><VideoView r={result} /><AskBar label="Análisis de video subido" data={result} /></>}
    </div>
  );
}

export function VideoTab() {
  const { user } = useTikTok();
  return (
    <div className="grid gap-6">
      <TikTokConnect pitch="Conéctala para elegir tus videos publicados y analizarlos con sus vistas, likes y comentarios reales." />
      {user ? (
        <>
          <PublishedVideos />
          <details className="group rounded-2xl border border-dashed border-rule bg-surface/40 p-5">
            <summary className="cursor-pointer font-semibold text-graphite marker:text-mute group-open:text-ink">Analizar un video que aún no publicas</summary>
            <div className="mt-4"><UploadVideo /></div>
          </details>
        </>
      ) : (
        <UploadVideo />
      )}
    </div>
  );
}

export function IdeasTab() {
  const { loading, error, result, run } = useRun<IdeasResult>();
  return (
    <div className="grid gap-6">
      <form className={form} onSubmit={(e) => { e.preventDefault(); const f = formData(e); run(() => postJson("/api/ideas", f)); }}>
        <div className="grid gap-4 md:grid-cols-2">
          <Field label="Nicho *"><input name="niche" required className={inputCls} placeholder="ej. recetas saludables" /></Field>
          <Field label="Audiencia"><input name="audience" className={inputCls} placeholder="ej. universitarios con poco tiempo" /></Field>
          <Field label="Plataforma"><PlatformSelect /></Field>
          <Field label="Objetivo"><input name="goal" className={inputCls} placeholder="ej. vender mi curso" /></Field>
        </div>
        <Submit loading={loading}>Generar ideas</Submit>
        <ErrorBox error={error} />
      </form>
      {loading && <AiLoader steps={STEPS.ideas} />}
      {result && <><IdeasView r={result} /><AskBar label="Ideas de videos" data={result} /></>}
    </div>
  );
}

export function ScriptTab() {
  const { loading, error, result, run } = useRun<ScriptResult>();
  return (
    <div className="grid gap-6">
      <form className={form} onSubmit={(e) => { e.preventDefault(); const f = formData(e); run(() => postJson("/api/script", f)); }}>
        <Field label="Idea del video *"><textarea name="idea" required rows={3} className={inputCls} placeholder="ej. 3 errores que cometes al ahorrar" /></Field>
        <div className="grid gap-4 md:grid-cols-4">
          <Field label="Nicho"><input name="niche" className={inputCls} /></Field>
          <Field label="Duración">
            <select name="duration" className={inputCls} defaultValue="30">
              {["15", "30", "45", "60", "90"].map((d) => <option key={d} value={d}>{d} s</option>)}
            </select>
          </Field>
          <Field label="Tono"><input name="tone" className={inputCls} placeholder="cercano y enérgico" /></Field>
          <Field label="Plataforma"><PlatformSelect /></Field>
        </div>
        <Submit loading={loading}>Escribir guion</Submit>
        <ErrorBox error={error} />
      </form>
      {loading && <AiLoader steps={STEPS.script} />}
      {result && <><ScriptView r={result} /><AskBar label={`Guion: ${result.titulo}`.slice(0, 150)} data={result} /></>}
    </div>
  );
}


/** Reduce cada captura a máx. 1280 px en JPEG para no pasar el límite de 4.5 MB de Vercel. */
async function compress(file: File): Promise<string> {
  const bmp = await createImageBitmap(file);
  const scale = Math.min(1, 1280 / Math.max(bmp.width, bmp.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bmp.width * scale);
  canvas.height = Math.round(bmp.height * scale);
  canvas.getContext("2d")!.drawImage(bmp, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL("image/jpeg", 0.8);
}

function ProfileFields({ connected, previews, setPreviews }: { connected: boolean; previews: string[]; setPreviews: (p: string[]) => void }) {
  return (
    <>
      {!connected && (
        <p className="text-graphite">
          Sube capturas de tu perfil (bio, cuadrícula de videos con vistas, estadísticas) y/o pega tus publicaciones.
          En YouTube, con tu @ basta si el servidor tiene YOUTUBE_API_KEY.
        </p>
      )}
      <div className="grid gap-4 md:grid-cols-3">
        {!connected && <Field label="Usuario"><input name="handle" className={inputCls} placeholder="@tuusuario" /></Field>}
        {!connected && <Field label="Plataforma"><PlatformSelect /></Field>}
        <Field label="Nicho (opcional)"><input name="niche" className={inputCls} placeholder="lo deducimos de tu contenido" /></Field>
        <Field label="Objetivo (opcional)"><input name="goal" className={inputCls} placeholder="ej. vender asesorías" /></Field>
      </div>
      {!connected && (
        <div className="grid gap-4 md:grid-cols-3">
          <Field label="Seguidores"><input name="followers" className={inputCls} placeholder="12.4k" /></Field>
          <Field label="Seguidos"><input name="following" className={inputCls} /></Field>
          <Field label="Likes totales"><input name="likes" className={inputCls} /></Field>
        </div>
      )}
      {!connected && <Field label="Bio actual"><input name="bio" className={inputCls} /></Field>}
      <Field label={connected ? "Capturas de tu analítica de TikTok (opcional: retención, audiencia, fuentes de tráfico)" : "Capturas del perfil (hasta 8)"}>
        <input name="shots" type="file" accept="image/*" multiple className={fileCls}
          onChange={async (e) => {
            const files = Array.from(e.currentTarget.files ?? []).slice(0, 8);
            setPreviews(await Promise.all(files.map(compress)));
          }} />
      </Field>
      {!!previews.length && (
        <div className="flex gap-2 overflow-x-auto">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {previews.map((src, i) => <img key={i} src={src} alt={`Captura ${i + 1}`} className="h-28 rounded-lg border border-rule" />)}
        </div>
      )}
      {!connected && (
        <Field label="Tus últimas publicaciones (títulos, captions, vistas, likes…)">
          <textarea name="posts" rows={6} className={inputCls} placeholder={"1. “3 trucos para ahorrar” – 12k vistas, 800 likes\n2. …"} />
        </Field>
      )}
    </>
  );
}

export function ProfileTab({ notice }: { notice?: string | null }) {
  const { loading, error, result, run } = useRun<ProfileResult>();
  const [previews, setPreviews] = useState<string[]>([]);
  const { user } = useTikTok();
  const connected = Boolean(user);
  const formRef = useRef<HTMLFormElement>(null);
  const autoRan = useRef(false);

  const analyze = () => {
    const f = formRef.current ? (Object.fromEntries(new FormData(formRef.current).entries()) as Record<string, unknown>) : {};
    delete f.shots;
    return run(() => postJson("/api/profile", { ...f, images: previews, tiktok: connected }));
  };

  // Recién conectada la cuenta: analizar automáticamente, sin escribir nada.
  useEffect(() => {
    if (!connected || notice !== "ok" || autoRan.current) return;
    autoRan.current = true;
    window.history.replaceState(null, "", "/?tab=profile");
    Promise.resolve().then(analyze);
  });

  return (
    <div className="grid gap-6">
      <TikTokConnect notice={notice} pitch="Conéctala y analizamos tu cuenta automáticamente: nicho, métricas, mejores videos, mejoras y técnicas para viralizar." />
      <form ref={formRef} className={form} onSubmit={(e) => { e.preventDefault(); analyze(); }}>
        {connected ? (
          <>
            <p className="text-graphite">No tienes que escribir nada: deducimos tu nicho, calculamos tus métricas y revisamos tus últimos 40 videos.</p>
            <Submit loading={loading}>{`Analizar @${user?.username ?? "mi cuenta"}`}</Submit>
            <details className="group border-t border-rule pt-4">
              <summary className="cursor-pointer font-semibold text-graphite marker:text-mute group-open:text-ink">Agregar contexto (opcional)</summary>
              <div className="mt-4 grid gap-4"><ProfileFields connected previews={previews} setPreviews={setPreviews} /></div>
            </details>
          </>
        ) : (
          <>
            <ProfileFields connected={false} previews={previews} setPreviews={setPreviews} />
            <Submit loading={loading}>Analizar perfil completo</Submit>
          </>
        )}
        <ErrorBox error={error} />
      </form>
      {loading && <AiLoader steps={STEPS.profile} />}
      {result && <><ProfileView r={result} /><AskBar label={`Auditoría de perfil${user ? ` @${user.username}` : ""}`} data={result} /></>}
    </div>
  );
}
