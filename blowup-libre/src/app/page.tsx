"use client";
import { useState } from "react";
import { IdeasTab, ProfileTab, ScriptTab, VideoTab } from "@/components/tabs";
import { HistoryTab } from "@/components/history";

const TABS = [
  { id: "video", label: "🎬 Analizar video", el: <VideoTab /> },
  { id: "ideas", label: "💡 Ideas", el: <IdeasTab /> },
  { id: "script", label: "📝 Guion", el: <ScriptTab /> },
  { id: "profile", label: "👤 Perfil", el: <ProfileTab /> },
  { id: "history", label: "🕘 Historial", el: <HistoryTab /> },
] as const;

export default function Home() {
  const [tab, setTab] = useState<(typeof TABS)[number]["id"]>("video");
  return (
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
      {TABS.map((t) =>
        // El historial se vuelve a montar (y recargar) cada vez que se abre.
        t.id === "history" && tab !== "history" ? null : (
          <div key={t.id} hidden={tab !== t.id}>{t.el}</div>
        ),
      )}
      <footer className="mt-16 text-center text-xs text-zinc-600">Código abierto · Las respuestas son generadas por IA; úsalas como guía.</footer>
    </main>
  );
}
