"use client";
import { useState } from "react";
import { ErrorBox, Field, formData, inputCls, PlatformSelect, postJson, Submit } from "./ui";
import {
  IdeasView, ProfileView, ScriptView, VideoView,
  type IdeasResult, type ProfileResult, type ScriptResult, type VideoResult,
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

const form = "grid gap-4 rounded-2xl border border-zinc-800 bg-zinc-950/60 p-5";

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

export function VideoTab() {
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
          setStage("Preparando subida…");
          const { uploadUrl } = await postJson<{ uploadUrl: string }>("/api/upload-session", {
            fileName: file.name, mimeType: file.type || "video/mp4", size: file.size,
          });
          const name = await uploadToGemini(uploadUrl, file, (p) => setStage(`Subiendo video… ${p}%`));
          setStage("Gemini está viendo tu video (puede tardar 1-2 min)…");
          try {
            return await postJson<VideoResult>("/api/analyze-video", { file: name, niche: f.niche, platform: f.platform, title: file.name });
          } finally { setStage(""); }
        }).finally(() => setStage(""));
      }}>
        <Field label="Video (MP4, MOV o WEBM, idealmente < 60 s)">
          <input name="video" type="file" accept="video/*" required className={`${inputCls} file:mr-3 file:rounded-lg file:border-0 file:bg-fuchsia-500 file:px-3 file:py-1 file:text-white`} />
        </Field>
        <div className="grid gap-4 md:grid-cols-2">
          <Field label="Nicho"><input name="niche" className={inputCls} placeholder="ej. finanzas personales" /></Field>
          <Field label="Plataforma"><PlatformSelect /></Field>
        </div>
        <Submit loading={loading}>Analizar video</Submit>
        {stage && <p className="text-sm text-zinc-400">{stage}</p>}
        <ErrorBox error={error} />
      </form>
      {result && <VideoView r={result} />}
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
      {result && <IdeasView r={result} />}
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
      {result && <ScriptView r={result} />}
    </div>
  );
}

export function ProfileTab() {
  const { loading, error, result, run } = useRun<ProfileResult>();
  return (
    <div className="grid gap-6">
      <form className={form} onSubmit={(e) => { e.preventDefault(); const f = formData(e); run(() => postJson("/api/profile", f)); }}>
        <div className="grid gap-4 md:grid-cols-2">
          <Field label="Usuario"><input name="handle" className={inputCls} placeholder="@tuusuario" /></Field>
          <Field label="Nicho *"><input name="niche" required className={inputCls} /></Field>
        </div>
        <Field label="Bio actual"><input name="bio" className={inputCls} /></Field>
        <Field label="Tus últimas publicaciones * (pega títulos, captions, vistas, likes…)">
          <textarea name="posts" required rows={8} className={inputCls} placeholder={"1. “3 trucos para ahorrar” – 12k vistas, 800 likes\n2. …"} />
        </Field>
        <Submit loading={loading}>Analizar perfil</Submit>
        <ErrorBox error={error} />
      </form>
      {result && <ProfileView r={result} />}
    </div>
  );
}
