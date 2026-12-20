export const metadata = { title: "Privacidad · Blow Up Libre" };

export default function Privacidad() {
  return (
    <main className="mx-auto max-w-2xl space-y-4 px-4 py-12 text-zinc-300">
      <h1 className="text-3xl font-black text-white">Política de privacidad</h1>
      <p>Blow Up Libre es una herramienta gratuita y de código abierto que analiza contenido de video corto con IA.</p>
      <h2 className="text-xl font-bold text-white">Datos de TikTok</h2>
      <p>
        Si conectas tu cuenta de TikTok, con tu permiso leemos tu información básica de perfil, tus estadísticas
        (seguidores, likes, número de videos) y la lista de tus videos públicos con sus métricas. Solo los usamos para
        generar tu análisis. No publicamos nada en tu nombre ni vendemos tus datos.
      </p>
      <p>
        Los tokens de acceso se guardan cifrados en una cookie de tu navegador. Puedes revocar el acceso cuando quieras
        con el botón “Desconectar” o desde la configuración de TikTok.
      </p>
      <h2 className="text-xl font-bold text-white">IA y almacenamiento</h2>
      <p>
        Los textos, imágenes y videos que envías se procesan con la API de Google Gemini. Los videos se borran de Gemini
        al terminar el análisis. Los resultados se guardan en un historial asociado a un identificador anónimo de tu
        navegador; puedes borrarlos desde la pestaña Historial.
      </p>
    </main>
  );
}
