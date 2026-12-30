import Link from "next/link";
import { eVideo } from "@/lib/foto";
import { redirect } from "next/navigation";
import { criarClienteServidor, usuarioAtual } from "@/lib/supabase/server";
import { TIPO_NOME, stNome } from "@/lib/solic";
import Interacao from "./Interacao";
import ApagarPost from "./ApagarPost";
import Carrossel from "./Carrossel";
import Notificacoes from "../Notificacoes";
import Avatar from "../Avatar";

export const dynamic = "force-dynamic";

// Feed das obras, estilo rede social: o mais novo em cima, rolando para o histórico.
// Junta RDOs aprovados, movimentos das solicitações e atividades concluídas.
type Midia = { tipo: string; url: string };
type Post = {
  chave: string; autorId: string | null; em: string; obra: string; obraNome: string; autor: string; titulo: string;
  texto?: string; lista?: string[]; midias: Midia[]; link?: string; selo?: string; compacto?: boolean; livre?: string;
};

const POR_PAGINA = 25;
const hora = (iso: string) => new Date(iso).toLocaleTimeString("pt-BR", { timeZone: "America/Sao_Paulo", hour: "2-digit", minute: "2-digit" });
const quando = (iso: string) => {
  const d = diaKey(iso), hoje = diaKey(new Date().toISOString()), ontem = diaKey(new Date(Date.now() - 86400e3).toISOString());
  const data = d === hoje ? "hoje" : d === ontem ? "ontem" : new Date(iso).toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo", day: "2-digit", month: "2-digit", year: d.slice(0, 4) === hoje.slice(0, 4) ? undefined : "2-digit" });
  return `${data} às ${hora(iso)}`;
};
const diaKey = (iso: string) => new Date(new Date(iso).getTime() - 3 * 3600e3).toISOString().slice(0, 10);

export default async function Feed({ searchParams }: { searchParams: Promise<{ obra?: string; antes?: string; dia?: string }> }) {
  const { obra, antes: antesQ, dia } = await searchParams;
  const sb = await criarClienteServidor();
  // Arquiteto(a) e cliente também usam o feed, só da(s) obra(s) deles (regra no banco). Cliente não vê pedidos/retiradas.
  const { data: { user: quem } } = await usuarioAtual(sb);
  // "dia" pula direto para aquele dia (fim do dia em Brasília)
  const antes = dia ? new Date(new Date(dia + "T00:00:00-03:00").getTime() + 86400e3).toISOString() : antesQ || new Date(Date.now() + 60e3).toISOString();

  // RDOs: só APROVADOS (pedido do usuário 16/12), pela hora da aprovação
  let qr = sb.from("rdos").select("id,obra_id,data,status,ocorrencias,mao_de_obra,clima,criado_por,criado_em,enviado_por,enviado_em,aprovado_por,aprovado_em")
    .eq("status", "aprovado").not("aprovado_em", "is", null).lt("aprovado_em", antes).order("aprovado_em", { ascending: false }).limit(POR_PAGINA);
  if (obra) qr = qr.eq("obra_id", obra);
  // Movimentos das solicitações
  let qs = sb.from("solicitacao_eventos").select("id,solicitacao_id,status,em,por,foto_path,lat,lng, solicitacoes!inner(num,tipo,obra_id,obs,anexos)")
    .lt("em", antes).order("em", { ascending: false }).limit(POR_PAGINA * 2);
  if (obra) qs = qs.eq("solicitacoes.obra_id", obra);
  // Posts livres (botão +)
  let qp = sb.from("feed_posts").select("id,obra_id,texto,midias,user_id,em").lt("em", antes).order("em", { ascending: false }).limit(POR_PAGINA);
  if (obra) qp = qp.eq("obra_id", obra);
  // Rapidez: tudo que não depende de outra consulta vai junto, numa leva só
  const [{ data: perf }, { data: obras }, { data: pessoas }, { data: rdos }, { data: evs }, { data: livres }] = await Promise.all([
    sb.from("profiles").select("perfil").eq("id", quem?.id ?? "").single(),
    sb.from("obras").select("id,nome,status").order("numero", { ascending: false }),
    sb.from("perfis_pub").select("id,nome,foto"),
    qr, qs, qp,
  ]);
  if (!perf) redirect("/login");
  const externo = perf.perfil === "cliente" || perf.perfil === "arquiteta";
  const diretoria = perf.perfil === "diretor"; // só a diretoria abre o relatório pelo feed
  const nomeObra = new Map((obras ?? []).map((o) => [o.id, o.nome]));
  const nomePes = new Map((pessoas ?? []).map((p) => [p.id, p.nome]));

  // 2ª leva: fotos dos relatórios + curtidas e comentários de todos os posts candidatos
  const rids = (rdos ?? []).map((r) => r.id);
  const candidatos = [...rids.map((id) => "r" + id), ...(evs ?? []).map((e) => "e" + e.id), ...(livres ?? []).map((x) => "p" + x.id)];
  const [{ data: fotos }, { data: curt }, { data: coms }, { data: ocultos }] = await Promise.all([
    rids.length ? sb.from("rdo_fotos").select("rdo_id,path,legenda,tirada_em").in("rdo_id", rids).order("tirada_em")
      : Promise.resolve({ data: [] as { rdo_id: string; path: string; legenda: string | null; tirada_em: string }[] }),
    candidatos.length ? sb.from("feed_curtidas").select("post,user_id").in("post", candidatos) : Promise.resolve({ data: [] as { post: string; user_id: string }[] }),
    candidatos.length ? sb.from("feed_comentarios").select("id,post,texto,user_id,em,resposta_a").in("post", candidatos).order("em")
      : Promise.resolve({ data: [] as { id: string; post: string; texto: string; user_id: string; em: string; resposta_a: string | null }[] }),
    // Publicações que a diretoria excluiu do feed (relatório e pedido continuam no app)
    candidatos.length ? sb.from("feed_ocultos").select("post").in("post", candidatos) : Promise.resolve({ data: [] as { post: string }[] }),
  ]);
  const oculto = new Set((ocultos ?? []).map((o) => o.post));

  type SolJoin = { num: number; tipo: keyof typeof TIPO_NOME; obra_id: string; obs: string; anexos: { path: string; tipo: string }[] | null };
  const solDe = (e: { solicitacoes: unknown }) => (Array.isArray(e.solicitacoes) ? e.solicitacoes[0] : e.solicitacoes) as SolJoin;

  // Assinar todas as fotos/vídeos de uma vez
  const paths = [
    ...(fotos ?? []).map((f) => f.path),
    ...(evs ?? []).filter((e) => e.foto_path).map((e) => e.foto_path as string),
    ...(livres ?? []).flatMap((x) => ((x.midias ?? []) as { path: string }[]).map((m) => m.path)),
    ...(evs ?? []).filter((e) => e.status === "solicitado").flatMap((e) => (solDe(e).anexos ?? []).map((a) => a.path)),
  ];
  // 3ª leva: assina de uma vez as fotos/vídeos e as fotos de perfil
  const comFoto = (pessoas ?? []).filter((p) => p.foto);
  const todos = [...paths, ...comFoto.map((p) => p.foto as string)];
  const assinadas = todos.length ? (await sb.storage.from("fotos").createSignedUrls(todos, 3600)).data ?? [] : [];
  const url = new Map(paths.map((p, k) => [p, assinadas[k]?.signedUrl ?? ""]));
  const fotoDe = new Map(comFoto.map((p, k) => [p.id, assinadas[paths.length + k]?.signedUrl ?? ""]));

  const posts: Post[] = [];
  // Relatório no feed: só fotos e vídeos (pedido da diretoria). Sem mídia, não aparece.
  for (const r of rdos ?? []) {
    const midias = (fotos ?? []).filter((f) => f.rdo_id === r.id).map((f) => ({ tipo: eVideo(f.path) ? "video" : "foto", url: url.get(f.path) ?? "" })).filter((m) => m.url);
    if (!midias.length) continue;
    posts.push({
      chave: "r" + r.id, autorId: r.enviado_por ?? r.criado_por, em: r.aprovado_em!, obra: r.obra_id, obraNome: nomeObra.get(r.obra_id) ?? r.obra_id,
      autor: nomePes.get(r.enviado_por ?? r.criado_por) ?? "", titulo: `Relatório do dia ${new Date(r.data + "T12:00:00").toLocaleDateString("pt-BR")}`,
      midias, link: diretoria ? `/rdo/${r.id}` : undefined, selo: "Aprovado",
    });
  }
  for (const e of evs ?? []) {
    const s = solDe(e);
    if (!s || e.status === "nao_urgente" || e.status === "editado") continue;
    const ini = e.status === "solicitado";
    const midias: Midia[] = [];
    if (e.foto_path && url.get(e.foto_path)) midias.push({ tipo: "foto", url: url.get(e.foto_path)! });
    if (ini) for (const a of s.anexos ?? []) if (a.tipo !== "pdf" && url.get(a.path)) midias.push({ tipo: a.tipo, url: url.get(a.path)! });
    const rotulo = e.status === "urgente" ? "Marcado como urgente" : stNome({ tipo: s.tipo, status: e.status });
    posts.push({
      chave: "e" + e.id, autorId: e.por, em: e.em, obra: s.obra_id, obraNome: nomeObra.get(s.obra_id) ?? s.obra_id, autor: nomePes.get(e.por) ?? "",
      titulo: `${TIPO_NOME[s.tipo]} nº ${s.num}: ${rotulo}`, texto: ini && s.obs ? s.obs : undefined, midias,
      link: externo ? undefined : `/solicitacoes?d=${e.solicitacao_id}`, compacto: !midias.length && !(ini && s.obs),
    });
  }
  for (const x of livres ?? []) {
    posts.push({
      chave: "p" + x.id, autorId: x.user_id, em: x.em, obra: x.obra_id ?? "", obraNome: x.obra_id ? nomeObra.get(x.obra_id) ?? x.obra_id : "Propagar (geral)",
      autor: nomePes.get(x.user_id) ?? "", titulo: "", texto: x.texto || undefined, livre: x.id,
      midias: ((x.midias ?? []) as { path: string; tipo: string }[]).map((m) => ({ tipo: m.tipo, url: url.get(m.path) ?? "" })).filter((m) => m.url),
    });
  }
  posts.sort((a, b) => (a.em < b.em ? 1 : -1));
  const pagina = posts.filter((p) => !oculto.has(p.chave)).slice(0, POR_PAGINA);
  const proximo = posts.length > POR_PAGINA || (livres ?? []).length === POR_PAGINA || (rdos ?? []).length === POR_PAGINA || (evs ?? []).length === POR_PAGINA * 2 ? pagina[pagina.length - 1]?.em : undefined;
  const user = quem;
  const eu = nomePes.get(user?.id ?? "") ?? "";
  const q = (p: Record<string, string | undefined>) => "/feed?" + new URLSearchParams(Object.entries({ obra, ...p }).filter(([, v]) => v) as [string, string][]).toString();

  return (
    <main className="wrap" style={{ maxWidth: 560 }}>
      <Notificacoes />
      {(obra || dia) && (
        <p className="meta" style={{ margin: "0 0 10px" }}>
          Mostrando {obra ? <b>{nomeObra.get(obra) ?? obra}</b> : "todas as obras"}{dia ? ` até ${dia.split("-").reverse().join("/")}` : ""} <Link href="/feed" className="btn-mini" style={{ marginLeft: 6 }}>Ver tudo</Link>
        </p>
      )}
      {externo && !obra && !dia && (obras ?? []).length > 0 && (
        <p className="meta" style={{ margin: "0 0 10px" }}>Acompanhe aqui a evolução {(obras ?? []).length > 1 ? "das suas obras" : <>da <b>{(obras ?? [])[0].nome}</b></>}: fotos dos relatórios aprovados{perf.perfil === "arquiteta" ? ", pedidos e entregas de material" : ""}. Você pode curtir e comentar.</p>
      )}
      {externo && !(obras ?? []).length && <p className="card">Nenhuma obra ligada ao seu acesso ainda. Fale com a Propagar.</p>}
      {!pagina.length && <p className="meta">Nada registrado {dia || antesQ ? "até esse dia" : "ainda"}. As fotos dos RDOs aprovados, entregas e pedidos aparecem aqui.</p>}
      {pagina.map((p) => {
        return (
          <div key={p.chave}>
            {p.compacto ? (<div style={{ display: "flex", gap: 6, alignItems: "flex-start" }}><div style={{ flex: 1, minWidth: 0 }}>{p.link ? (
              <Link href={p.link} className="meta linha-link" style={{ display: "block", borderLeft: "4px solid var(--acc)", marginBottom: 8, minHeight: 48 }}>
                <b style={{ color: "var(--ink)" }}>{p.obraNome}</b> · {p.titulo} · {p.autor} · {quando(p.em)}
              </Link>
            ) : (
              <div className="meta card" style={{ borderLeft: "4px solid var(--acc)", marginBottom: 8, padding: "12px 14px" }}>
                <b style={{ color: "var(--ink)" }}>{p.obraNome}</b> · {p.titulo} · {p.autor} · {quando(p.em)}
              </div>
            )}</div>{diretoria && <ApagarPost chave={p.chave} livre={p.livre} />}</div>) : (
              <article id={"p-" + p.chave} className="card" style={{ padding: 0, overflow: "hidden", scrollMarginTop: 70 }}>
                <div style={{ display: "flex", gap: 10, alignItems: "center", padding: "12px 14px" }}>
                  <Avatar nome={p.autor} url={p.autorId ? fotoDe.get(p.autorId) : undefined} />
                  <div style={{ flex: 1, minWidth: 0 }}>
                    {p.obra ? <Link href={q({ obra: p.obra })} style={{ fontWeight: 700, textDecoration: "none" }}>{p.obraNome}</Link> : <b>{p.obraNome}</b>}
                    <div className="meta">{p.autor} · {quando(p.em)}</div>
                  </div>
                  {(diretoria || (p.livre && p.autorId === quem?.id)) && <ApagarPost chave={p.chave} livre={p.livre} />}
                  {p.selo && <span className="meta" style={{ fontSize: 12, border: "1px solid var(--line)", borderRadius: 999, padding: "2px 8px", color: p.selo === "Aprovado" ? "var(--ok)" : undefined }}>{p.selo}</span>}
                </div>
                {p.midias.length > 0 && <Carrossel midias={p.midias} nome={p.obraNome} />}
                <div style={{ padding: "10px 14px 14px" }}>
                  {p.titulo && <div style={{ fontWeight: 600 }}>{p.titulo}</div>}
                  {p.texto && <p style={{ margin: "4px 0 0", whiteSpace: "pre-wrap" }}>{p.texto}</p>}
                  {p.lista?.map((l, k) => <div key={k} className="meta" style={{ marginTop: 4 }}>{l}</div>)}
                  {p.link && <Link href={p.link} className="btn-caixa">Abrir</Link>}
                  <Interacao post={p.chave} obra={p.obra} autorPost={p.autorId} eu={eu} diretoria={diretoria}
                    curtidas={(curt ?? []).filter((c) => c.post === p.chave).length}
                    curti={(curt ?? []).some((c) => c.post === p.chave && c.user_id === user?.id)}
                    quem={(curt ?? []).filter((c) => c.post === p.chave).map((c) => (nomePes.get(c.user_id) ?? "").split(" ")[0]).filter(Boolean)}
                    meuFoto={fotoDe.get(user?.id ?? "")}
                    comentarios={(coms ?? []).filter((c) => c.post === p.chave).map((c) => ({ id: c.id, texto: c.texto, autor: (nomePes.get(c.user_id) ?? "").split(" ")[0], foto: fotoDe.get(c.user_id), meu: c.user_id === user?.id, em: c.em, resposta_a: c.resposta_a }))} />
                </div>
              </article>
            )}
          </div>
        );
      })}
      {proximo && <Link href={q({ antes: proximo })} className="card" style={{ textAlign: "center", fontWeight: 700 }}>Ver mais antigos</Link>}
    </main>
  );
}
