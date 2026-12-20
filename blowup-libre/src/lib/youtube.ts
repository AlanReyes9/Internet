// Datos públicos de un canal de YouTube con la API oficial (gratis, requiere YOUTUBE_API_KEY).
const API = "https://www.googleapis.com/youtube/v3";

export const youtubeConfigured = () => Boolean(process.env.YOUTUBE_API_KEY);

async function yt(path: string, params: Record<string, string>) {
  const url = new URL(`${API}/${path}`);
  for (const [k, v] of Object.entries(params)) url.searchParams.set(k, v);
  url.searchParams.set("key", process.env.YOUTUBE_API_KEY!);
  const res = await fetch(url, { cache: "no-store" });
  if (!res.ok) throw new Error(`YouTube API ${res.status}`);
  return res.json();
}

function isoToSeconds(iso: string) {
  const m = /PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?/.exec(iso) ?? [];
  return (+(m[1] ?? 0)) * 3600 + (+(m[2] ?? 0)) * 60 + +(m[3] ?? 0);
}

/** Devuelve un resumen en texto del canal y sus últimos videos, o null si no se encuentra. */
export async function youtubeProfile(handle: string): Promise<string | null> {
  const h = handle.replace(/^https?:\/\/(www\.)?youtube\.com\//, "").replace(/^@?/, "@").split(/[/?]/)[0];
  const ch = await yt("channels", { part: "snippet,statistics,contentDetails", forHandle: h });
  const c = ch.items?.[0];
  if (!c) return null;
  const uploads = c.contentDetails?.relatedPlaylists?.uploads;
  const pl = uploads ? await yt("playlistItems", { part: "contentDetails", playlistId: uploads, maxResults: "25" }) : { items: [] };
  const ids = (pl.items ?? []).map((i: { contentDetails: { videoId: string } }) => i.contentDetails.videoId).join(",");
  const vids = ids ? await yt("videos", { part: "snippet,statistics,contentDetails", id: ids }) : { items: [] };
  const lines = (vids.items ?? []).map(
    (v: { snippet: { title: string; publishedAt: string }; statistics: Record<string, string>; contentDetails: { duration: string } }, i: number) => {
      const s = v.statistics;
      return `${i + 1}. "${v.snippet.title}" · ${v.snippet.publishedAt.slice(0, 10)} · ${isoToSeconds(v.contentDetails.duration)} s · ${s.viewCount ?? "?"} vistas · ${s.likeCount ?? "?"} likes · ${s.commentCount ?? "?"} comentarios`;
    },
  );
  const st = c.statistics;
  return `DATOS REALES DEL CANAL (API oficial de YouTube):
Nombre: ${c.snippet.title} (${h})
Descripción: ${c.snippet.description || "(vacía)"}
Suscriptores: ${st.hiddenSubscriberCount ? "ocultos" : st.subscriberCount} · Videos: ${st.videoCount} · Vistas totales: ${st.viewCount}
Últimos videos:
${lines.join("\n")}`;
}
