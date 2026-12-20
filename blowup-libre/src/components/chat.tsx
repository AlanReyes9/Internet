"use client";
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import Image from "next/image";
import { Copy, ErrorBox } from "./ui";
import { useTikTok } from "./tiktok";

/* ---------- Puente "Pregúntale al coach" desde cualquier resultado ---------- */

export type AskContext = { label: string; data: unknown };
type Bridge = { pending: AskContext | null; ask: (c: AskContext) => void; take: () => AskContext | null };
const BridgeCtx = createContext<Bridge>({ pending: null, ask: () => {}, take: () => null });
export const useAsk = () => useContext(BridgeCtx);

export function AskProvider({ onAsk, children }: { onAsk: () => void; children: ReactNode }) {
  const [pending, setPending] = useState<AskContext | null>(null);
  const ask = useCallback((c: AskContext) => { setPending(c); onAsk(); }, [onAsk]);
  const take = useCallback(() => { const p = pending; setPending(null); return p; }, [pending]);
  return <BridgeCtx.Provider value={{ pending, ask, take }}>{children}</BridgeCtx.Provider>;
}

/** Barra bajo cada resultado para llevarlo al chat. */
export function AskBar({ label, data }: AskContext) {
  const { ask } = useAsk();
  return (
    <div className="glass rise flex flex-wrap items-center justify-between gap-3 rounded-2xl p-4">
      <div className="flex items-center gap-3">
        <Image src="/logo-mark.png" alt="" width={36} height={36} className="rounded-lg" />
        <div>
          <p className="font-bold">¿Dudas o quieres cambios?</p>
          <p className="text-sm text-graphite">Pídele al coach que te explique algo o que reescriba lo que no te guste.</p>
        </div>
      </div>
      <button type="button" onClick={() => ask({ label, data })}
        className="inline-flex items-center gap-2 rounded-xl bg-brand px-4 py-2.5 font-semibold text-white glow transition hover:brightness-110 active:scale-[0.98]">
        <ChatIcon /> Hablar con el coach
      </button>
    </div>
  );
}

function ChatIcon({ className = "h-5 w-5" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth={1.9} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12Z" /><path d="M8.5 11h.01M12 11h.01M15.5 11h.01" />
    </svg>
  );
}

/* ---------- Markdown mínimo (negritas, cursivas, código, listas) sin HTML crudo ---------- */

function inline(text: string): ReactNode[] {
  const out: ReactNode[] = [];
  const re = /(\*\*[^*]+\*\*|`[^`]+`|\*[^*\s][^*]*\*|_[^_\s][^_]*_)/g;
  let last = 0, k = 0;
  for (const m of text.matchAll(re)) {
    if (m.index! > last) out.push(text.slice(last, m.index));
    const t = m[0];
    if (t.startsWith("**")) out.push(<strong key={k++} className="font-bold text-ink">{t.slice(2, -2)}</strong>);
    else if (t.startsWith("`")) out.push(<code key={k++} className="rounded bg-raised px-1 py-0.5 text-[0.9em] text-spark">{t.slice(1, -1)}</code>);
    else out.push(<em key={k++}>{t.slice(1, -1)}</em>);
    last = m.index! + t.length;
  }
  if (last < text.length) out.push(text.slice(last));
  return out;
}

function Markdown({ text }: { text: string }) {
  const blocks: ReactNode[] = [];
  const lines = text.replace(/\r/g, "").split("\n");
  let i = 0, k = 0;
  while (i < lines.length) {
    const line = lines[i];
    if (!line.trim()) { i++; continue; }
    const ul = /^\s*[-*•]\s+/, ol = /^\s*\d+[.)]\s+/;
    if (ul.test(line) || ol.test(line)) {
      const ordered = ol.test(line), re = ordered ? ol : ul, items: string[] = [];
      while (i < lines.length && re.test(lines[i])) items.push(lines[i++].replace(re, ""));
      const cls = `grid gap-1.5 pl-5 ${ordered ? "list-decimal marker:font-bold marker:text-rec" : "list-disc marker:text-rec"}`;
      blocks.push(ordered
        ? <ol key={k++} className={cls}>{items.map((t, j) => <li key={j}>{inline(t)}</li>)}</ol>
        : <ul key={k++} className={cls}>{items.map((t, j) => <li key={j}>{inline(t)}</li>)}</ul>);
      continue;
    }
    const h = /^#{1,4}\s+(.*)/.exec(line);
    if (h) { blocks.push(<p key={k++} className="font-bold text-ink">{inline(h[1])}</p>); i++; continue; }
    const para: string[] = [];
    while (i < lines.length && lines[i].trim() && !ul.test(lines[i]) && !ol.test(lines[i]) && !/^#{1,4}\s/.test(lines[i])) para.push(lines[i++]);
    blocks.push(<p key={k++}>{para.flatMap((p, j) => (j ? [<br key={`b${j}`} />, ...inline(p)] : inline(p)))}</p>);
  }
  return <div className="grid gap-3 leading-relaxed">{blocks}</div>;
}

/* ---------- Pestaña de chat ---------- */

type Msg = { role: "user" | "model"; content: string };
type ChatItem = { id: string; title: string; updated_at: string };

const GENERAL = [
  "¿Qué debería publicar esta semana?",
  "Revisa mi bio y dame 3 versiones mejores",
  "¿Por qué crees que mi último video no funcionó?",
  "Dame 5 ganchos para mi nicho",
];
const ABOUT = [
  "Explícame el puntaje en palabras simples",
  "Reescribe el gancho en 3 versiones distintas",
  "¿Cuál de las mejoras hago primero y cómo?",
  "Hazlo más corto y más directo",
];

export function ChatTab() {
  const { user } = useTikTok();
  const { pending, take } = useAsk();
  const [enabled, setEnabled] = useState(true);
  const [chats, setChats] = useState<ChatItem[] | null>(null);
  const [chatId, setChatId] = useState<string | null>(null);
  const [context, setContext] = useState<AskContext | null>(null);
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [loadingChat, setLoadingChat] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const scroller = useRef<HTMLDivElement>(null);
  const box = useRef<HTMLTextAreaElement>(null);

  const refresh = useCallback(() => {
    fetch("/api/chat").then((r) => r.json()).then((j) => { setEnabled(j.enabled !== false); setChats(j.chats ?? []); }).catch(() => setChats([]));
  }, []);
  useEffect(() => { refresh(); }, [refresh]);

  // Llegó un análisis desde "Hablar con el coach": empezar conversación nueva sobre él.
  useEffect(() => {
    if (!pending) return;
    Promise.resolve().then(() => { const c = take(); setChatId(null); setMsgs([]); setError(null); setContext(c); box.current?.focus(); });
  }, [pending, take]);

  useEffect(() => { scroller.current?.scrollTo({ top: scroller.current.scrollHeight, behavior: "smooth" }); }, [msgs]);

  function newChat() { setChatId(null); setMsgs([]); setContext(null); setError(null); box.current?.focus(); }

  async function open(id: string) {
    if (busy) return;
    setLoadingChat(true); setError(null); setChatId(id);
    try {
      const r = await fetch(`/api/chat?id=${id}`);
      const j = await r.json();
      if (!r.ok) throw new Error(j.error);
      setMsgs(j.messages); setContext(j.context);
    } catch (e) { setError(e instanceof Error ? e.message : String(e)); }
    finally { setLoadingChat(false); }
  }

  async function del(id: string) {
    await fetch(`/api/chat?id=${id}`, { method: "DELETE" });
    if (id === chatId) newChat();
    setChats((c) => c?.filter((x) => x.id !== id) ?? null);
  }

  async function send(text: string) {
    const message = text.trim();
    if (!message || busy) return;
    setInput(""); setError(null); setBusy(true);
    const history = msgs;
    setMsgs([...history, { role: "user", content: message }, { role: "model", content: "" }]);
    try {
      const r = await fetch("/api/chat", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message, chatId, context, history: chatId ? undefined : history }),
      });
      if (!r.ok || !r.body) {
        const j = await r.json().catch(() => ({}));
        throw new Error(j.error || `Error ${r.status}`);
      }
      const id = r.headers.get("X-Chat-Id");
      if (id && id !== chatId) setChatId(id);
      const reader = r.body.getReader(), dec = new TextDecoder();
      let acc = "";
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        acc += dec.decode(value, { stream: true });
        setMsgs((m) => [...m.slice(0, -1), { role: "model", content: acc }]);
      }
      if (id) refresh();
    } catch (e) {
      setMsgs((m) => (m.at(-1)?.role === "model" && !m.at(-1)?.content ? m.slice(0, -2) : m));
      setInput(message);
      setError(e instanceof Error ? e.message : String(e));
    } finally { setBusy(false); }
  }

  const suggestions = context ? ABOUT : GENERAL;
  const empty = !msgs.length && !loadingChat;

  return (
    <div className="grid gap-4 lg:grid-cols-[15rem_1fr]">
      {/* Conversaciones */}
      <aside className="glass rise grid content-start gap-2 rounded-2xl p-3 lg:max-h-[72vh] lg:overflow-y-auto">
        <button type="button" onClick={newChat} className="flex items-center justify-center gap-2 rounded-xl bg-brand px-3 py-2.5 font-semibold text-white glow transition hover:brightness-110">
          <span className="text-lg leading-none">+</span> Nueva conversación
        </button>
        {!enabled && <p className="px-1 text-xs text-mute">Sin base de datos: las conversaciones no se guardan.</p>}
        {chats === null && [0, 1, 2].map((i) => <div key={i} className="skeleton h-10" />)}
        <div className="flex gap-2 overflow-x-auto lg:grid lg:overflow-visible">
          {chats?.map((c) => (
            <div key={c.id} className={`group flex min-w-[11rem] items-center gap-1 rounded-xl pr-1 transition lg:min-w-0 ${c.id === chatId ? "bg-raised ring-1 ring-rec/50" : "hover:bg-raised"}`}>
              <button type="button" onClick={() => open(c.id)} className="min-w-0 flex-1 px-3 py-2 text-left">
                <span className="block truncate text-sm font-medium">{c.title}</span>
                <span className="text-[11px] text-mute">{new Date(c.updated_at).toLocaleDateString("es-MX", { day: "numeric", month: "short" })}</span>
              </button>
              <button type="button" onClick={() => del(c.id)} aria-label="Borrar conversación" className="rounded-md p-1.5 text-mute opacity-60 transition hover:bg-bad/15 hover:text-bad group-hover:opacity-100">
                <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" aria-hidden><path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3" /></svg>
              </button>
            </div>
          ))}
        </div>
        {chats && !chats.length && enabled && <p className="px-1 text-sm text-mute">Aún no tienes conversaciones.</p>}
      </aside>

      {/* Conversación */}
      <section className="glass rise flex h-[72vh] min-h-[28rem] flex-col overflow-hidden rounded-2xl" style={{ ["--i" as string]: 1 }}>
        {context && (
          <div className="flex items-center gap-2 border-b border-rule bg-raised/50 px-4 py-2.5 text-sm">
            <span className="rounded-md bg-rec/15 px-2 py-0.5 text-xs font-bold text-rec">Contexto</span>
            <span className="min-w-0 flex-1 truncate text-graphite">{context.label}</span>
            {!chatId && <button type="button" onClick={() => setContext(null)} className="text-xs text-mute hover:text-ink">Quitar</button>}
          </div>
        )}

        <div ref={scroller} className="flex-1 overflow-y-auto px-4 py-5 md:px-6">
          {loadingChat && <div className="grid gap-4">{[0, 1, 2].map((i) => <div key={i} className={`skeleton h-16 ${i % 2 ? "ml-auto w-2/3" : "w-3/4"}`} />)}</div>}
          {empty && (
            <div className="rise mx-auto flex max-w-lg flex-col items-center gap-4 py-6 text-center">
              <div className="relative h-20 w-20">
                <span aria-hidden className="absolute inset-2 rounded-full bg-rec/40 blur-2xl" />
                <Image src="/logo-mark.png" alt="" fill sizes="80px" className="rounded-2xl object-contain" />
              </div>
              <div>
                <p className="display text-3xl">{context ? "Hablemos de este análisis" : user ? `¿En qué te ayudo, @${user.username}?` : "¿En qué te ayudo hoy?"}</p>
                <p className="mt-2 text-graphite">
                  {context
                    ? "Pregúntame lo que no quedó claro o pídeme cambios: otro gancho, un caption distinto, un guion más corto…"
                    : "Conozco tu cuenta y tus últimos análisis. Pídeme aclaraciones, ideas o que reescriba lo que necesites."}
                </p>
              </div>
              <div className="flex flex-wrap justify-center gap-2">
                {suggestions.map((s, i) => (
                  <button key={s} type="button" onClick={() => send(s)} style={{ ["--i" as string]: i + 2 }}
                    className="rise rounded-full border border-rule bg-raised/70 px-3.5 py-2 text-sm transition hover:-translate-y-0.5 hover:border-rec hover:text-ink">
                    {s}
                  </button>
                ))}
              </div>
            </div>
          )}
          <div className="grid gap-4">
            {msgs.map((m, i) =>
              m.role === "user" ? (
                <div key={i} className="rise ml-auto max-w-[85%] whitespace-pre-wrap rounded-2xl rounded-br-md bg-brand px-4 py-2.5 text-white shadow-lg">{m.content}</div>
              ) : (
                <div key={i} className="rise flex max-w-[92%] gap-3">
                  <Image src="/logo-mark.png" alt="" width={32} height={32} className={`mt-0.5 h-8 w-8 shrink-0 rounded-lg ${busy && i === msgs.length - 1 ? "boom" : ""}`} />
                  <div className="min-w-0 flex-1 rounded-2xl rounded-tl-md border border-rule bg-raised/60 px-4 py-3">
                    {m.content ? <Markdown text={m.content} /> : (
                      <span className="flex gap-1.5 py-1.5" aria-label="Escribiendo">
                        {[0, 1, 2].map((d) => <span key={d} className="typing h-2 w-2 rounded-full bg-flame" style={{ animationDelay: `${d * 150}ms` }} />)}
                      </span>
                    )}
                    {m.content && !(busy && i === msgs.length - 1) && <div className="mt-2 flex justify-end"><Copy text={m.content} /></div>}
                  </div>
                </div>
              ),
            )}
          </div>
        </div>

        <div className="border-t border-rule p-3 md:p-4">
          <ErrorBox error={error} />
          <form className="mt-0 flex items-end gap-2" onSubmit={(e) => { e.preventDefault(); send(input); }}>
            <textarea
              ref={box}
              value={input}
              onChange={(e) => { setInput(e.target.value); e.target.style.height = "auto"; e.target.style.height = `${Math.min(e.target.scrollHeight, 160)}px`; }}
              onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); send(input); } }}
              rows={1}
              placeholder={context ? "Ej. ¿por qué me bajaste puntos en el gancho?" : "Escribe tu pregunta o pide un cambio…"}
              className="max-h-40 min-h-[3rem] flex-1 resize-none rounded-xl border border-rule bg-surface px-4 py-3 text-ink placeholder:text-mute focus:border-rec focus:outline-none focus:ring-2 focus:ring-rec/20"
            />
            <button type="submit" disabled={busy || !input.trim()} aria-label="Enviar"
              className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-brand text-white glow transition hover:brightness-110 disabled:opacity-40">
              <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M5 12h14M13 6l6 6-6 6" /></svg>
            </button>
          </form>
          <p className="mt-2 text-center text-[11px] text-mute">Enter para enviar · Shift + Enter para salto de línea</p>
        </div>
      </section>
    </div>
  );
}
