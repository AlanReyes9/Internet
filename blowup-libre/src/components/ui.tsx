"use client";
import { useState, type ReactNode } from "react";

export const PLATFORMS = ["TikTok", "Instagram Reels", "YouTube Shorts"];

export function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="flex flex-col gap-1.5 text-sm">
      <span className="font-medium text-zinc-300">{label}</span>
      {children}
    </label>
  );
}

export const inputCls =
  "w-full rounded-xl border border-zinc-800 bg-zinc-900 px-3 py-2.5 text-zinc-100 placeholder:text-zinc-500 outline-none focus:border-fuchsia-500 focus:ring-2 focus:ring-fuchsia-500/30";

export function PlatformSelect({ name = "platform" }: { name?: string }) {
  return (
    <select name={name} className={inputCls} defaultValue="TikTok">
      {PLATFORMS.map((p) => (
        <option key={p}>{p}</option>
      ))}
    </select>
  );
}

export function Submit({ loading, children }: { loading: boolean; children: ReactNode }) {
  return (
    <button
      type="submit"
      disabled={loading}
      className="rounded-xl bg-gradient-to-r from-fuchsia-500 to-orange-400 px-5 py-3 font-semibold text-white shadow-lg shadow-fuchsia-500/20 transition hover:brightness-110 disabled:cursor-wait disabled:opacity-60"
    >
      {loading ? "Pensando…" : children}
    </button>
  );
}

export function ErrorBox({ error }: { error: string | null }) {
  if (!error) return null;
  return <p className="rounded-xl border border-red-500/40 bg-red-500/10 p-3 text-sm text-red-300">{error}</p>;
}

export function Card({ title, children, className = "" }: { title?: string; children: ReactNode; className?: string }) {
  return (
    <section className={`rounded-2xl border border-zinc-800 bg-zinc-900/60 p-4 ${className}`}>
      {title && <h3 className="mb-2 text-sm font-semibold uppercase tracking-wide text-zinc-400">{title}</h3>}
      {children}
    </section>
  );
}

export function Score({ value, label }: { value: number; label?: string }) {
  const v = Math.max(0, Math.min(100, Math.round(value ?? 0)));
  const color = v >= 75 ? "text-emerald-400" : v >= 50 ? "text-amber-400" : "text-red-400";
  return (
    <div className="flex items-baseline gap-1">
      <span className={`text-4xl font-black ${color}`}>{v}</span>
      <span className="text-zinc-500">/100</span>
      {label && <span className="ml-2 text-sm text-zinc-400">{label}</span>}
    </div>
  );
}

export function List({ items }: { items?: string[] }) {
  if (!items?.length) return null;
  return (
    <ul className="list-disc space-y-1 pl-5 text-zinc-200">
      {items.map((x, i) => (
        <li key={i}>{x}</li>
      ))}
    </ul>
  );
}

export function Copy({ text }: { text: string }) {
  const [ok, setOk] = useState(false);
  return (
    <button
      type="button"
      onClick={() => navigator.clipboard.writeText(text).then(() => { setOk(true); setTimeout(() => setOk(false), 1500); })}
      className="rounded-lg border border-zinc-700 px-2 py-1 text-xs text-zinc-300 hover:bg-zinc-800"
    >
      {ok ? "¡Copiado!" : "Copiar"}
    </button>
  );
}

export function Hashtags({ tags }: { tags?: string[] }) {
  if (!tags?.length) return null;
  const clean = tags.map((t) => "#" + t.replace(/^#+/, "").replace(/\s+/g, ""));
  return (
    <div className="flex flex-wrap items-center gap-2">
      {clean.map((t) => (
        <span key={t} className="rounded-full bg-fuchsia-500/15 px-2.5 py-1 text-xs text-fuchsia-300">{t}</span>
      ))}
      <Copy text={clean.join(" ")} />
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
