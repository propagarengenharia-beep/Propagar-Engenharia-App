import Link from "next/link";
import { redirect } from "next/navigation";
import { criarClienteServidor } from "@/lib/supabase/server";
import { TIPO_NOME, stNome } from "@/lib/solic";
import Interacao from "./Interacao";
import Notificacoes from "../Notificacoes";
import Avatar from "../Avatar";
import { urlsDeFoto } from "@/lib/avatar";

export const dynamic = "force-dynamic";

// Feed das obras, estilo rede social: o mais novo em cima, rolando para o histórico.
// Junta RDOs enviados/aprovados, movimentos das solicitações e atividades concluídas.
type Midia = { tipo: string; url: string };
type Post = {
  chave: string; autorId: string | null; em: string; obra: string; obraNome: string; autor: string; titulo: string;
  texto?: string; lista?: string[]; midias: Midia[]; link?: string; selo?: string; compacto?: boolean;
};

const POR_PAGINA = 25;
const hora = (iso: string) => new Date(iso).toLocaleTimeString("pt-BR", { timeZone: "America/Sao_Paulo", hour: "2-digit", minute: "2-digit" });
const diaBR = (iso: string) => new Date(iso).toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo", weekday: "long", day: "2-digit", month: "long", year: "numeric" });
const diaKey = (iso: string) => new Date(new Date(iso).getTime() - 3 * 3600e3).toISOString().slice(0, 10);

export default async function Feed({ searchParams }: { searchParams: Promise<{ obra?: string; antes?: string; dia?: string }> }) {
  const { obra, antes: antesQ, dia } = await searchParams;
  const sb = await criarClienteServidor();
  // Feed é interno: cliente e arquiteta parceira não veem
  const { data: { user: quem } } = await sb.auth.getUser();
  const { data: perf } = await sb.from("profiles").select("perfil").eq("id", quem?.id ?? "").single();
  if (!perf || perf.perfil === "cliente" || perf.perfil === "arquiteta") redirect("/");
  // "dia" pula direto para aquele dia (fim do dia em Brasília)
  const antes = dia ? new Date(new Date(dia + "T00:00:00-03:00").getTime() + 86400e3).toISOString() : antesQ || new Date(Date.now() + 60e3).toISOString();

  const { data: obras } = await sb.from("obras").select("id,nome,status").order("numero", { ascending: false });
  const { data: pessoas } = await sb.from("profiles").select("id,nome,foto");
  const fotoDe = await urlsDeFoto(sb, pessoas ?? []);
  const nomeObra = new Map((obras ?? []).map((o) => [o.id, o.nome]));
  const nomePes = new Map((pessoas ?? []).map((p) => [p.id, p.nome]));

  // RDOs (enviados ou aprovados), pela hora do envio
  let qr = sb.from("rdos").select("id,obra_id,data,status,ocorrencias,mao_de_obra,clima,criado_por,criado_em,enviado_por,enviado_em,aprovado_por")
    .neq("status", "rascunho").not("enviado_em", "is", null).lt("enviado_em", antes).order("enviado_em", { ascending: false }).limit(POR_PAGINA);
  if (obra) qr = qr.eq("obra_id", obra);
  // Movimentos das solicitações
  let qs = sb.from("solicitacao_eventos").select("id,solicitacao_id,status,em,por,foto_path,lat,lng, solicitacoes!inner(num,tipo,obra_id,obs,anexos)")
    .lt("em", antes).order("em", { ascending: false }).limit(POR_PAGINA * 2);
  if (obra) qs = qs.eq("solicitacoes.obra_id", obra);
  // Atividades marcadas como concluídas no app (sem as que vieram da planilha)
  const diaAntes = diaKey(antes);
  let qc = sb.from("conclusoes").select("atividade_id,obra_id,em,por,por_nome, atividades(descricao)").not("por", "is", null).lte("em", diaAntes).order("em", { ascending: false }).limit(200);
  if (obra) qc = qc.eq("obra_id", obra);
  // Posts livres (botão +)
  let qp = sb.from("feed_posts").select("id,obra_id,texto,midias,user_id,em").lt("em", antes).order("em", { ascending: false }).limit(POR_PAGINA);
  if (obra) qp = qp.eq("obra_id", obra);
  const [{ data: rdos }, { data: evs }, { data: concl }, { data: livres }] = await Promise.all([qr, qs, qc, qp]);

  const rids = (rdos ?? []).map((r) => r.id);
  const [{ data: fotos }, { data: rat }] = rids.length
    ? await Promise.all([
        sb.from("rdo_fotos").select("rdo_id,path,legenda,tirada_em").in("rdo_id", rids).order("tirada_em"),
        sb.from("rdo_atividades").select("rdo_id, atividades(descricao)").in("rdo_id", rids),
      ])
    : [{ data: [] }, { data: [] }];

  type SolJoin = { num: number; tipo: keyof typeof TIPO_NOME; obra_id: string; obs: string; anexos: { path: string; tipo: string }[] | null };
  const solDe = (e: { solicitacoes: unknown }) => (Array.isArray(e.solicitacoes) ? e.solicitacoes[0] : e.solicitacoes) as SolJoin;

  // Assinar todas as fotos/vídeos de uma vez
  const paths = [
    ...(fotos ?? []).map((f) => f.path),
    ...(evs ?? []).filter((e) => e.foto_path).map((e) => e.foto_path as string),
    ...(livres ?? []).flatMap((x) => ((x.midias ?? []) as { path: string }[]).map((m) => m.path)),
    ...(evs ?? []).filter((e) => e.status === "solicitado").flatMap((e) => (solDe(e).anexos ?? []).map((a) => a.path)),
  ];
  const assinadas = paths.length ? (await sb.storage.from("fotos").createSignedUrls(paths, 3600)).data ?? [] : [];
  const url = new Map(paths.map((p, k) => [p, assinadas[k]?.signedUrl ?? ""]));

  const posts: Post[] = [];
  for (const r of rdos ?? []) {
    const eq = (r.mao_de_obra as { funcao: string; qtd: number }[] | null) ?? [];
    const at = (rat ?? []).filter((x) => x.rdo_id === r.id).map((x) => (Array.isArray(x.atividades) ? x.atividades[0] : x.atividades) as { descricao: string } | null).filter(Boolean).map((a) => a!.descricao);
    const cl = r.clima as { manha?: string; tarde?: string } | null;
    posts.push({
      chave: "r" + r.id, autorId: r.enviado_por ?? r.criado_por, em: r.enviado_em!, obra: r.obra_id, obraNome: nomeObra.get(r.obra_id) ?? r.obra_id,
      autor: nomePes.get(r.enviado_por ?? r.criado_por) ?? "", titulo: `Relatório do dia ${new Date(r.data + "T12:00:00").toLocaleDateString("pt-BR")}`,
      texto: r.ocorrencias || undefined,
      lista: [
        ...(at.length ? [`Concluído: ${at.join("; ")}`] : []),
        ...(eq.length ? [`Equipe: ${eq.map((e) => `${e.qtd} ${e.funcao}`).join(", ")}`] : []),
        ...(cl?.manha ? [`Clima: ${cl.manha}${cl.tarde && cl.tarde !== cl.manha ? " / " + cl.tarde : ""}`] : []),
      ],
      midias: (fotos ?? []).filter((f) => f.rdo_id === r.id).map((f) => ({ tipo: "foto", url: url.get(f.path) ?? "" })).filter((m) => m.url),
      link: `/rdo/${r.id}`, selo: r.status === "aprovado" ? "Aprovado" : "Aguardando aprovação",
    });
  }
  for (const e of evs ?? []) {
    const s = solDe(e);
    if (!s || e.status === "nao_urgente") continue;
    const ini = e.status === "solicitado";
    const midias: Midia[] = [];
    if (e.foto_path && url.get(e.foto_path)) midias.push({ tipo: "foto", url: url.get(e.foto_path)! });
    if (ini) for (const a of s.anexos ?? []) if (url.get(a.path)) midias.push({ tipo: a.tipo, url: url.get(a.path)! });
    const rotulo = e.status === "urgente" ? "Marcado como urgente" : stNome({ tipo: s.tipo, status: e.status });
    posts.push({
      chave: "e" + e.id, autorId: e.por, em: e.em, obra: s.obra_id, obraNome: nomeObra.get(s.obra_id) ?? s.obra_id, autor: nomePes.get(e.por) ?? "",
      titulo: `${TIPO_NOME[s.tipo]} nº ${s.num}: ${rotulo}`, texto: ini && s.obs ? s.obs : undefined, midias,
      link: `/solicitacoes?d=${e.solicitacao_id}`, compacto: !midias.length && !(ini && s.obs),
    });
  }
  for (const x of livres ?? []) {
    posts.push({
      chave: "p" + x.id, autorId: x.user_id, em: x.em, obra: x.obra_id ?? "", obraNome: x.obra_id ? nomeObra.get(x.obra_id) ?? x.obra_id : "Propagar (geral)",
      autor: nomePes.get(x.user_id) ?? "", titulo: "", texto: x.texto || undefined,
      midias: ((x.midias ?? []) as { path: string; tipo: string }[]).map((m) => ({ tipo: m.tipo, url: url.get(m.path) ?? "" })).filter((m) => m.url),
    });
  }
  // Conclusões agrupadas por obra, dia e pessoa
  const grupos = new Map<string, { obra: string; em: string; por: string; porId: string; lista: string[] }>();
  for (const c of concl ?? []) {
    const k = `${c.obra_id}|${c.em}|${c.por}`;
    const a = (Array.isArray(c.atividades) ? c.atividades[0] : c.atividades) as { descricao: string } | null;
    if (!grupos.has(k)) grupos.set(k, { obra: c.obra_id, em: c.em, por: c.por_nome || nomePes.get(c.por) || "", porId: c.por, lista: [] });
    if (a) grupos.get(k)!.lista.push(a.descricao);
  }
  for (const [k, g] of grupos) {
    const em = new Date(g.em + "T20:00:00-03:00").toISOString(); // sem hora exata: fim do dia
    if (em >= antes) continue;
    posts.push({ chave: "c" + k, autorId: g.porId, em, obra: g.obra, obraNome: nomeObra.get(g.obra) ?? g.obra, autor: g.por, titulo: `Deu ok em ${g.lista.length} atividade${g.lista.length > 1 ? "s" : ""}`, lista: g.lista, midias: [], link: `/obras/${g.obra}?aba=itens` });
  }

  posts.sort((a, b) => (a.em < b.em ? 1 : -1));
  const pagina = posts.slice(0, POR_PAGINA);
  const proximo = posts.length > POR_PAGINA || (livres ?? []).length === POR_PAGINA || (rdos ?? []).length === POR_PAGINA || (evs ?? []).length === POR_PAGINA * 2 ? pagina[pagina.length - 1]?.em : undefined;
  const chaves = pagina.filter((p) => !p.compacto).map((p) => p.chave);
  const { data: { user } } = await sb.auth.getUser();
  const [{ data: curt }, { data: coms }] = chaves.length
    ? await Promise.all([
        sb.from("feed_curtidas").select("post,user_id").in("post", chaves),
        sb.from("feed_comentarios").select("id,post,texto,user_id,em").in("post", chaves).order("em"),
      ])
    : [{ data: [] }, { data: [] }];
  const eu = nomePes.get(user?.id ?? "") ?? "";
  const q = (p: Record<string, string | undefined>) => "/feed?" + new URLSearchParams(Object.entries({ obra, ...p }).filter(([, v]) => v) as [string, string][]).toString();

  let diaAtual = "";
  return (
    <main className="wrap" style={{ maxWidth: 560 }}>
      <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
        <h2 style={{ marginBottom: 4, flex: 1 }}>Feed</h2>
        <Link href={"/feed/novo" + (obra ? "?obra=" + obra : "")} className="card acc" style={{ margin: 0, padding: "8px 14px", fontWeight: 700, color: "#000" }}>+ Postar</Link>
      </div>
      <Notificacoes />
      <form action="/feed" style={{ display: "flex", gap: 8, marginBottom: 12 }}>
        <select name="obra" defaultValue={obra ?? ""} aria-label="Filtrar por obra" style={{ flex: 2 }}>
          <option value="">Todas as obras</option>
          {(obras ?? []).map((o) => <option key={o.id} value={o.id}>{o.nome}{o.status !== "andamento" ? " (concluída)" : ""}</option>)}
        </select>
        <input type="date" name="dia" defaultValue={dia ?? ""} aria-label="Ir para o dia" style={{ flex: 1 }} />
        <button className="pri">Ver</button>
      </form>
      {!pagina.length && <p className="meta">Nada registrado {dia || antesQ ? "até esse dia" : "ainda"}. Os RDOs enviados, entregas e pedidos aparecem aqui.</p>}
      {pagina.map((p) => {
        const d = diaKey(p.em);
        const cab = d !== diaAtual ? (diaAtual = d, <h3 key={"d" + d} style={{ margin: "18px 0 8px", textTransform: "capitalize" }}>{diaBR(p.em)}</h3>) : null;
        return (
          <div key={p.chave}>
            {cab}
            {p.compacto ? (
              <Link href={p.link ?? "#"} className="meta" style={{ display: "block", textDecoration: "none", padding: "6px 4px 10px", borderLeft: "3px solid var(--acc)", paddingLeft: 10, marginBottom: 8 }}>
                <b style={{ color: "var(--ink)" }}>{p.obraNome}</b> · {p.titulo} · {p.autor} · {hora(p.em)}
              </Link>
            ) : (
              <article id={"p-" + p.chave} className="card" style={{ padding: 0, overflow: "hidden", scrollMarginTop: 70 }}>
                <div style={{ display: "flex", gap: 10, alignItems: "center", padding: "12px 14px" }}>
                  <Avatar nome={p.autor} url={p.autorId ? fotoDe.get(p.autorId) : undefined} />
                  <div style={{ flex: 1, minWidth: 0 }}>
                    {p.obra ? <Link href={q({ obra: p.obra })} style={{ fontWeight: 700, textDecoration: "none" }}>{p.obraNome}</Link> : <b>{p.obraNome}</b>}
                    <div className="meta">{p.autor} · {hora(p.em)}</div>
                  </div>
                  {p.selo && <span className="meta" style={{ fontSize: 12, border: "1px solid var(--line)", borderRadius: 999, padding: "2px 8px", color: p.selo === "Aprovado" ? "var(--ok)" : undefined }}>{p.selo}</span>}
                </div>
                {p.midias.length > 0 && (
                  <div style={{ display: "flex", overflowX: "auto", scrollSnapType: "x mandatory", gap: 2, background: "#000" }}>
                    {p.midias.map((m, k) => m.tipo === "video"
                      ? <video key={k} src={m.url} controls playsInline preload="metadata" style={{ flex: "0 0 100%", width: "100%", maxHeight: 520, scrollSnapAlign: "start" }} />
                      // eslint-disable-next-line @next/next/no-img-element
                      : <img key={k} src={m.url} alt={`Foto ${k + 1} de ${p.midias.length} · ${p.obraNome}`} loading="lazy" style={{ flex: "0 0 100%", width: "100%", maxHeight: 520, objectFit: "cover", scrollSnapAlign: "start" }} />)}
                  </div>
                )}
                <div style={{ padding: "10px 14px 14px" }}>
                  {p.midias.length > 1 && <div className="meta" style={{ fontSize: 12, marginBottom: 4 }}>{p.midias.length} fotos/vídeos · arraste para o lado</div>}
                  {p.titulo && <div style={{ fontWeight: 600 }}>{p.titulo}</div>}
                  {p.texto && <p style={{ margin: "4px 0 0", whiteSpace: "pre-wrap" }}>{p.texto}</p>}
                  {p.lista?.map((l, k) => <div key={k} className="meta" style={{ marginTop: 4 }}>{l}</div>)}
                  {p.link && <Link href={p.link} className="meta" style={{ display: "inline-block", marginTop: 6 }}>Abrir</Link>}
                  <Interacao post={p.chave} obra={p.obra} autorPost={p.autorId} eu={eu}
                    curtidas={(curt ?? []).filter((c) => c.post === p.chave).length}
                    curti={(curt ?? []).some((c) => c.post === p.chave && c.user_id === user?.id)}
                    quem={(curt ?? []).filter((c) => c.post === p.chave).map((c) => (nomePes.get(c.user_id) ?? "").split(" ")[0]).filter(Boolean)}
                    meuFoto={fotoDe.get(user?.id ?? "")}
                    comentarios={(coms ?? []).filter((c) => c.post === p.chave).map((c) => ({ id: c.id, texto: c.texto, autor: (nomePes.get(c.user_id) ?? "").split(" ")[0], foto: fotoDe.get(c.user_id), meu: c.user_id === user?.id, em: c.em }))} />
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
