import type { SupabaseClient } from "@supabase/supabase-js";
// Assina as fotos de perfil (bucket privado) e devolve id -> url
export async function urlsDeFoto(sb: SupabaseClient, pessoas: { id: string; foto?: string | null }[]) {
  const com = pessoas.filter((p) => p.foto);
  if (!com.length) return new Map<string, string>();
  const { data } = await sb.storage.from("fotos").createSignedUrls(com.map((p) => p.foto as string), 3600);
  return new Map(com.map((p, k) => [p.id, data?.[k]?.signedUrl ?? ""]));
}
