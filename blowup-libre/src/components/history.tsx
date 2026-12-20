"use client";
import { useEffect, useState } from "react";
import { ErrorBox, Panel } from "./ui";
import { AskBar } from "./chat";
import { IdeasView, ProfileView, ScriptView, TikTokVideoView, VideoView } from "./results";

type Item = { id: string; kind: "video" | "tiktok_video" | "ideas" | "script" | "profile"; title: string; output: never; created_at: string };
const LABEL = { video: "Video", tiktok_video: "TikTok", ideas: "Ideas", script: "Guion", profile: "Perfil" };

export function HistoryTab() {
  const [state, setState] = useState<{ enabled: boolean; items: Item[] } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [open, setOpen] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    fetch("/api/history")
      .then(async (res) => {
        const json = await res.json();
        if (!res.ok) throw new Error(json.error);
        if (alive) setState(json);
      })
      .catch((e) => alive && setError(e instanceof Error ? e.message : String(e)));
    return () => { alive = false; };
  }, []);

  async function del(id: string) {
    await fetch(`/api/history?id=${id}`, { method: "DELETE" });
    setState((s) => s && { ...s, items: s.items.filter((i) => i.id !== id) });
  }

  if (error) return <ErrorBox error={error} />;
  if (!state) return <div className="grid gap-2">{[0, 1, 2].map((i) => <div key={i} className="h-16 animate-pulse rounded-xl bg-rule/60" />)}</div>;
  if (!state.enabled) return <Panel><p className="font-bold">El historial no está activado</p><p className="text-graphite">Conecta una base de datos Neon al proyecto (variable DATABASE_URL) para guardar tus análisis.</p></Panel>;
  if (!state.items.length) return <Panel><p className="font-bold">Todavía no hay análisis</p><p className="text-graphite">Analiza un video o tu perfil y aparecerá aquí para que lo revises después.</p></Panel>;

  return (
    <div className="grid gap-3">
      {state.items.map((it) => (
        <Panel key={it.id} className="!p-4">
          <div className="flex items-center justify-between gap-3">
            <button className="flex-1 text-left" onClick={() => setOpen(open === it.id ? null : it.id)}>
              <span className="mr-3 inline-block w-16 text-sm font-semibold text-rec">{LABEL[it.kind]}</span>
              <span className="font-medium">{it.title}</span>
              <span className="ml-3 text-sm text-mute tnum">{new Date(it.created_at).toLocaleString("es-MX")}</span>
            </button>
            <button onClick={() => del(it.id)} className="text-sm text-graphite underline hover:text-rec">Borrar</button>
          </div>
          {open === it.id && (
            <div className="mt-4">
              {it.kind === "video" && <VideoView r={it.output} />}
              {it.kind === "tiktok_video" && <TikTokVideoView r={it.output} />}
              {it.kind === "ideas" && <IdeasView r={it.output} />}
              {it.kind === "script" && <ScriptView r={it.output} />}
              {it.kind === "profile" && <ProfileView r={it.output} />}
              <div className="mt-6"><AskBar label={`${LABEL[it.kind]}: ${it.title}`.slice(0, 150)} data={it.output} /></div>
            </div>
          )}
        </Panel>
      ))}
    </div>
  );
}
