import { Card, Copy, Hashtags, List, Score } from "./ui";

type Scored = { score: number; feedback: string };
export type VideoResult = {
  score_viral: number; resumen: string; gancho: Scored; ritmo: Scored; audio_y_texto: Scored;
  retencion_prediccion: string; mejoras: string[]; ganchos_alternativos: string[]; tecnicas_para_viralizar?: { tecnica: string; como_aplicarla: string }[]; caption: string; hashtags: string[]; cta: string;
};
export type TikTokVideoResult = {
  score_viral: number; veredicto: string; resumen: string; por_que_funciono_o_no: string[];
  portada: Scored; titulo_y_caption: Scored; duracion_y_formato: Scored; retencion_estimada: string;
  mejoras: string[]; como_rehacerlo: string; ganchos_alternativos: string[];
  tecnicas_para_viralizar: { tecnica: string; como_aplicarla: string }[]; caption: string; hashtags: string[]; cta: string;
};
export type IdeasResult = { ideas: { titulo: string; gancho: string; formato: string; por_que_funciona: string; dificultad: string }[] };
export type ScriptResult = {
  titulo: string; gancho: string; escenas: { tiempo: string; voz: string; visual: string }[]; cierre_cta: string;
  caption: string; hashtags: string[]; notas_de_edicion: string[];
};
export type ProfileResult = {
  puntuacion_perfil: number; resumen?: string;
  puntuaciones?: Record<"bio_y_branding" | "ganchos" | "consistencia" | "engagement" | "claridad_de_nicho", number>;
  metricas?: { seguidores: string; engagement_estimado: string; frecuencia_de_publicacion: string; promedio_de_vistas: string; lectura: string };
  analisis_bio?: string; analisis_visual?: string;
  fortalezas: string[]; oportunidades: string[];
  mejoras?: { area: string; problema: string; accion: string; prioridad: "alta" | "media" | "baja"; impacto_esperado: string }[];
  tecnicas_para_viralizar?: { tecnica: string; como_aplicarla: string; ejemplo: string }[];
  bio_mejorada: string; bios_alternativas?: string[];
  mejores_publicaciones?: { publicacion: string; por_que_funciono: string }[];
  publicaciones_debiles?: { publicacion: string; que_fallo: string; como_rehacerla: string }[];
  pilares_de_contenido: { pilar: string; descripcion: string }[]; patrones_detectados: string[];
  horarios_recomendados?: string;
  plan_7_dias: { dia: string; idea: string; formato: string; gancho?: string }[];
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
      {!!r.tecnicas_para_viralizar?.length && (
        <Card title="Técnicas para viralizar este video">
          <ul className="space-y-2">{r.tecnicas_para_viralizar.map((t, i) => <li key={i}><b className="text-fuchsia-300">🔥 {t.tecnica}:</b> <span className="text-zinc-300">{t.como_aplicarla}</span></li>)}</ul>
        </Card>
      )}
      <Card title="Caption">
        <div className="flex items-start justify-between gap-3"><p className="whitespace-pre-wrap text-zinc-200">{r.caption}</p><Copy text={r.caption} /></div>
        <div className="mt-3"><Hashtags tags={r.hashtags} /></div>
      </Card>
      <Card title="CTA"><p className="text-zinc-200">{r.cta}</p></Card>
    </div>
  );
}

const VERDICT: Record<string, string> = {
  viral: "bg-emerald-500/20 text-emerald-300",
  "por encima del promedio": "bg-emerald-500/10 text-emerald-300",
  promedio: "bg-amber-500/15 text-amber-300",
  "por debajo del promedio": "bg-red-500/15 text-red-300",
};

export function TikTokVideoView({ r }: { r: TikTokVideoResult }) {
  return (
    <div className="grid gap-4">
      <Card>
        <div className="flex flex-wrap items-center gap-3">
          <Score value={r.score_viral} label="potencial viral" />
          <span className={`rounded-full px-3 py-1 text-sm font-semibold ${VERDICT[r.veredicto] ?? "bg-zinc-800"}`}>{r.veredicto}</span>
        </div>
        <p className="mt-2 text-zinc-300">{r.resumen}</p>
      </Card>
      <Card title="Por qué funcionó (o no)"><List items={r.por_que_funciono_o_no} /></Card>
      <div className="grid gap-4 md:grid-cols-3">
        {([["Portada", r.portada], ["Título y caption", r.titulo_y_caption], ["Duración y formato", r.duracion_y_formato]] as const).map(([t, s]) => (
          <Card key={t} title={t}><Score value={s?.score} /><p className="mt-1 text-sm text-zinc-300">{s?.feedback}</p></Card>
        ))}
      </div>
      <Card title="Retención estimada"><p className="text-zinc-200">{r.retencion_estimada}</p></Card>
      <Card title="Mejoras"><List items={r.mejoras} /></Card>
      <Card title="Cómo rehacerlo"><p className="text-zinc-200">{r.como_rehacerlo}</p></Card>
      <Card title="Ganchos alternativos"><List items={r.ganchos_alternativos} /></Card>
      {!!r.tecnicas_para_viralizar?.length && (
        <Card title="Técnicas para viralizar">
          <ul className="space-y-2">{r.tecnicas_para_viralizar.map((t, i) => <li key={i}><b className="text-fuchsia-300">🔥 {t.tecnica}:</b> <span className="text-zinc-300">{t.como_aplicarla}</span></li>)}</ul>
        </Card>
      )}
      <Card title="Caption mejorado">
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

const PRIORITY = { alta: "bg-red-500/15 text-red-300", media: "bg-amber-500/15 text-amber-300", baja: "bg-zinc-700/50 text-zinc-300" };
const SCORE_LABELS = { bio_y_branding: "Bio y branding", ganchos: "Ganchos", consistencia: "Consistencia", engagement: "Engagement", claridad_de_nicho: "Nicho" };

export function ProfileView({ r }: { r: ProfileResult }) {
  return (
    <div className="grid gap-4">
      <Card>
        <Score value={r.puntuacion_perfil} label="puntuación del perfil" />
        {r.resumen && <p className="mt-2 text-zinc-300">{r.resumen}</p>}
      </Card>
      {r.puntuaciones && (
        <div className="grid grid-cols-2 gap-3 md:grid-cols-5">
          {Object.entries(SCORE_LABELS).map(([k, label]) => {
            const v = Math.round(r.puntuaciones?.[k as keyof typeof SCORE_LABELS] ?? 0);
            return (
              <Card key={k}>
                <p className="text-xs text-zinc-400">{label}</p>
                <p className={`text-2xl font-black ${v >= 75 ? "text-emerald-400" : v >= 50 ? "text-amber-400" : "text-red-400"}`}>{v}</p>
                <div className="mt-1 h-1.5 rounded-full bg-zinc-800"><div className="h-1.5 rounded-full bg-gradient-to-r from-fuchsia-500 to-orange-400" style={{ width: `${v}%` }} /></div>
              </Card>
            );
          })}
        </div>
      )}
      {r.metricas && (
        <Card title="Métricas">
          <dl className="grid gap-2 text-sm md:grid-cols-2">
            <div><dt className="text-zinc-500">Seguidores</dt><dd>{r.metricas.seguidores}</dd></div>
            <div><dt className="text-zinc-500">Engagement estimado</dt><dd>{r.metricas.engagement_estimado}</dd></div>
            <div><dt className="text-zinc-500">Frecuencia</dt><dd>{r.metricas.frecuencia_de_publicacion}</dd></div>
            <div><dt className="text-zinc-500">Promedio de vistas</dt><dd>{r.metricas.promedio_de_vistas}</dd></div>
          </dl>
          <p className="mt-3 text-zinc-300">{r.metricas.lectura}</p>
        </Card>
      )}
      {!!r.mejoras?.length && (
        <Card title="Mejoras (por prioridad)">
          <ol className="space-y-3">
            {r.mejoras.map((m, i) => (
              <li key={i} className="rounded-xl border border-zinc-800 p-3">
                <div className="mb-1 flex flex-wrap items-center gap-2">
                  <span className={`rounded-full px-2 py-0.5 text-xs font-semibold uppercase ${PRIORITY[m.prioridad] ?? PRIORITY.baja}`}>{m.prioridad}</span>
                  <span className="font-semibold">{m.area}</span>
                </div>
                <p className="text-sm text-zinc-400">❌ {m.problema}</p>
                <p className="mt-1 text-zinc-100">✅ {m.accion}</p>
                <p className="mt-1 text-xs text-emerald-300">📈 {m.impacto_esperado}</p>
              </li>
            ))}
          </ol>
        </Card>
      )}
      {!!r.tecnicas_para_viralizar?.length && (
        <Card title="Técnicas para viralizar">
          <div className="grid gap-3 md:grid-cols-2">
            {r.tecnicas_para_viralizar.map((t, i) => (
              <div key={i} className="rounded-xl border border-fuchsia-500/30 bg-fuchsia-500/5 p-3">
                <p className="font-bold text-fuchsia-300">🔥 {t.tecnica}</p>
                <p className="mt-1 text-sm text-zinc-200">{t.como_aplicarla}</p>
                <p className="mt-2 text-sm italic text-zinc-400">Ejemplo: {t.ejemplo}</p>
              </div>
            ))}
          </div>
        </Card>
      )}
      <div className="grid gap-4 md:grid-cols-2">
        <Card title="Fortalezas"><List items={r.fortalezas} /></Card>
        <Card title="Oportunidades"><List items={r.oportunidades} /></Card>
      </div>
      {(r.analisis_bio || r.analisis_visual) && (
        <div className="grid gap-4 md:grid-cols-2">
          {r.analisis_bio && <Card title="Bio"><p className="text-zinc-300">{r.analisis_bio}</p></Card>}
          {r.analisis_visual && <Card title="Estética y portadas"><p className="text-zinc-300">{r.analisis_visual}</p></Card>}
        </div>
      )}
      <Card title="Bio mejorada">
        <div className="flex items-start justify-between gap-3"><p className="font-medium">{r.bio_mejorada}</p><Copy text={r.bio_mejorada} /></div>
        {!!r.bios_alternativas?.length && (
          <ul className="mt-3 space-y-2 text-sm text-zinc-300">
            {r.bios_alternativas.map((b, i) => <li key={i} className="flex items-start justify-between gap-3"><span>{b}</span><Copy text={b} /></li>)}
          </ul>
        )}
      </Card>
      {!!r.mejores_publicaciones?.length && (
        <Card title="Lo que mejor te funcionó">
          <ul className="space-y-2">{r.mejores_publicaciones.map((p, i) => <li key={i}><b>{p.publicacion}</b> <span className="text-zinc-300">— {p.por_que_funciono}</span></li>)}</ul>
        </Card>
      )}
      {!!r.publicaciones_debiles?.length && (
        <Card title="Publicaciones para rehacer">
          <ul className="space-y-3">{r.publicaciones_debiles.map((p, i) => (
            <li key={i}><b>{p.publicacion}</b><p className="text-sm text-zinc-400">Falló: {p.que_fallo}</p><p className="text-sm text-zinc-200">Rehazla así: {p.como_rehacerla}</p></li>
          ))}</ul>
        </Card>
      )}
      <Card title="Pilares de contenido">
        <ul className="space-y-2">{r.pilares_de_contenido?.map((p, i) => <li key={i}><b>{p.pilar}:</b> <span className="text-zinc-300">{p.descripcion}</span></li>)}</ul>
      </Card>
      <Card title="Patrones detectados"><List items={r.patrones_detectados} /></Card>
      {r.horarios_recomendados && <Card title="Horarios recomendados"><p className="text-zinc-300">{r.horarios_recomendados}</p></Card>}
      <Card title="Plan de 7 días">
        <ol className="space-y-2">{r.plan_7_dias?.map((d, i) => (
          <li key={i}><b className="text-fuchsia-300">{d.dia}</b> · {d.idea} <span className="text-zinc-500">({d.formato})</span>{d.gancho && <p className="text-sm text-zinc-400">Gancho: “{d.gancho}”</p>}</li>
        ))}</ol>
      </Card>
    </div>
  );
}
