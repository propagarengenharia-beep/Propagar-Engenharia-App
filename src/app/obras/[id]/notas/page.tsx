import Link from "next/link";
import { notFound } from "next/navigation";
import { criarClienteServidor } from "@/lib/supabase/server";
import ListaNotas, { type NotaObra } from "./ListaNotas";

export const dynamic = "force-dynamic";

// Ocorrências e comentários da obra num lugar só (31/12, ideia do Laércio, como no Diário de Obra antigo):
// todas as notas dos relatórios da obra, do relatório mais novo para o mais antigo, com busca.
export default async function NotasDaObra({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const sb = await criarClienteServidor();
  const [{ data: o }, { data: rdos }, { data: nomes }] = await Promise.all([
    sb.from("obras").select("id,nome").eq("id", id).single(),
    sb.from("rdos_lista").select("id,data,num,criado_em").eq("obra_id", id),
    sb.from("profiles").select("id,nome"),
  ]);
  if (!o) notFound();
  const ids = (rdos ?? []).map((r) => r.id);
  const notas: { id: string; rdo_id: string; tipo: string; texto: string; em: string; user_id: string | null; resposta_a: string | null }[] = [];
  for (let i = 0; i < ids.length; i += 100) {
    const { data } = await sb.from("rdo_notas").select("id,rdo_id,tipo,texto,em,user_id,resposta_a").in("rdo_id", ids.slice(i, i + 100));
    notas.push(...(data ?? []));
  }
  const nome = new Map((nomes ?? []).map((p) => [p.id, p.nome as string]));
  const rdo = new Map((rdos ?? []).map((r) => [r.id, r]));
  const lista: NotaObra[] = notas.map((n) => {
    const r = rdo.get(n.rdo_id)!;
    return { id: n.id, rdo: n.rdo_id, data: r.data, num: r.num, criado: r.criado_em, tipo: n.tipo as NotaObra["tipo"], texto: n.texto, em: n.em,
      autor: (n.user_id && nome.get(n.user_id)) || "—", resposta: !!n.resposta_a, pai: n.resposta_a };
  }).sort((a, b) => b.data.localeCompare(a.data) || b.criado.localeCompare(a.criado) || a.em.localeCompare(b.em));

  return (
    <main className="wrap">
      <Link href={`/obras/${id}`} className="voltar"><span aria-hidden>‹</span> {o.nome}</Link>
      <h2 style={{ marginBottom: 0 }}>Ocorrências e comentários</h2>
      <p className="meta" style={{ marginTop: 4 }}>De todos os relatórios desta obra, do mais novo para o mais antigo.</p>
      <ListaNotas notas={lista} />
    </main>
  );
}
