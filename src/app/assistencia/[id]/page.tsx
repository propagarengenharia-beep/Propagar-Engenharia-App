import Link from "next/link";
import { notFound } from "next/navigation";
import { criarClienteServidor, usuarioAtual } from "@/lib/supabase/server";
import Checklist, { type ItemChk } from "../../rdo/[rid]/Checklist";
import Cabecalho from "./Cabecalho";
import NovoRegistro from "./NovoRegistro";
import Historico, { type Registro } from "./Historico";

export const dynamic = "force-dynamic";

export default async function Assist({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const sb = await criarClienteServidor();
  const { data: { user } } = await usuarioAtual(sb);
  const [{ data: a }, { data: regs }, { data: chk }, { data: eu }, { data: nomes }] = await Promise.all([
    sb.from("assistencias").select("*").eq("id", id).maybeSingle(),
    sb.from("assist_registros").select("id,user_id,em,texto,midias").eq("assist_id", id).order("em", { ascending: false }),
    sb.from("obra_checklist").select("id,texto,criado_por,criado_em,feito_em,feito_por,feito_rdo").eq("assist_id", id).order("criado_em").order("id"),
    sb.from("profiles").select("perfil").eq("id", user?.id ?? "").maybeSingle(),
    sb.from("profiles").select("id,nome"),
  ]);
  if (!a) notFound();
  const nome = (u: string | null) => (nomes ?? []).find((p) => p.id === u)?.nome ?? "";
  const diretor = eu?.perfil === "diretor";
  const paths = (regs ?? []).flatMap((r) => ((r.midias ?? []) as { path: string }[]).map((m) => m.path));
  const assin = paths.length ? (await sb.storage.from("fotos").createSignedUrls(paths, 3600)).data ?? [] : [];
  const url = new Map(paths.map((p, k) => [p, assin[k]?.signedUrl ?? ""]));
  const registros: Registro[] = (regs ?? []).map((r) => ({
    id: r.id, em: r.em, texto: r.texto, autor: nome(r.user_id) || "—", meu: r.user_id === user?.id,
    midias: ((r.midias ?? []) as { path: string; tipo: string }[]).map((m) => ({ tipo: (m.tipo === "video" ? "video" : "foto") as "foto" | "video", url: url.get(m.path) ?? "" })).filter((m) => m.url),
  }));
  const itens: ItemChk[] = (chk ?? []).map((c) => ({ id: c.id, texto: c.texto, criadoEm: c.criado_em, autor: nome(c.criado_por), meu: c.criado_por === user?.id,
    feitoEm: c.feito_em, feitoPor: nome(c.feito_por), feitoRdo: c.feito_rdo }));
  const aberta = a.status === "aberta";

  return (
    <main className="wrap">
      <Link href="/assistencia" className="voltar"><span aria-hidden>‹</span> Assistência técnica</Link>
      <Cabecalho a={{ id: a.id, num: a.num, obra: a.obra, cliente: a.cliente ?? "", endereco: a.endereco ?? "", descricao: a.descricao ?? "", status: a.status,
        criado: `${nome(a.criado_por)} · ${new Date(a.criado_em).toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" })}`,
        concluida: a.concluida_em ? `${nome(a.concluida_por)} · ${new Date(a.concluida_em).toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" })}` : "" }} diretor={diretor} />
      {aberta && <NovoRegistro assistId={a.id} />}
      <Checklist assistId={a.id} itens={itens} pode={aberta} diretor={diretor} />
      <Historico registros={registros} diretor={diretor} />
    </main>
  );
}
