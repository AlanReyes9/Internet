"use client";
import { useState, type ReactNode } from "react";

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
  "w-full rounded-lg border border-rule bg-surface px-3 py-2.5 text-ink placeholder:text-mute transition-colors hover:border-graphite/40 focus:border-ink focus:outline-none disabled:opacity-60";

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
  const base = "inline-flex items-center justify-center gap-2 rounded-lg px-5 py-3 font-semibold transition-colors disabled:cursor-wait disabled:opacity-70";
  const look = variant === "primary" ? "bg-rec text-white hover:bg-rec-deep" : "border border-rule bg-surface text-ink hover:border-ink";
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
    <p role="alert" className="rounded-lg border-l-4 border-rec bg-rec/5 px-4 py-3 text-sm text-ink">
      {error}
    </p>
  );
}

/** Contenedor de herramienta (formulario). */
export function Panel({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <section className={`rounded-2xl border border-rule bg-surface p-5 md:p-6 ${className}`}>{children}</section>;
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
        <div className="scrub-fill absolute inset-y-0 left-0 rounded-full bg-rec" style={{ width: `${v}%` }} />
        <div
          className={`absolute top-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-surface bg-rec shadow ${lg ? "h-5 w-5" : "h-3 w-3"}`}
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

/** Puntaje principal: cifra grande condensada + barra de reproducción. */
export function Score({ value, label }: { value: number; label?: string }) {
  const v = Math.max(0, Math.min(100, Math.round(value ?? 0)));
  return (
    <div className="grid gap-1">
      <div className="flex items-end gap-2">
        <span className={`display text-7xl ${tone(v)}`}>{v}</span>
        <span className="mb-1.5 text-sm text-graphite">de 100{label ? `, ${label}` : ""}</span>
      </div>
      <Scrubber value={v} size="lg" />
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
        <li key={i} className="relative pl-5 text-ink before:absolute before:left-0 before:top-[0.6em] before:h-1.5 before:w-1.5 before:rounded-full before:bg-rec">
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
        <span key={t} className="rounded-md bg-signal/10 px-2 py-0.5 text-sm font-medium text-[#0b7f8e]">{t}</span>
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
