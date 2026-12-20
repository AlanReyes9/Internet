"use client";
import { useCallback, useState, type ReactNode } from "react";
import Image from "next/image";
import { useSearchParams } from "next/navigation";
import { IdeasTab, ProfileTab, ScriptTab, VideoTab } from "./tabs";
import { HistoryTab } from "./history";
import { Dashboard } from "./dashboard";
import { AskProvider, ChatTab } from "./chat";
import { TikTokProvider, TikTokStatus } from "./tiktok";

const I = {
  home: <path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1v-9.5Z" />,
  video: <path d="M4 5h11a1 1 0 0 1 1 1v12a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1Zm12 5 5-3v10l-5-3" />,
  ideas: <path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-3.5 10.9c.6.4 1 1.1 1 1.8V16h5v-.3c0-.7.4-1.4 1-1.8A6 6 0 0 0 12 3Z" />,
  script: <path d="M7 3h7l5 5v12a1 1 0 0 1-1 1H7a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1Zm7 0v5h5M9 13h6M9 17h6" />,
  profile: <path d="M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8Zm-7 9a7 7 0 0 1 14 0" />,
  chat: <path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12Z" />,
  history: <path d="M12 7v5l3 2M3.5 12a8.5 8.5 0 1 0 2.5-6M3 4v4h4" />,
};

const TABS = [
  { id: "home", label: "Inicio", short: "Inicio", title: "", lead: "" },
  { id: "video", label: "Analizar video", short: "Video", title: "Analiza un video", lead: "Elige uno de tus videos publicados o sube uno nuevo. Te decimos qué tan viral puede ser y qué cambiar." },
  { id: "profile", label: "Mi perfil", short: "Perfil", title: "Audita tu perfil", lead: "Revisamos tu cuenta completa: métricas, mejores videos, bio, mejoras priorizadas y técnicas para crecer." },
  { id: "ideas", label: "Ideas", short: "Ideas", title: "Ideas para tu próximo video", lead: "Ocho ideas con gancho y formato para tu nicho." },
  { id: "script", label: "Guion", short: "Guion", title: "Escribe un guion", lead: "De una idea a un guion por escenas, con lo que dices y lo que se ve." },
  { id: "chat", label: "Coach IA", short: "Coach", title: "Habla con tu coach", lead: "Pídele aclaraciones sobre tus análisis o que reescriba ganchos, captions, bios y guiones. Conoce tu cuenta y tus últimos análisis." },
  { id: "history", label: "Historial", short: "Historial", title: "Historial", lead: "Todo lo que has analizado en este navegador." },
] as const;
type TabId = (typeof TABS)[number]["id"];

function Icon({ id }: { id: TabId }) {
  return (
    <svg viewBox="0 0 24 24" className="h-5 w-5 shrink-0" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      {I[id]}
    </svg>
  );
}

function Logo() {
  return (
    <div className="flex items-center gap-2.5">
      <Image src="/logo-mark.png" alt="" width={36} height={36} priority className="rounded-lg" />
      <span className="display text-2xl"><span className="text-brand">Blow Up</span> Libre</span>
    </div>
  );
}

function NavButton({ id, label, active, onClick, compact }: { id: TabId; label: string; active: boolean; onClick: () => void; compact?: boolean }) {
  if (compact) {
    return (
      <button onClick={onClick} aria-current={active ? "page" : undefined}
        className={`relative flex min-w-0 flex-1 flex-col items-center gap-0.5 py-2 text-[10px] font-semibold transition active:scale-90 ${active ? "text-rec" : "text-graphite"}`}>
        {active && <span className="absolute inset-x-4 top-0 h-0.5 rounded-full bg-brand" />}
        <Icon id={id} />
        {label}
      </button>
    );
  }
  return (
    <button onClick={onClick} aria-current={active ? "page" : undefined}
      className={`flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left font-semibold transition ${
        active ? "bg-brand glow text-white" : "text-graphite hover:translate-x-0.5 hover:bg-raised hover:text-ink"
      }`}>
      <Icon id={id} />
      {label}
    </button>
  );
}

export function App() {
  const params = useSearchParams();
  const [tab, setTab] = useState<TabId>(() => {
    const t = params.get("tab");
    return TABS.some((x) => x.id === t) ? (t as TabId) : "home";
  });
  const toChat = useCallback(() => { setTab("chat"); window.scrollTo({ top: 0, behavior: "smooth" }); }, []);
  const current = TABS.find((t) => t.id === tab)!;
  const panels: Record<TabId, ReactNode> = {
    home: <Dashboard go={setTab} />,
    video: <VideoTab />,
    ideas: <IdeasTab />,
    script: <ScriptTab />,
    profile: <ProfileTab notice={params.get("tiktok")} />,
    chat: <ChatTab />,
    history: <HistoryTab />,
  };

  return (
    <TikTokProvider>
      <AskProvider onAsk={toChat}>
      <div className="aurora" aria-hidden><span /><span /><span /></div>
      <div className="md:grid md:min-h-screen md:grid-cols-[15.5rem_1fr]">
        <aside className="sticky top-0 hidden h-screen flex-col gap-8 border-r border-rule bg-surface/50 px-4 py-6 backdrop-blur-xl md:flex">
          <div className="px-2"><Logo /></div>
          <nav className="grid gap-1" aria-label="Herramientas">
            {TABS.map((t) => <NavButton key={t.id} id={t.id} label={t.label} active={tab === t.id} onClick={() => setTab(t.id)} />)}
          </nav>
          <div className="mt-auto grid gap-4">
            <TikTokStatus />
            <p className="px-2 text-xs leading-relaxed text-mute">
              Gratis y de código abierto. Las recomendaciones son de IA: úsalas como guía.{" "}
              <a href="/privacidad" className="underline hover:text-ink">Privacidad</a>{" "}
              <a href="/terminos" className="underline hover:text-ink">Términos</a>
            </p>
          </div>
        </aside>

        <header className="sticky top-0 z-10 flex items-center justify-between border-b border-rule pt-safe bg-paper/80 px-4 pb-3 backdrop-blur-xl md:hidden">
          <Logo />
          <TikTokStatus compact />
        </header>

        <main className="mx-auto w-full max-w-5xl px-4 pb-[calc(7rem+env(safe-area-inset-bottom))] pt-8 md:px-10 md:pb-16 md:pt-12">
          {current.title && (
            <div key={current.id} className="rise mb-8 max-w-2xl">
              <h1 className="display text-5xl md:text-6xl">{current.title.split(" ").slice(0, -1).join(" ")} <span className="text-brand">{current.title.split(" ").at(-1)}</span></h1>
              <p className="mt-3 text-lg text-graphite">{current.lead}</p>
            </div>
          )}
          {TABS.map(({ id }) =>
            // El historial se vuelve a montar (y recargar) cada vez que se abre.
            id === "history" && tab !== "history" ? null : (
              <div key={id} hidden={tab !== id}>{panels[id]}</div>
            ),
          )}
        </main>

        <nav className="fixed inset-x-0 bottom-0 z-10 flex border-t border-rule pb-safe bg-surface/85 backdrop-blur-xl md:hidden" aria-label="Herramientas">
          {TABS.map((t) => <NavButton key={t.id} compact id={t.id} label={t.short} active={tab === t.id} onClick={() => setTab(t.id)} />)}
        </nav>
      </div>
      </AskProvider>
    </TikTokProvider>
  );
}
