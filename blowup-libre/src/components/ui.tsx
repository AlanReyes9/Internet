"use client";
import { useEffect, useRef, useState, type ReactNode } from "react";
import Image from "next/image";

export const PLATFORMS = ["TikTok", "Instagram Reels", "YouTube Shorts"];

export function Field({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return (
    <label className="flex flex-col gap-1.5">
      <span className="text-sm font-semibold text-ink">{label}</span>
      {children}
      {hint && <span className="text-xs text-mute">{hint}</span>}
    </label>
  );
}

export const inputCls =
  "w-full rounded-lg border border-rule bg-surface px-3 py-2.5 text-ink placeholder:text-mute transition-colors hover:border-graphite/40 focus:border-rec focus:ring-2 focus:ring-rec/20 focus:outline-none disabled:opacity-60";

export function PlatformSelect({ name = "platform" }: { name?: string }) {
  return (
    <select name={name} className={inputCls} defaultValue="TikTok">
      {PLATFORMS.map((p) => (
        <option key={p}>{p}</option>
      ))}
    </select>
  );
}

export function Button({
  loading, children, variant = "primary", type = "submit", onClick, disabled,
}: {
  loading?: boolean; children: ReactNode; variant?: "primary" | "ghost"; type?: "submit" | "button"; onClick?: () => void; disabled?: boolean;
}) {
  const base = "inline-flex items-center justify-center gap-2 rounded-xl px-5 py-3 font-semibold transition disabled:cursor-wait disabled:opacity-70 active:scale-[0.98]";
  const look = variant === "primary" ? "bg-brand glow text-white hover:brightness-110" : "border border-rule bg-raised text-ink hover:border-graphite";
  return (
    <button type={type} onClick={onClick} disabled={loading || disabled} className={`${base} ${look}`}>
      {loading && <span className="h-2.5 w-2.5 rounded-full bg-white rec-dot" aria-hidden />}
      {children}
    </button>
  );
}

/** Botón principal de un formulario; muestra "Analizando…" mientras trabaja. */
export function Submit({ loading, children }: { loading: boolean; children: ReactNode }) {
  return <Button loading={loading}>{loading ? "Analizando…" : children}</Button>;
}

export function ErrorBox({ error }: { error: string | null }) {
  if (!error) return null;
  return (
    <p role="alert" className="rounded-lg border-l-4 border-rec bg-rec/10 px-4 py-3 text-sm text-ink">
      {error}
    </p>
  );
}

/** Contenedor de herramienta (formulario). */
export function Panel({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <section className={`glass rise rounded-2xl p-5 md:p-6 ${className}`}>{children}</section>;
}

/** Bloque de resultado: título y contenido separados por una línea, sin tarjeta. */
export function Card({ title, children, className = "", aside }: { title?: string; children: ReactNode; className?: string; aside?: ReactNode }) {
  return (
    <section className={`border-t border-rule pt-4 ${className}`}>
      {(title || aside) && (
        <div className="mb-3 flex items-center justify-between gap-3">
          {title && <h3 className="text-base font-bold text-ink">{title}</h3>}
          {aside}
        </div>
      )}
      {children}
    </section>
  );
}

export const tone = (v: number) => (v >= 75 ? "text-good" : v >= 50 ? "text-warn" : "text-rec");

/**
 * Puntaje dibujado como barra de reproducción de video: la parte "reproducida" en rojo,
 * un cabezal en el valor y marcas cada 10 como en un timeline.
 */
export function Scrubber({ value, size = "sm" }: { value: number; size?: "sm" | "lg" }) {
  const v = Math.max(0, Math.min(100, Math.round(value ?? 0)));
  const lg = size === "lg";
  return (
    <div className={lg ? "pt-2" : ""} role="meter" aria-valuemin={0} aria-valuemax={100} aria-valuenow={v}>
      <div className={`relative w-full rounded-full bg-rule ${lg ? "h-2.5" : "h-1.5"}`}>
        <div className="scrub-fill bg-brand absolute inset-y-0 left-0 rounded-full" style={{ width: `${v}%` }} />
        <div
          className={`absolute top-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-surface bg-spark shadow-[0_0_12px_#ffc93c] ${lg ? "h-5 w-5" : "h-3 w-3"}`}
          style={{ left: `${v}%` }}
        />
      </div>
      {lg && (
        <div className="mt-2 flex justify-between text-[11px] text-mute tnum" aria-hidden>
          {[0, 25, 50, 75, 100].map((t) => <span key={t}>{t}</span>)}
        </div>
      )}
    </div>
  );
}

/** Puntaje principal: anillo degradado que se dibuja + cifra que cuenta hacia arriba. */
export function Score({ value, label }: { value: number; label?: string }) {
  const v = Math.max(0, Math.min(100, Math.round(value ?? 0)));
  const r = 52, len = 2 * Math.PI * r;
  return (
    <div className="flex items-center gap-4 md:flex-col md:items-start">
      <div className="relative h-36 w-36 shrink-0" role="meter" aria-valuemin={0} aria-valuemax={100} aria-valuenow={v} aria-label={label}>
        <svg viewBox="0 0 120 120" className="h-full w-full -rotate-90">
          <defs>
            <linearGradient id="score-grad" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#ffc93c" /><stop offset="45%" stopColor="#ff7a1a" /><stop offset="100%" stopColor="#ff2e7e" />
            </linearGradient>
          </defs>
          <circle cx="60" cy="60" r={r} fill="none" stroke="var(--color-rule)" strokeWidth="10" />
          <circle cx="60" cy="60" r={r} fill="none" stroke="url(#score-grad)" strokeWidth="10" strokeLinecap="round"
            className="ring-arc" strokeDasharray={len} strokeDashoffset={len * (1 - v / 100)} style={{ ["--len" as string]: len }} />
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <CountUp value={v} className={`display text-5xl ${tone(v)}`} />
          <span className="text-[11px] text-mute">de 100</span>
        </div>
      </div>
      {label && <p className="text-sm font-semibold uppercase tracking-wider text-graphite">{label}</p>}
    </div>
  );
}

/** Número que sube desde 0 hasta su valor la primera vez que aparece. */
export function CountUp({ value, className = "", format }: { value: number; className?: string; format?: (n: number) => string }) {
  const [n, setN] = useState(0);
  const from = useRef(0);
  useEffect(() => {
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const start = performance.now(), a = from.current, dur = reduced ? 1 : 1100;
    let raf = 0;
    const step = (t: number) => {
      const p = Math.min(1, (t - start) / dur), e = 1 - Math.pow(1 - p, 3);
      setN(a + (value - a) * e);
      if (p < 1) raf = requestAnimationFrame(step); else from.current = value;
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [value]);
  return <span className={`tnum ${className}`}>{format ? format(n) : Math.round(n)}</span>;
}

export function Skeleton({ className = "", style }: { className?: string; style?: React.CSSProperties }) {
  return <div className={`skeleton ${className}`} style={style} aria-hidden />;
}

/** Pantalla de espera mientras Gemini trabaja: logo que late, pasos que avanzan y esqueleto del resultado. */
export function AiLoader({ steps, stage }: { steps: string[]; stage?: string }) {
  const [i, setI] = useState(0);
  useEffect(() => {
    const t = setInterval(() => setI((x) => Math.min(x + 1, steps.length - 1)), 2600);
    return () => clearInterval(t);
  }, [steps.length]);
  return (
    <div className="grid gap-5" role="status" aria-live="polite">
      <section className="glass rise flex flex-col items-center gap-5 rounded-2xl p-6 text-center md:flex-row md:text-left">
        <div className="relative h-20 w-20 shrink-0">
          <span className="orbit absolute inset-0 rounded-full border-2 border-transparent border-t-rec border-r-flame" />
          <Image src="/logo-mark.png" alt="" width={80} height={80} className="boom rounded-full p-2" />
        </div>
        <div className="grid flex-1 gap-2">
          <p className="text-lg font-bold">{stage || steps[i]}</p>
          <ol className="flex flex-wrap justify-center gap-1.5 md:justify-start">
            {steps.map((s, k) => (
              <li key={s} className={`h-1.5 w-8 rounded-full transition-colors duration-500 ${k <= i ? "bg-brand" : "bg-rule"}`} title={s} />
            ))}
          </ol>
        </div>
      </section>
      <div className="grid gap-4 md:grid-cols-[15rem_1fr]">
        <Skeleton className="h-40" />
        <div className="grid gap-3"><Skeleton className="h-5 w-2/3" /><Skeleton className="h-4" /><Skeleton className="h-4 w-5/6" /><Skeleton className="h-4 w-1/2" /></div>
      </div>
      <div className="grid gap-4 md:grid-cols-3">{[0, 1, 2].map((k) => <Skeleton key={k} className="h-28" />)}</div>
    </div>
  );
}

/** Sub-puntaje compacto: nombre, cifra y barra. */
export function Metric({ label, value, children }: { label: string; value: number; children?: ReactNode }) {
  const v = Math.max(0, Math.min(100, Math.round(value ?? 0)));
  return (
    <div className="grid gap-2">
      <div className="flex items-baseline justify-between gap-2">
        <span className="text-sm font-semibold">{label}</span>
        <span className={`figure text-2xl ${tone(v)}`}>{v}</span>
      </div>
      <Scrubber value={v} />
      {children && <p className="text-sm text-graphite">{children}</p>}
    </div>
  );
}

export function List({ items }: { items?: string[] }) {
  if (!items?.length) return null;
  return (
    <ul className="grid gap-2">
      {items.map((x, i) => (
        <li key={i} className="relative pl-5 text-ink before:absolute before:left-0 before:top-[0.6em] before:h-1.5 before:w-1.5 before:rounded-full before:bg-brand">
          {x}
        </li>
      ))}
    </ul>
  );
}

export function Copy({ text, label = "Copiar" }: { text: string; label?: string }) {
  const [ok, setOk] = useState(false);
  return (
    <button
      type="button"
      onClick={() => navigator.clipboard.writeText(text).then(() => { setOk(true); setTimeout(() => setOk(false), 1500); })}
      className="shrink-0 rounded-md border border-rule px-2.5 py-1 text-xs font-semibold text-graphite transition-colors hover:border-ink hover:text-ink"
    >
      {ok ? "Copiado" : label}
    </button>
  );
}

export function Hashtags({ tags }: { tags?: string[] }) {
  if (!tags?.length) return null;
  const clean = tags.map((t) => "#" + t.replace(/^#+/, "").replace(/\s+/g, ""));
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      {clean.map((t) => (
        <span key={t} className="rounded-md bg-signal/10 px-2 py-0.5 text-sm font-medium text-signal">{t}</span>
      ))}
      <Copy text={clean.join(" ")} label="Copiar hashtags" />
    </div>
  );
}

/** Texto listo para pegar (caption, bio…). */
export function Quote({ text }: { text: string }) {
  return (
    <div className="flex items-start justify-between gap-3 rounded-lg border border-rule bg-surface px-4 py-3">
      <p className="whitespace-pre-wrap text-ink">{text}</p>
      <Copy text={text} />
    </div>
  );
}

export async function postJson<T>(url: string, data: unknown): Promise<T> {
  const res = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(data) });
  const json = await res.json().catch(() => ({ error: `Error ${res.status}` }));
  if (!res.ok) throw new Error(json.error || `Error ${res.status}`);
  return json as T;
}

export function formData(e: React.FormEvent<HTMLFormElement>) {
  return Object.fromEntries(new FormData(e.currentTarget).entries()) as Record<string, string>;
}
