import Link from "next/link";
import { notFound } from "next/navigation";
import { criarClienteServidor, usuarioAtual } from "@/lib/supabase/server";
import CabecalhoOrc from "./CabecalhoOrc";
import RegistroOrc from "./RegistroOrc";
import HistoricoOrc, { type RegOrc } from "./HistoricoOrc";

export const dynamic = "force-dynamic";

export default async function Orc({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const sb = await criarClienteServidor();
  const { data: { user } } = await usuarioAtual(sb);
  const [{ data: o }, { data: regs }, { data: eu }, { data: equipe }, { data: nomes }] = await Promise.all([
    sb.from("orcamentos").select("*").eq("id", id).maybeSingle(),
    sb.from("orc_registros").select("id,user_id,em,texto,midias").eq("orc_id", id).order("em", { ascending: false }),
    sb.from("profiles").select("perfil").eq("id", user?.id ?? "").maybeSingle(),
    sb.from("profiles").select("id,nome").in("perfil", ["diretor", "engenheiro", "encarregado", "logistica"]).eq("ativo", true).order("nome"),
    sb.from("perfis_pub").select("id,nome"),
  ]);
  if (!o) notFound();
  const nome = (u: string | null) => (nomes ?? []).find((p) => p.id === u)?.nome ?? "";
  const diretor = eu?.perfil === "diretor";
  const { data: obra } = o.obra_id ? await sb.from("obras").select("id,nome").eq("id", o.obra_id).maybeSingle() : { data: null };
  type M = { path: string; tipo: string; nome?: string };
  const paths = (regs ?? []).flatMap((r) => ((r.midias ?? []) as M[]).map((m) => m.path));
  const assin = paths.length ? (await sb.storage.from("fotos").createSignedUrls(paths, 3600)).data ?? [] : [];
  const url = new Map(paths.map((p, k) => [p, assin[k]?.signedUrl ?? ""]));
  const registros: RegOrc[] = (regs ?? []).map((r) => ({
    id: r.id, em: r.em, texto: r.texto, autor: nome(r.user_id) || "—", meu: r.user_id === user?.id,
    midias: ((r.midias ?? []) as M[]).map((m) => ({ tipo: m.tipo, nome: m.nome ?? "", url: url.get(m.path) ?? "" })).filter((m) => m.url),
  }));

  return (
    <main className="wrap">
      <Link href="/orcamentos" className="voltar"><span aria-hidden>‹</span> Orçamentos</Link>
      <CabecalhoOrc o={{ id: o.id, num: o.num, cliente: o.cliente, telefone: o.telefone, endereco: o.endereco, descricao: o.descricao, status: o.status,
        visita_por: o.visita_por ?? "", visita_em: o.visita_em ?? "", criado: `${nome(o.criado_por)} · ${new Date(o.criado_em).toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" })}`,
        obra: obra ? { id: obra.id, nome: obra.nome } : null }} equipe={equipe ?? []} diretor={diretor} />
      <RegistroOrc orcId={o.id} />
      <HistoricoOrc registros={registros} diretor={diretor} />
    </main>
  );
}
