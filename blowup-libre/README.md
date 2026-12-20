# Blow Up Libre

Coach de viralidad gratis y de código abierto para TikTok, Reels y Shorts (alternativa libre a apps de pago tipo "Blow Up: Go Viral With AI"). Usa la capa gratuita de Gemini.

**Funciones**
- 🎬 **Analizar video**: puntaje viral, gancho, ritmo, audio/texto, predicción de retención, mejoras, ganchos alternativos, técnicas para viralizar ese video, caption, hashtags y CTA.
- 💡 **Ideas**: 8 ideas con gancho, formato y por qué funcionan.
- 📝 **Guion**: escenas con tiempo, voz y visual, CTA, caption y notas de edición.
- 👤 **Perfil completo**: auditoría a partir de capturas de pantalla del perfil (Gemini las lee), publicaciones pegadas y, en YouTube, datos reales del canal (API oficial). Da puntajes por área, métricas y engagement estimado, **mejoras priorizadas** (problema → acción → impacto), **técnicas para viralizar** con ejemplos, mejores y peores publicaciones, bio mejorada con alternativas, pilares, horarios y plan de 7 días. Sin scraping.
- 🕘 **Historial**: se guarda en Postgres (Neon) por navegador, con una cookie anónima. No hay cuentas.

**Stack:** Next.js 16 (App Router) + TypeScript + Tailwind 4 + `@google/genai` + Neon (`@neondatabase/serverless`). Desplegable en Vercel.

## Conectar TikTok (como Blow Up)

La pestaña Perfil tiene **“Conectar con TikTok”** (Login Kit + Display API oficiales, solo lectura). Con la cuenta conectada se leen el perfil, las estadísticas (seguidores, likes, videos) y los últimos 40 videos con vistas, likes, comentarios y compartidos. Además se mandan a Gemini las portadas de los videos con más vistas.

1. Crea una app en https://developers.tiktok.com (*Manage apps → Connect an app*).
2. Agrega los productos **Login Kit** y **Display API**, con los scopes `user.info.basic`, `user.info.profile`, `user.info.stats` y `video.list`.
3. En Login Kit registra el Redirect URI: `https://blowup-libre.vercel.app/api/tiktok/callback`.
4. Llena URL de la web, términos (`/terminos`) y privacidad (`/privacidad`). Ya vienen incluidas en la app.
5. Copia **Client key** y **Client secret** a Vercel como `TIKTOK_CLIENT_KEY` y `TIKTOK_CLIENT_SECRET` (opcional: `TIKTOK_REDIRECT_URI`).
6. Mientras la app no esté aprobada por TikTok, funciona en **Sandbox**: agrega tu cuenta como *target user* para poder iniciar sesión. Para que cualquiera la use, envíala a revisión.

**Con la cuenta conectada todo es automático:**
- *Perfil:* un botón (y se ejecuta solo justo después de conectar). El nicho se deduce de tus videos; no hay que escribir nada.
- *Analizar video:* aparece una cuadrícula con tus videos publicados. Al elegir uno se analiza al instante con sus métricas reales comparadas con la mediana de tu cuenta, más su portada y su texto. La API de TikTok no entrega el archivo del video; para que Gemini también lo vea, sube el archivo original y el análisis combina video y métricas.

Los tokens se guardan cifrados (AES-256-GCM) en una cookie `httpOnly` y se refrescan solos.

## Correr en local

```bash
cp .env.example .env.local   # pega tu GEMINI_API_KEY (gratis en https://aistudio.google.com/apikey)
npm install
npm run dev                  # http://localhost:3000
```

`DATABASE_URL` y `YOUTUBE_API_KEY` son opcionales; la tabla `history` se crea sola la primera vez.

## Desplegar en Vercel

1. Importa el repo en Vercel con **Root Directory** = `blowup-libre`.
2. Agrega `GEMINI_API_KEY` en *Settings → Environment Variables*.
3. Para el historial: *Storage → Neon → Connect* al proyecto (crea `DATABASE_URL`).

### ¿Cómo se sube el video sin chocar con el límite de 4.5 MB de Vercel?
El servidor abre una **sesión de subida resumible** en la Files API de Gemini (`/api/upload-session`) y devuelve solo la URL de subida. El navegador envía el video directo a Gemini, así que el archivo no pasa por la función y la API key nunca llega al navegador. Después `/api/analyze-video` espera a que el archivo esté `ACTIVE`, lo analiza con `responseJsonSchema` (JSON garantizado) y lo borra.

## API

| Ruta | Entrada (JSON) |
|---|---|
| `POST /api/upload-session` | `fileName`, `mimeType`, `size` → `{ uploadUrl }` |
| `POST /api/analyze-video` | `file` (`files/...`), `niche`, `platform` |
| `POST /api/ideas` | `niche`, `audience`, `platform`, `goal` |
| `POST /api/script` | `idea`, `niche`, `duration`, `tone`, `platform` |
| `POST /api/profile` | `handle`, `platform`, `niche`, `bio`, `followers`, `following`, `likes`, `goal`, `posts`, `images[]` (data URLs JPEG/PNG/WEBP, máx. 8) |
| `GET /api/tiktok/videos` | — (videos publicados de la cuenta conectada) |
| `POST /api/tiktok/analyze-video` | `id` del video publicado |
| `GET/DELETE /api/history` | — / `?id=` |
| `GET /api/health` | — |

## Pendiente
- Republicar en varias plataformas (Postiz/Mixpost o n8n).
- El límite por IP vive en memoria; para algo serio usar Upstash/Redis.
