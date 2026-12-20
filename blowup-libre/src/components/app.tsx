"use client";
import { useState } from "react";
import { useSearchParams } from "next/navigation";
import { IdeasTab, ProfileTab, ScriptTab, VideoTab } from "./tabs";
import { HistoryTab } from "./history";
import { TikTokProvider } from "./tiktok";

const TABS = [
  { id: "video", label: "🎬 Analizar video" },
  { id: "ideas", label: "💡 Ideas" },
  { id: "script", label: "📝 Guion" },
  { id: "profile", label: "👤 Perfil" },
  { id: "history", label: "🕘 Historial" },
] as const;
type TabId = (typeof TABS)[number]["id"];

export function App() {
  const params = useSearchParams();
  const [tab, setTab] = useState<TabId>(() => {
    const t = params.get("tab");
    return TABS.some((x) => x.id === t) ? (t as TabId) : "video";
  });
  const panels: Record<TabId, React.ReactNode> = {
    video: <VideoTab />,
    ideas: <IdeasTab />,
    script: <ScriptTab />,
    profile: <ProfileTab notice={params.get("tiktok")} />,
    history: <HistoryTab />,
  };
  return (
    <TikTokProvider>
    <main className="mx-auto w-full max-w-4xl px-4 py-10">
      <header className="mb-8 text-center">
        <h1 className="bg-gradient-to-r from-fuchsia-400 via-pink-400 to-orange-300 bg-clip-text text-4xl font-black tracking-tight text-transparent md:text-5xl">
          Blow Up Libre
        </h1>
        <p className="mt-2 text-zinc-400">Tu coach de viralidad gratis para TikTok, Reels y Shorts. Con Gemini.</p>
      </header>
      <nav className="mb-6 flex gap-2 overflow-x-auto pb-1">
        {TABS.map((t) => (
          <button
            key={t.id}
            onClick={() => setTab(t.id)}
            className={`whitespace-nowrap rounded-full px-4 py-2 text-sm font-medium transition ${
              tab === t.id ? "bg-white text-zinc-900" : "bg-zinc-900 text-zinc-300 hover:bg-zinc-800"
            }`}
          >
            {t.label}
          </button>
        ))}
      </nav>
      {TABS.map(({ id }) =>
        // El historial se vuelve a montar (y recargar) cada vez que se abre.
        id === "history" && tab !== "history" ? null : (
          <div key={id} hidden={tab !== id}>{panels[id]}</div>
        ),
      )}
      <footer className="mt-16 space-x-3 text-center text-xs text-zinc-600">
        <span>Código abierto · Las respuestas son generadas por IA; úsalas como guía.</span>
        <a href="/privacidad" className="underline hover:text-zinc-400">Privacidad</a>
        <a href="/terminos" className="underline hover:text-zinc-400">Términos</a>
      </footer>
    </main>
    </TikTokProvider>
  );
}
