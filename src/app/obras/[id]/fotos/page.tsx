import Link from "next/link";
import { notFound } from "next/navigation";
import { eVideo } from "@/lib/foto";
import { criarClienteServidor } from "@/lib/supabase/server";
import Galeria, { type Grupo } from "./Galeria";

export const dynamic = "force-dynamic";

// Todas as fotos da obra (pedido do usuário 30/12, ideia do Laércio): junta as fotos e vídeos de todos os
// relatórios da obra, do mais novo para o mais antigo, para achar uma foto sem abrir diário por diário.
export default async function FotosDaObra({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const sb = await criarClienteServidor();
  const [{ data: o }, { data: rdos }] = await Promise.all([
    sb.from("obras").select("id,nome").eq("id", id).single(),
    sb.from("rdos_lista").select("id,data,status,num").eq("obra_id", id).gt("fotos", 0).order("data", { ascending: false }).order("criado_em", { ascending: false }),
  ]);
  if (!o) notFound();
  const ids = (rdos ?? []).map((r) => r.id);
  const fotos: { rdo_id: string; path: string }[] = [];
  for (let i = 0; i < ids.length; i += 100) { // muitos relatórios: busca em partes
    const { data } = await sb.from("rdo_fotos").select("rdo_id,path,tirada_em").in("rdo_id", ids.slice(i, i + 100)).order("tirada_em").order("id");
    fotos.push(...(data ?? []));
  }
  const urls = new Map<string, string>();
  const partes: string[][] = [];
  for (let i = 0; i < fotos.length; i += 400) partes.push(fotos.slice(i, i + 400).map((f) => f.path));
  const assinadas = await Promise.all(partes.map((p) => sb.storage.from("fotos").createSignedUrls(p, 3 * 3600)));
  assinadas.forEach((a) => (a.data ?? []).forEach((x) => { if (x.path && x.signedUrl) urls.set(x.path, x.signedUrl); }));

  const grupos: Grupo[] = (rdos ?? []).map((r) => ({
    rdo: r.id, data: r.data, num: r.num, status: r.status,
    midias: fotos.filter((f) => f.rdo_id === r.id && urls.has(f.path)).map((f) => ({ tipo: eVideo(f.path) ? "video" : "foto", url: urls.get(f.path)! })),
  })).filter((g) => g.midias.length);
  const total = grupos.reduce((s, g) => s + g.midias.length, 0);

  return (
    <main className="wrap">
      <Link href={`/obras/${id}`} className="voltar"><span aria-hidden>‹</span> {o.nome}</Link>
      <h2 style={{ marginBottom: 0 }}>Todas as fotos</h2>
      <p className="meta" style={{ marginTop: 4 }}>
        {total ? `${total} ${total === 1 ? "foto ou vídeo" : "fotos e vídeos"} em ${grupos.length} ${grupos.length === 1 ? "relatório" : "relatórios"}, do mais novo para o mais antigo.` : "Nenhuma foto nos relatórios desta obra ainda."}
      </p>
      <Galeria grupos={grupos} />
    </main>
  );
}
