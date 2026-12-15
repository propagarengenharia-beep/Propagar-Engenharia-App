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

export const LIMITE_SEGUNDOS = 60; // vídeo de no máximo 1 minuto (pedido da diretoria)
// Duração do vídeo em segundos (lê só o cabeçalho). Se o celular não informar, devolve 0.
export function duracaoVideo(f: File): Promise<number> {
  return new Promise((ok) => {
    const v = document.createElement("video");
    const url = URL.createObjectURL(f);
    const fim = (d: number) => { clearTimeout(t); URL.revokeObjectURL(url); v.removeAttribute("src"); ok(d); };
    const t = setTimeout(() => fim(0), 8000);
    v.preload = "metadata"; v.muted = true;
    v.onloadedmetadata = () => fim(Number.isFinite(v.duration) ? v.duration : 0);
    v.onerror = () => fim(0);
    v.src = url;
  });
}
// Confere tamanho e duração. Devolve o aviso para mostrar ou null se o vídeo pode ir.
export async function problemaVideo(f: File): Promise<string | null> {
  const s = await duracaoVideo(f);
  if (s > LIMITE_SEGUNDOS + 0.5) return `Vídeo com ${Math.floor(s / 60)}min${String(Math.round(s % 60)).padStart(2, "0")}s: o limite é 1 minuto. Corte o vídeo ou grave um mais curto.`;
  if (f.size > LIMITE_VIDEO) return "Vídeo muito grande (máx. 50 MB). Grave um vídeo mais curto, de até 1 minuto.";
  return null;
}
