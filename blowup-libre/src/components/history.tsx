"use client";
import { useEffect, useState } from "react";
import { Card, ErrorBox } from "./ui";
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
  if (!state) return <p className="text-zinc-400">Cargando…</p>;
  if (!state.enabled) return <Card><p className="text-zinc-300">El historial está desactivado: falta conectar la base de datos (DATABASE_URL de Neon).</p></Card>;
  if (!state.items.length) return <Card><p className="text-zinc-300">Aún no hay nada. Lo que generes se guarda aquí (solo en este navegador).</p></Card>;

  return (
    <div className="grid gap-3">
      {state.items.map((it) => (
        <Card key={it.id}>
          <div className="flex items-center justify-between gap-3">
            <button className="flex-1 text-left" onClick={() => setOpen(open === it.id ? null : it.id)}>
              <span className="mr-2 rounded-full bg-fuchsia-500/15 px-2 py-0.5 text-xs text-fuchsia-300">{LABEL[it.kind]}</span>
              <span className="font-medium">{it.title}</span>
              <span className="ml-2 text-xs text-zinc-500">{new Date(it.created_at).toLocaleString("es-MX")}</span>
            </button>
            <button onClick={() => del(it.id)} className="text-xs text-zinc-500 hover:text-red-400">Borrar</button>
          </div>
          {open === it.id && (
            <div className="mt-4">
              {it.kind === "video" && <VideoView r={it.output} />}
              {it.kind === "tiktok_video" && <TikTokVideoView r={it.output} />}
              {it.kind === "ideas" && <IdeasView r={it.output} />}
              {it.kind === "script" && <ScriptView r={it.output} />}
              {it.kind === "profile" && <ProfileView r={it.output} />}
            </div>
          )}
        </Card>
      ))}
    </div>
  );
}
