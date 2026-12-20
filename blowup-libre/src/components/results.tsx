import { Card, Copy, Hashtags, List, Score } from "./ui";

type Scored = { score: number; feedback: string };
export type VideoResult = {
  score_viral: number; resumen: string; gancho: Scored; ritmo: Scored; audio_y_texto: Scored;
  retencion_prediccion: string; mejoras: string[]; ganchos_alternativos: string[]; caption: string; hashtags: string[]; cta: string;
};
export type IdeasResult = { ideas: { titulo: string; gancho: string; formato: string; por_que_funciona: string; dificultad: string }[] };
export type ScriptResult = {
  titulo: string; gancho: string; escenas: { tiempo: string; voz: string; visual: string }[]; cierre_cta: string;
  caption: string; hashtags: string[]; notas_de_edicion: string[];
};
export type ProfileResult = {
  puntuacion_perfil: number; fortalezas: string[]; oportunidades: string[]; bio_mejorada: string;
  pilares_de_contenido: { pilar: string; descripcion: string }[]; patrones_detectados: string[];
  plan_7_dias: { dia: string; idea: string; formato: string }[];
};

export function VideoView({ r }: { r: VideoResult }) {
  return (
    <div className="grid gap-4">
      <Card>
        <Score value={r.score_viral} label="potencial viral" />
        <p className="mt-2 text-zinc-300">{r.resumen}</p>
      </Card>
      <div className="grid gap-4 md:grid-cols-3">
        {([["Gancho", r.gancho], ["Ritmo", r.ritmo], ["Audio y texto", r.audio_y_texto]] as const).map(([t, s]) => (
          <Card key={t} title={t}>
            <Score value={s?.score} />
            <p className="mt-1 text-sm text-zinc-300">{s?.feedback}</p>
          </Card>
        ))}
      </div>
      <Card title="Predicción de retención"><p className="text-zinc-200">{r.retencion_prediccion}</p></Card>
      <Card title="Mejoras"><List items={r.mejoras} /></Card>
      <Card title="Ganchos alternativos"><List items={r.ganchos_alternativos} /></Card>
      <Card title="Caption">
        <div className="flex items-start justify-between gap-3"><p className="whitespace-pre-wrap text-zinc-200">{r.caption}</p><Copy text={r.caption} /></div>
        <div className="mt-3"><Hashtags tags={r.hashtags} /></div>
      </Card>
      <Card title="CTA"><p className="text-zinc-200">{r.cta}</p></Card>
    </div>
  );
}

export function IdeasView({ r }: { r: IdeasResult }) {
  return (
    <div className="grid gap-4 md:grid-cols-2">
      {r.ideas?.map((i, k) => (
        <Card key={k}>
          <div className="mb-1 flex items-center justify-between gap-2">
            <h4 className="font-bold text-zinc-100">{i.titulo}</h4>
            <span className="shrink-0 rounded-full bg-zinc-800 px-2 py-0.5 text-xs text-zinc-300">{i.dificultad}</span>
          </div>
          <p className="text-sm text-fuchsia-300">“{i.gancho}”</p>
          <p className="mt-2 text-xs uppercase tracking-wide text-zinc-500">{i.formato}</p>
          <p className="mt-1 text-sm text-zinc-300">{i.por_que_funciona}</p>
        </Card>
      ))}
    </div>
  );
}

export function ScriptView({ r }: { r: ScriptResult }) {
  const full = [r.gancho, ...r.escenas.map((e) => `[${e.tiempo}] ${e.voz}`), r.cierre_cta].join("\n");
  return (
    <div className="grid gap-4">
      <Card>
        <div className="flex items-start justify-between gap-3">
          <div>
            <h3 className="text-xl font-bold">{r.titulo}</h3>
            <p className="mt-1 text-fuchsia-300">Gancho: “{r.gancho}”</p>
          </div>
          <Copy text={full} />
        </div>
      </Card>
      <Card title="Escenas">
        <ol className="space-y-3">
          {r.escenas?.map((e, i) => (
            <li key={i} className="grid gap-1 border-l-2 border-fuchsia-500/50 pl-3 md:grid-cols-[80px_1fr_1fr] md:gap-3">
              <span className="font-mono text-sm text-zinc-400">{e.tiempo}</span>
              <span className="text-zinc-100">🎙️ {e.voz}</span>
              <span className="text-zinc-400">🎬 {e.visual}</span>
            </li>
          ))}
        </ol>
      </Card>
      <Card title="Cierre / CTA"><p>{r.cierre_cta}</p></Card>
      <Card title="Caption">
        <div className="flex items-start justify-between gap-3"><p className="whitespace-pre-wrap">{r.caption}</p><Copy text={r.caption} /></div>
        <div className="mt-3"><Hashtags tags={r.hashtags} /></div>
      </Card>
      <Card title="Notas de edición"><List items={r.notas_de_edicion} /></Card>
    </div>
  );
}

export function ProfileView({ r }: { r: ProfileResult }) {
  return (
    <div className="grid gap-4">
      <Card><Score value={r.puntuacion_perfil} label="puntuación del perfil" /></Card>
      <div className="grid gap-4 md:grid-cols-2">
        <Card title="Fortalezas"><List items={r.fortalezas} /></Card>
        <Card title="Oportunidades"><List items={r.oportunidades} /></Card>
      </div>
      <Card title="Bio mejorada">
        <div className="flex items-start justify-between gap-3"><p>{r.bio_mejorada}</p><Copy text={r.bio_mejorada} /></div>
      </Card>
      <Card title="Pilares de contenido">
        <ul className="space-y-2">{r.pilares_de_contenido?.map((p, i) => <li key={i}><b>{p.pilar}:</b> <span className="text-zinc-300">{p.descripcion}</span></li>)}</ul>
      </Card>
      <Card title="Patrones detectados"><List items={r.patrones_detectados} /></Card>
      <Card title="Plan de 7 días">
        <ol className="space-y-2">{r.plan_7_dias?.map((d, i) => <li key={i}><b className="text-fuchsia-300">{d.dia}</b> · {d.idea} <span className="text-zinc-500">({d.formato})</span></li>)}</ol>
      </Card>
    </div>
  );
}
