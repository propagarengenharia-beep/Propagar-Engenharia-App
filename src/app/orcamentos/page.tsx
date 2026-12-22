import Link from "next/link";
import { criarClienteServidor } from "@/lib/supabase/server";
import ListaOrc, { type ResumoOrc } from "./ListaOrc";

export const dynamic = "force-dynamic";

// Solicitações de orçamento: cliente pede, alguém da equipe visita, registra fotos/arquivos e o orçamento anda até fechar.
export default async function Orcamentos() {
  const sb = await criarClienteServidor();
  const [{ data: os }, { data: regs }, { data: nomes }] = await Promise.all([
    sb.from("orcamentos").select("id,num,cliente,endereco,descricao,status,visita_por,visita_em,criado_em,status_em,obra_id").order("num", { ascending: false }),
    sb.from("orc_registros").select("orc_id,midias"),
    sb.from("perfis_pub").select("id,nome"),
  ]);
  const nome = new Map((nomes ?? []).map((p) => [p.id, p.nome]));
  const lista: ResumoOrc[] = (os ?? []).map((o) => {
    const rs = (regs ?? []).filter((r) => r.orc_id === o.id);
    return {
      id: o.id, num: o.num, cliente: o.cliente, endereco: o.endereco, descricao: o.descricao, status: o.status,
      visitaPor: o.visita_por ? nome.get(o.visita_por) ?? "" : "", visitaEm: o.visita_em, desde: o.status_em, obra: o.obra_id,
      arquivos: rs.reduce((n, r) => n + ((r.midias as unknown[]) ?? []).length, 0),
    };
  });
  return (
    <main className="wrap">
      <h2 style={{ marginTop: 0 }}>Solicitações de orçamento</h2>
      <Link href="/orcamentos/nova" className="btn-caixa acc" style={{ minHeight: 56, fontSize: 17, color: "#000", marginBottom: 12 }}>+ Nova solicitação</Link>
      <ListaOrc lista={lista} />
    </main>
  );
}
