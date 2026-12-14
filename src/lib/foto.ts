// Reduz a foto para no máximo 1600 px (JPEG) antes de enviar.
export async function comprimir(f: File): Promise<Blob> {
  const img = await createImageBitmap(f);
  const k = Math.min(1, 1600 / Math.max(img.width, img.height));
  const c = document.createElement("canvas");
  c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
  c.getContext("2d")!.drawImage(img, 0, 0, c.width, c.height);
  return await new Promise((ok) => c.toBlob((b) => ok(b!), "image/jpeg", 0.75));
}

// Vídeo guardado no storage é reconhecido pela extensão do arquivo.
export const eVideo = (path: string) => /\.(mp4|mov|webm|m4v|3gp)$/i.test(path);
export const LIMITE_VIDEO = 50 * 1024 * 1024; // 50 MB por vídeo
export function extensaoVideo(f: File) {
  const m = f.name.match(/\.(mp4|mov|webm|m4v|3gp)$/i);
  if (m) return m[1].toLowerCase();
  return f.type.includes("quicktime") ? "mov" : f.type.includes("webm") ? "webm" : "mp4";
}
