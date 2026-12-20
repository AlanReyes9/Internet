"use client";
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import Image from "next/image";
import { Copy, ErrorBox } from "./ui";
import { fmt, TikTokVideoPicker, useTikTok, type TikTokVideo } from "./tiktok";
import { uploadVideo } from "./upload";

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

type Attach = { kind: "tiktok"; video: TikTokVideo } | { kind: "file"; file: File; from?: TikTokVideo };
const attachLabel = (a: Attach) =>
  a.kind === "tiktok" ? `TikTok: ${(a.video.title || a.video.video_description || "video sin texto").replace(/\s+/g, " ").slice(0, 80)}` : a.from ? `TikTok: ${(a.from.title || a.from.video_description || "video").replace(/\s+/g, " ").slice(0, 70)} (archivo)` : a.file.name.slice(0, 100);

function VideoIcon({ className = "h-5 w-5" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth={1.9} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M4 5h11a1 1 0 0 1 1 1v12a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1Zm12 5 5-3v10l-5-3" />
    </svg>
  );
}

/** Mensaje del usuario; si trae video adjunto ("[[video:…]]") lo muestra como etiqueta. */
function UserBubble({ content }: { content: string }) {
  const m = /^\[\[video:(.+?)\]\]\n?/.exec(content);
  const text = m ? content.slice(m[0].length) : content;
  return (
    <div className="rise ml-auto grid max-w-[85%] justify-items-end gap-1.5">
      {m && (
        <span className="inline-flex max-w-full items-center gap-2 rounded-xl border border-rec/40 bg-rec/15 px-3 py-1.5 text-sm font-medium text-ink">
          <VideoIcon className="h-4 w-4 shrink-0 text-rec" /><span className="truncate">{m[1]}</span>
        </span>
      )}
      {text && <div className="whitespace-pre-wrap rounded-2xl rounded-br-md bg-brand px-4 py-2.5 text-white shadow-lg">{text}</div>}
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
  "Créame un guion para mi próximo video",
  "Arma mi plan de contenido de esta semana",
  "¿Cómo viralizo mi próximo video paso a paso?",
  "Ideas basadas en lo que mejor me funciona",
  "Dame 5 ganchos para mi nicho",
  "Revisa mi bio y dame 3 versiones mejores",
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
  const [attach, setAttach] = useState<Attach | null>(null);
  const [menu, setMenu] = useState(false);
  const [picker, setPicker] = useState(false);
  const [stage, setStage] = useState("");
  const fileInput = useRef<HTMLInputElement>(null);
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
    const att = attach;
    if ((!message && !att) || busy) return;
    setInput(""); setError(null); setBusy(true); setAttach(null); setMenu(false);
    const history = msgs;
    const shown = att ? `[[video:${attachLabel(att)}]]\n${message}` : message;
    setMsgs([...history, { role: "user", content: shown }, { role: "model", content: "" }]);
    try {
      let payload: unknown = null;
      if (att?.kind === "tiktok") {
        payload = { type: "tiktok", id: att.video.id };
        setStage("Revisando las métricas de tu video…");
      } else if (att?.kind === "file") {
        const name = await uploadVideo(att.file, setStage);
        payload = { type: "file", file: name, name: att.from ? attachLabel({ kind: "tiktok", video: att.from }) : att.file.name, tiktokId: att.from?.id };
        setStage("Viendo tu video (puede tardar 1-2 min)…");
      }
      const r = await fetch("/api/chat", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message, chatId, context, attach: payload, history: chatId ? undefined : history }),
      });
      setStage("");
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
      setInput(message); setAttach(att);
      setError(e instanceof Error ? e.message : String(e));
    } finally { setBusy(false); setStage(""); }
  }

  function pickFile(f?: File | null) {
    if (!f) return;
    if (!f.type.startsWith("video/")) { setError("Elige un archivo de video (MP4, MOV o WEBM)."); return; }
    setAttach((a) => ({ kind: "file", file: f, from: a?.kind === "tiktok" ? a.video : undefined })); setMenu(false); box.current?.focus();
  }
  function openVideos() { setMenu(false); if (user) setPicker(true); else fileInput.current?.click(); }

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
        <div className="scroll-x flex gap-2 overflow-x-auto lg:grid lg:overflow-visible">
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
                {!context && (
                  <button type="button" onClick={openVideos}
                    className="rise inline-flex items-center gap-2 rounded-full bg-brand px-3.5 py-2 text-sm font-semibold text-white glow transition hover:-translate-y-0.5">
                    <VideoIcon className="h-4 w-4" /> {user ? "Analiza uno de mis videos" : "Analiza un video"}
                  </button>
                )}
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
                <UserBubble key={i} content={m.content} />
              ) : (
                <div key={i} className="rise flex max-w-[92%] gap-3">
                  <Image src="/logo-mark.png" alt="" width={32} height={32} className={`mt-0.5 h-8 w-8 shrink-0 rounded-lg ${busy && i === msgs.length - 1 ? "boom" : ""}`} />
                  <div className="min-w-0 flex-1 rounded-2xl rounded-tl-md border border-rule bg-raised/60 px-4 py-3">
                    {m.content ? <Markdown text={m.content} /> : (
                      <span className="flex items-center gap-1.5 py-1.5" aria-label="Escribiendo">
                        {stage && i === msgs.length - 1 && <span className="mr-2 text-sm text-graphite">{stage}</span>}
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
          {attach && (
            <div className="rise mb-2 flex items-center gap-3 rounded-xl border border-rec/40 bg-rec/10 p-2 pr-3">
              {attach.kind === "tiktok" && attach.video.cover_image_url
                // eslint-disable-next-line @next/next/no-img-element
                ? <img src={attach.video.cover_image_url} alt="" className="h-14 w-10 rounded-md object-cover" />
                : <span className="flex h-14 w-10 items-center justify-center rounded-md bg-raised text-rec"><VideoIcon /></span>}
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-semibold">{attachLabel(attach)}</p>
                <p className="text-xs text-graphite">
                  {attach.kind === "tiktok"
                    ? `${fmt(attach.video.view_count)} vistas · métricas reales y portada`
                    : `${(attach.file.size / 1048576).toFixed(1)} MB · la IA verá el video completo${attach.from ? " + sus métricas" : ""}`}
                </p>
                {attach.kind === "tiktok" && (
                  <p className="mt-1 flex flex-wrap gap-x-3 text-xs">
                    <button type="button" onClick={() => fileInput.current?.click()} className="font-semibold text-rec hover:underline">Subir el archivo para que lo vea completo</button>
                    {attach.video.share_url && <a href={attach.video.share_url} target="_blank" rel="noreferrer" className="text-graphite hover:text-ink">Abrir en TikTok ↗</a>}
                  </p>
                )}
              </div>
              <button type="button" onClick={() => setAttach(null)} aria-label="Quitar video" className="rounded-md px-2 py-1 text-mute hover:bg-raised hover:text-ink">✕</button>
            </div>
          )}
          <input ref={fileInput} type="file" accept="video/*" hidden onChange={(e) => { pickFile(e.currentTarget.files?.[0]); e.currentTarget.value = ""; }} />
          <form className="relative mt-0 flex items-end gap-2" onSubmit={(e) => { e.preventDefault(); send(input); }}
            onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); pickFile(e.dataTransfer.files?.[0]); }}>
            <button type="button" onClick={() => setMenu((x) => !x)} disabled={busy} aria-label="Adjuntar video" aria-expanded={menu}
              className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border transition disabled:opacity-40 ${menu ? "border-rec bg-rec/15 text-rec" : "border-rule bg-raised text-graphite hover:border-graphite hover:text-ink"}`}>
              <VideoIcon />
            </button>
            {menu && (
              <div className="rise absolute bottom-14 left-0 z-20 grid w-72 gap-1 rounded-2xl border border-rule bg-raised p-2 shadow-2xl">
                {user && (
                  <button type="button" onClick={() => { setMenu(false); setPicker(true); }} className="flex items-start gap-3 rounded-xl p-2.5 text-left hover:bg-surface">
                    <span className="mt-0.5 text-rec"><VideoIcon /></span>
                    <span><span className="block font-semibold">Uno de mis videos de TikTok</span><span className="text-xs text-graphite">Con sus vistas, likes y comentarios reales</span></span>
                  </button>
                )}
                <button type="button" onClick={() => { setMenu(false); fileInput.current?.click(); }} className="flex items-start gap-3 rounded-xl p-2.5 text-left hover:bg-surface">
                  <span className="mt-0.5 text-flame"><svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth={1.9} strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M12 16V4m0 0-4 4m4-4 4 4M4 16v3a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-3" /></svg></span>
                  <span><span className="block font-semibold">Subir un video</span><span className="text-xs text-graphite">La IA lo ve completo: imagen, audio y texto</span></span>
                </button>
              </div>
            )}
            <textarea
              ref={box}
              value={input}
              onChange={(e) => { setInput(e.target.value); e.target.style.height = "auto"; e.target.style.height = `${Math.min(e.target.scrollHeight, 160)}px`; }}
              onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); send(input); } }}
              rows={1}
              placeholder={attach ? "Opcional: ¿qué quieres que revise? (ej. el gancho)" : context ? "Ej. ¿por qué me bajaste puntos en el gancho?" : "Escribe, pide un cambio o adjunta un video…"}
              className="max-h-40 min-h-[3rem] flex-1 resize-none rounded-xl border border-rule bg-surface px-4 py-3 text-ink placeholder:text-mute focus:border-rec focus:outline-none focus:ring-2 focus:ring-rec/20"
            />
            <button type="submit" disabled={busy || (!input.trim() && !attach)} aria-label="Enviar"
              className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-brand text-white glow transition hover:brightness-110 disabled:opacity-40">
              <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M5 12h14M13 6l6 6-6 6" /></svg>
            </button>
          </form>
          <p className="mt-2 text-center text-[11px] text-mute">Enter para enviar · Shift + Enter para salto de línea · arrastra un video aquí para adjuntarlo</p>
        </div>
      </section>

      {picker && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/70 p-0 backdrop-blur-sm md:items-center md:p-6" onClick={() => setPicker(false)}>
          <div role="dialog" aria-modal="true" aria-label="Elige un video" onClick={(e) => e.stopPropagation()}
            className="glass rise flex max-h-[88vh] w-full max-w-3xl flex-col gap-4 overflow-hidden rounded-t-3xl p-5 md:rounded-3xl">
            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="display text-3xl">Elige un video</p>
                <p className="text-sm text-graphite">El coach lo analiza con sus métricas reales y su portada.</p>
              </div>
              <button type="button" onClick={() => setPicker(false)} aria-label="Cerrar" className="rounded-lg px-3 py-1.5 text-graphite hover:bg-raised hover:text-ink">✕</button>
            </div>
            <div className="overflow-y-auto pr-1">
              <TikTokVideoPicker onSelect={(v) => { setAttach({ kind: "tiktok", video: v }); setPicker(false); box.current?.focus(); }} />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
