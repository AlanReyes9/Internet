import { postJson } from "./ui";

/** Sube el archivo directo a Gemini con la URL resumible que abrió el servidor. */
export function uploadToGemini(url: string, file: File, onProgress: (p: number) => void) {
  return new Promise<string>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("POST", url);
    xhr.setRequestHeader("X-Goog-Upload-Command", "upload, finalize");
    xhr.setRequestHeader("X-Goog-Upload-Offset", "0");
    xhr.upload.onprogress = (e) => e.lengthComputable && onProgress(Math.round((e.loaded / e.total) * 100));
    xhr.onload = () => {
      try {
        const name = JSON.parse(xhr.responseText)?.file?.name;
        if (xhr.status >= 200 && xhr.status < 300 && name) resolve(name);
        else reject(new Error(`La subida a Gemini falló (${xhr.status}).`));
      } catch { reject(new Error(`La subida a Gemini falló (${xhr.status}).`)); }
    };
    xhr.onerror = () => reject(new Error("No se pudo subir el video (error de red o CORS)."));
    xhr.send(file);
  });
}

/** Pide al servidor una URL de subida y manda el video directo a Gemini. Devuelve el nombre "files/…". */
export async function uploadVideo(file: File, setStage: (s: string) => void) {
  setStage("Preparando subida…");
  const { uploadUrl } = await postJson<{ uploadUrl: string }>("/api/upload-session", {
    fileName: file.name, mimeType: file.type || "video/mp4", size: file.size,
  });
  return uploadToGemini(uploadUrl, file, (p) => setStage(`Subiendo video… ${p}%`));
}
