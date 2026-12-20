import type { ReactNode } from "react";
import { Card, Copy, Hashtags, List, Metric, Quote, Score } from "./ui";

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


/** Cabecera de un resultado: puntaje grande a la izquierda, veredicto y resumen a la derecha. */
function Summary({ score, label, badge, children }: { score: number; label: string; badge?: ReactNode; children: ReactNode }) {
  return (
    <section className="glass rise relative grid gap-6 overflow-hidden rounded-2xl p-5 md:grid-cols-[minmax(0,15rem)_1fr] md:p-6">
      <span aria-hidden className="pointer-events-none absolute -right-24 -top-24 h-64 w-64 rounded-full bg-rec/20 blur-3xl" />
      <Score value={score} label={label} />
      <div className="grid content-start gap-3">
        {badge}
        <div className="text-lg leading-relaxed text-ink">{children}</div>
      </div>
    </section>
  );
}

function Grid({ children }: { children: ReactNode }) {
  return <div className="grid gap-x-8 gap-y-6 md:grid-cols-2">{children}</div>;
}

function Result({ children }: { children: ReactNode }) {
  return <div className="rise grid gap-8" style={{ ["--i" as string]: 2 }}>{children}</div>;
}

function Techniques({ items, title = "Técnicas para viralizar" }: { items?: { tecnica: string; como_aplicarla: string; ejemplo?: string }[]; title?: string }) {
  if (!items?.length) return null;
  return (
    <Card title={title}>
      <div className="grid gap-px overflow-hidden rounded-xl border border-rule bg-rule md:grid-cols-2">
        {items.map((t, i) => (
          <div key={i} className="bg-surface p-4">
            <p className="font-bold text-ink">{t.tecnica}</p>
            <p className="mt-1 text-graphite">{t.como_aplicarla}</p>
            {t.ejemplo && <p className="mt-2 border-l-2 border-signal pl-3 text-sm text-ink">{t.ejemplo}</p>}
          </div>
        ))}
      </div>
    </Card>
  );
}

function Hooks({ items }: { items?: string[] }) {
  if (!items?.length) return null;
  return (
    <Card title="Ganchos alternativos">
      <ul className="grid gap-2">
        {items.map((h, i) => (
          <li key={i} className="flex items-start justify-between gap-3 rounded-lg border border-rule bg-surface px-4 py-3">
            <span className="font-medium">“{h}”</span>
            <Copy text={h} />
          </li>
        ))}
      </ul>
    </Card>
  );
}

function Publish({ caption, hashtags, cta }: { caption: string; hashtags: string[]; cta: string }) {
  return (
    <Card title="Listo para publicar">
      <div className="grid gap-3">
        <Quote text={caption} />
        <Hashtags tags={hashtags} />
        {cta && <p className="text-graphite"><span className="font-semibold text-ink">Llamado a la acción:</span> {cta}</p>}
      </div>
    </Card>
  );
}

export function VideoView({ r }: { r: VideoResult }) {
  return (
    <Result>
      <Summary score={r.score_viral} label="potencial viral">{r.resumen}</Summary>
      <div className="grid gap-6 md:grid-cols-3">
        <Metric label="Gancho" value={r.gancho?.score}>{r.gancho?.feedback}</Metric>
        <Metric label="Ritmo y edición" value={r.ritmo?.score}>{r.ritmo?.feedback}</Metric>
        <Metric label="Audio y texto" value={r.audio_y_texto?.score}>{r.audio_y_texto?.feedback}</Metric>
      </div>
      <Card title="Dónde se va la gente"><p>{r.retencion_prediccion}</p></Card>
      <Grid>
        <Card title="Qué mejorar"><List items={r.mejoras} /></Card>
        <Hooks items={r.ganchos_alternativos} />
      </Grid>
      <Techniques items={r.tecnicas_para_viralizar} title="Técnicas para este video" />
      <Publish caption={r.caption} hashtags={r.hashtags} cta={r.cta} />
    </Result>
  );
}

const VERDICT: Record<string, string> = {
  viral: "bg-good text-white",
  "por encima del promedio": "bg-good/15 text-good",
  promedio: "bg-warn/15 text-warn",
  "por debajo del promedio": "bg-rec/10 text-rec",
};

export function TikTokVideoView({ r }: { r: TikTokVideoResult }) {
  return (
    <Result>
      <Summary
        score={r.score_viral}
        label="potencial viral"
        badge={<span className={`w-fit rounded-full px-3 py-1 text-sm font-bold first-letter:uppercase ${VERDICT[r.veredicto] ?? "bg-paper"}`}>{r.veredicto}</span>}
      >
        {r.resumen}
      </Summary>
      <Card title="Por qué funcionó o no"><List items={r.por_que_funciono_o_no} /></Card>
      <div className="grid gap-6 md:grid-cols-3">
        <Metric label="Portada" value={r.portada?.score}>{r.portada?.feedback}</Metric>
        <Metric label="Título y caption" value={r.titulo_y_caption?.score}>{r.titulo_y_caption?.feedback}</Metric>
        <Metric label="Duración y formato" value={r.duracion_y_formato?.score}>{r.duracion_y_formato?.feedback}</Metric>
      </div>
      <Grid>
        <Card title="Retención estimada"><p>{r.retencion_estimada}</p></Card>
        <Card title="Cómo rehacerlo"><p>{r.como_rehacerlo}</p></Card>
      </Grid>
      <Grid>
        <Card title="Qué mejorar"><List items={r.mejoras} /></Card>
        <Hooks items={r.ganchos_alternativos} />
      </Grid>
      <Techniques items={r.tecnicas_para_viralizar} />
      <Publish caption={r.caption} hashtags={r.hashtags} cta={r.cta} />
    </Result>
  );
}

const LEVEL: Record<string, string> = { fácil: "text-good", media: "text-warn", difícil: "text-rec" };

export function IdeasView({ r }: { r: IdeasResult }) {
  return (
    <div className="grid gap-px overflow-hidden rounded-2xl border border-rule bg-rule md:grid-cols-2">
      {r.ideas?.map((i, k) => (
        <article key={k} className="grid content-start gap-2 bg-surface p-5">
          <div className="flex items-baseline justify-between gap-3">
            <h4 className="text-lg font-bold leading-snug">{i.titulo}</h4>
            <span className={`shrink-0 text-sm font-semibold first-letter:uppercase ${LEVEL[i.dificultad] ?? "text-graphite"}`}>{i.dificultad}</span>
          </div>
          <p className="border-l-2 border-rec pl-3 font-medium">“{i.gancho}”</p>
          <p className="text-sm text-graphite"><span className="font-semibold text-ink">Formato:</span> {i.formato}</p>
          <p className="text-sm text-graphite">{i.por_que_funciona}</p>
        </article>
      ))}
    </div>
  );
}

export function ScriptView({ r }: { r: ScriptResult }) {
  const full = [r.gancho, ...r.escenas.map((e) => `[${e.tiempo}] ${e.voz}`), r.cierre_cta].join("\n");
  return (
    <Result>
      <section className="glass grid gap-3 rounded-2xl p-5 md:p-6">
        <div className="flex items-start justify-between gap-3">
          <h3 className="display text-4xl">{r.titulo}</h3>
          <Copy text={full} label="Copiar guion" />
        </div>
        <p className="text-lg"><span className="font-semibold">Gancho:</span> “{r.gancho}”</p>
      </section>
      <Card title="Escenas">
        <ol className="relative grid gap-0 border-l-2 border-rule pl-0">
          {r.escenas?.map((e, i) => (
            <li key={i} className="relative grid gap-1 py-3 pl-6 md:grid-cols-[5.5rem_1fr_1fr] md:gap-5">
              <span className="absolute -left-[7px] top-[1.15rem] h-3 w-3 rounded-full border-2 border-surface bg-rec" aria-hidden />
              <span className="figure text-lg text-rec">{e.tiempo}</span>
              <span><span className="block text-xs font-semibold text-mute">Voz</span>{e.voz}</span>
              <span className="text-graphite"><span className="block text-xs font-semibold text-mute">En pantalla</span>{e.visual}</span>
            </li>
          ))}
        </ol>
      </Card>
      <Card title="Cierre"><p>{r.cierre_cta}</p></Card>
      <Publish caption={r.caption} hashtags={r.hashtags} cta="" />
      <Card title="Notas de edición"><List items={r.notas_de_edicion} /></Card>
    </Result>
  );
}

const PRIORITY: Record<string, string> = { alta: "bg-rec text-white", media: "bg-warn/15 text-warn", baja: "bg-paper text-graphite" };
const SCORE_LABELS = { bio_y_branding: "Bio y branding", ganchos: "Ganchos", consistencia: "Consistencia", engagement: "Engagement", claridad_de_nicho: "Claridad de nicho" };

export function ProfileView({ r }: { r: ProfileResult }) {
  return (
    <Result>
      <Summary score={r.puntuacion_perfil} label="salud del perfil">{r.resumen}</Summary>
      {r.metricas && (
        <section className="grid gap-px overflow-hidden rounded-2xl border border-rule bg-rule sm:grid-cols-2 lg:grid-cols-4">
          {([["Seguidores", r.metricas.seguidores], ["Engagement", r.metricas.engagement_estimado], ["Vistas promedio", r.metricas.promedio_de_vistas], ["Frecuencia", r.metricas.frecuencia_de_publicacion]] as const).map(([k, v]) => (
            <div key={k} className="bg-surface p-4">
              <p className="text-sm text-graphite">{k}</p>
              <p className="mt-1 break-words font-semibold leading-snug">{v}</p>
            </div>
          ))}
        </section>
      )}
      {r.metricas?.lectura && <p className="text-lg leading-relaxed">{r.metricas.lectura}</p>}
      {r.puntuaciones && (
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-5">
          {Object.entries(SCORE_LABELS).map(([k, label]) => (
            <Metric key={k} label={label} value={r.puntuaciones?.[k as keyof typeof SCORE_LABELS] ?? 0} />
          ))}
        </div>
      )}
      {!!r.mejoras?.length && (
        <Card title="Mejoras, de más a menos urgente">
          <ol className="grid gap-3">
            {r.mejoras.map((m, i) => (
              <li key={i} className="grid gap-3 rounded-xl border border-rule bg-surface p-4 md:grid-cols-[2.5rem_1fr]">
                <span className="display text-3xl text-mute">{i + 1}</span>
                <div className="grid gap-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className={`rounded px-2 py-0.5 text-xs font-bold first-letter:uppercase ${PRIORITY[m.prioridad] ?? PRIORITY.baja}`}>Prioridad {m.prioridad}</span>
                    <span className="font-bold">{m.area}</span>
                  </div>
                  <p className="text-graphite">{m.problema}</p>
                  <p className="font-medium">{m.accion}</p>
                  <p className="text-sm text-good">Impacto: {m.impacto_esperado}</p>
                </div>
              </li>
            ))}
          </ol>
        </Card>
      )}
      <Techniques items={r.tecnicas_para_viralizar} />
      <Grid>
        <Card title="Lo que ya haces bien"><List items={r.fortalezas} /></Card>
        <Card title="Oportunidades"><List items={r.oportunidades} /></Card>
      </Grid>
      {(r.analisis_bio || r.analisis_visual) && (
        <Grid>
          {r.analisis_bio && <Card title="Tu bio"><p>{r.analisis_bio}</p></Card>}
          {r.analisis_visual && <Card title="Portadas y estética"><p>{r.analisis_visual}</p></Card>}
        </Grid>
      )}
      <Card title="Bio sugerida">
        <div className="grid gap-2">
          <Quote text={r.bio_mejorada} />
          {r.bios_alternativas?.map((b, i) => <Quote key={i} text={b} />)}
        </div>
      </Card>
      {(!!r.mejores_publicaciones?.length || !!r.publicaciones_debiles?.length) && (
        <Grid>
          {!!r.mejores_publicaciones?.length && (
            <Card title="Lo que mejor te funcionó">
              <ul className="grid gap-3">{r.mejores_publicaciones.map((p, i) => <li key={i}><p className="font-semibold">{p.publicacion}</p><p className="text-graphite">{p.por_que_funciono}</p></li>)}</ul>
            </Card>
          )}
          {!!r.publicaciones_debiles?.length && (
            <Card title="Para rehacer">
              <ul className="grid gap-3">{r.publicaciones_debiles.map((p, i) => (
                <li key={i}><p className="font-semibold">{p.publicacion}</p><p className="text-graphite">{p.que_fallo}</p><p className="mt-1">{p.como_rehacerla}</p></li>
              ))}</ul>
            </Card>
          )}
        </Grid>
      )}
      <Grid>
        <Card title="Pilares de contenido">
          <ul className="grid gap-2">{r.pilares_de_contenido?.map((p, i) => <li key={i}><span className="font-semibold">{p.pilar}.</span> <span className="text-graphite">{p.descripcion}</span></li>)}</ul>
        </Card>
        <Card title="Patrones detectados"><List items={r.patrones_detectados} /></Card>
      </Grid>
      {r.horarios_recomendados && <Card title="Cuándo publicar"><p>{r.horarios_recomendados}</p></Card>}
      <Card title="Plan de 7 días">
        <ol className="grid gap-px overflow-hidden rounded-xl border border-rule bg-rule">
          {r.plan_7_dias?.map((d, i) => (
            <li key={i} className="grid gap-1 bg-surface p-4 md:grid-cols-[7rem_1fr]">
              <span className="font-bold text-rec">{d.dia}</span>
              <div>
                <p className="font-medium">{d.idea} <span className="font-normal text-graphite">({d.formato})</span></p>
                {d.gancho && <p className="text-graphite">“{d.gancho}”</p>}
              </div>
            </li>
          ))}
        </ol>
      </Card>
    </Result>
  );
}
