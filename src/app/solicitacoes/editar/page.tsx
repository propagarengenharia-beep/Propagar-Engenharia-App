import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { criarClienteServidor, usuarioAtual } from "@/lib/supabase/server";
import { TIPO_NOME } from "@/lib/solic";
import EditarPedido from "./EditarPedido";

export const dynamic = "force-dynamic";

// Editar pedido: obra, prazo, materiais e observação. Cada edição vira um item "Editado" na linha do tempo.
export default async function Pagina({ searchParams }: { searchParams: Promise<{ id?: string }> }) {
  const { id } = await searchParams;
  if (!id) notFound();
  const sb = await criarClienteServidor();
  const uid = (await usuarioAtual(sb)).data.user?.id ?? "";
  const [{ data: eu }, { data: s }, { data: itens }, { data: obras }, { data: mats }] = await Promise.all([
    sb.from("profiles").select("perfil,logistica").eq("id", uid).single(),
    sb.from("solicitacoes").select("id,num,tipo,obra_id,status,precisa_ate,obs,criado_por").eq("id", id).maybeSingle(),
    sb.from("solicitacao_itens").select("material_id,qtd").eq("solicitacao_id", id),
    sb.from("obras").select("id,nome,status").order("numero", { ascending: false }),
    sb.from("materiais").select("id,nome,un,saldo").order("nome"),
  ]);
  if (!s) notFound();
  const pode = s.criado_por === uid || ["diretor", "engenheiro", "logistica"].includes(eu?.perfil ?? "") || !!eu?.logistica;
  if (!pode || ["entregue", "concluido"].includes(s.status)) redirect(`/solicitacoes?d=${id}`);
  const mm = new Map((mats ?? []).map((m) => [m.id, m]));
  return (
    <main className="wrap">
      <Link href={`/solicitacoes?d=${id}`} className="voltar"><span aria-hidden>‹</span> Voltar para o pedido</Link>
      <h2>Editar {TIPO_NOME[s.tipo as keyof typeof TIPO_NOME].toLowerCase()} nº {s.num}</h2>
      <EditarPedido
        pedido={{ id: s.id, tipo: s.tipo, obra_id: s.obra_id, precisa_ate: s.precisa_ate, obs: s.obs ?? "", saiu: s.tipo === "material" && ["separacao", "compra", "transito"].includes(s.status) }}
        linhasIni={(itens ?? []).map((i) => ({ material_id: i.material_id, nome: mm.get(i.material_id)?.nome ?? "?", un: mm.get(i.material_id)?.un ?? "", qtd: Number(i.qtd) }))}
        obras={(obras ?? []).filter((o) => o.status === "andamento" || o.id === s.obra_id).map((o) => ({ id: o.id, nome: o.nome }))}
        mats={(mats ?? []).map((m) => ({ id: m.id, nome: m.nome, un: m.un, saldo: Number(m.saldo) }))}
      />
    </main>
  );
}
