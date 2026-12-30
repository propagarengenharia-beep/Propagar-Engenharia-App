import Link from "next/link";
import ExcluirRdo from "./ExcluirRdo";
import { eVideo } from "@/lib/foto";
import { notFound } from "next/navigation";
import { criarClienteServidor, usuarioAtual } from "@/lib/supabase/server";
import FormRdo from "./FormRdo";
import Notas, { type Nota } from "./Notas";
import Checklist, { type ItemChk } from "./Checklist";

export const dynamic = "force-dynamic";

export default async function Rdo({ params }: { params: Promise<{ rid: string }> }) {
  const { rid } = await params;
  const sb = await criarClienteServidor();
  const { data: { user } } = await usuarioAtual(sb);
  // Rapidez: 1ª leva com tudo que só depende do RDO; 2ª leva com o que depende da obra e as fotos assinadas
  const [{ data: r }, { data: eu }, { data: marcadas }, { data: fotos }, { data: nomes }, { data: notasDb }] = await Promise.all([
    sb.from("rdos").select("*").eq("id", rid).single(),
    sb.from("profiles").select("perfil").eq("id", user?.id ?? "").single(),
    sb.from("rdo_atividades").select("atividade_id").eq("rdo_id", rid),
    sb.from("rdo_fotos").select("id,path,legenda").eq("rdo_id", rid).order("tirada_em"),
    sb.from("profiles").select("id,nome"),
    sb.from("rdo_notas").select("id,tipo,texto,em,user_id,resposta_a").eq("rdo_id", rid).order("em"),
  ]);
  if (!r) notFound();
  const [{ data: o }, { data: itens }, { data: ativs }, { data: feitasTodas }, assin, { data: chk }] = await Promise.all([
    sb.from("obras").select("id,nome,apto,endereco").eq("id", r.obra_id).single(),
    sb.from("itens").select("id,cod,descricao,ordem").eq("obra_id", r.obra_id).order("ordem"),
    sb.from("atividades").select("id,item_id,descricao,ordem").eq("obra_id", r.obra_id).order("ordem"),
    sb.rpc("atividades_feitas", { o: r.obra_id }),
    fotos?.length ? sb.storage.from("fotos").createSignedUrls(fotos.map((f) => f.path), 3600) : Promise.resolve({ data: [] as { signedUrl: string }[] }),
    sb.from("obra_checklist").select("id,texto,criado_por,criado_em,feito_em,feito_por,feito_rdo").eq("obra_id", r.obra_id).order("criado_em").order("id"),
  ]);
  const urls = (assin.data ?? []) as { signedUrl: string }[];
  const nome = (id: string | null) => (nomes ?? []).find((p) => p.id === id)?.nome ?? "";
  const perfil = eu?.perfil ?? "";
  const podeEditar = ["diretor", "engenheiro", "encarregado"].includes(perfil) && (r.status !== "aprovado" || perfil === "diretor");
  const podeAprovar = perfil === "diretor"; // só a diretoria aprova (pedido 15/12/2026)
  const interno = !!perfil && !["cliente", "arquiteta"].includes(perfil);
  const notas: Nota[] = (notasDb ?? []).map((n) => ({ id: n.id, tipo: n.tipo, texto: n.texto, em: n.em, autor: nome(n.user_id) || "—", meu: n.user_id === user?.id, resposta_a: n.resposta_a }));
  const chkItens: ItemChk[] = (chk ?? []).map((c) => ({ id: c.id, texto: c.texto, criadoEm: c.criado_em, autor: nome(c.criado_por), meu: c.criado_por === user?.id,
    feitoEm: c.feito_em, feitoPor: nome(c.feito_por), feitoRdo: c.feito_rdo }));
  const minhas = new Set((marcadas ?? []).map((m) => m.atividade_id));
  const antes = new Set((feitasTodas ?? []).map((f: { atividade_id: string }) => f.atividade_id).filter((x: string) => !minhas.has(x)));
  const grupos = (itens ?? []).map((i) => ({
    id: i.id, titulo: `${i.cod}. ${i.descricao}`,
    ativs: (ativs ?? []).filter((a) => a.item_id === i.id && !antes.has(a.id)).map((a) => ({ id: a.id, descricao: a.descricao })),
  })).filter((g) => g.ativs.length);

  return (
    <main className="wrap">
      <Link href={`/obras/${r.obra_id}`} className="voltar"><span aria-hidden>‹</span> {o?.nome}</Link>
      <h2 style={{ marginBottom: 0 }}>RDO de {new Date(r.data + "T12:00").toLocaleDateString("pt-BR")}</h2>
      <p className="meta" style={{ marginTop: 4 }}>
        {r.status === "rascunho" ? "Preenchendo" : r.status === "enviado" ? `Revisar · marcado por ${nome(r.enviado_por)}` : `Aprovado por ${nome(r.aprovado_por)}${r.enviado_por ? ` · revisar marcado por ${nome(r.enviado_por)}` : ""}`}
      </p>
      <FormRdo
        rdo={{ id: r.id, obra_id: r.obra_id, status: r.status, clima: r.clima ?? {}, mao: r.mao_de_obra ?? [], ocorrencias: r.ocorrencias ?? "" }}
        fotos={(fotos ?? []).map((f, k) => ({ id: f.id, url: urls[k]?.signedUrl ?? "", legenda: f.legenda ?? "", video: eVideo(f.path) }))}
        grupos={grupos}
        marcadas={[...minhas]}
        podeEditar={podeEditar}
        podeAprovar={podeAprovar}
        uid={user?.id ?? ""}
        notas={interno ? <>
          <Checklist obraId={r.obra_id} rdoId={r.id} itens={chkItens} diretor={perfil === "diretor"}
            pode={["diretor", "engenheiro", "encarregado"].includes(perfil) && r.status !== "aprovado"} />
          <Notas rdoId={r.id} tipo="ocorrencia" notas={notas} pode={interno} diretor={perfil === "diretor"} />
          <Notas rdoId={r.id} tipo="comentario" notas={notas} pode={interno} diretor={perfil === "diretor"} />
        </> : null}
      />
      {perfil === "diretor" && <ExcluirRdo id={r.id} obraId={r.obra_id} aprovado={r.status === "aprovado"} />}
    </main>
  );
}
