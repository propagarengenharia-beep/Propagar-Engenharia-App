import Link from "next/link";
import { notFound } from "next/navigation";
import { criarClienteServidor } from "@/lib/supabase/server";
import Checklist from "./Checklist";
import { veAvanco } from "@/lib/tipos";

export const dynamic = "force-dynamic";

export default async function Obra({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ aba?: string }> }) {
  const { id } = await params;
  const aba = (await searchParams).aba === "itens" ? "itens" : "rdo";
  const sb = await criarClienteServidor();
  const { data: o } = await sb.from("obras").select("*").eq("id", id).single();
  if (!o) notFound();
  const { data: { user } } = await sb.auth.getUser();
  const { data: eu } = await sb.from("profiles").select("perfil").eq("id", user?.id ?? "").single();
  const podeMarcar = eu?.perfil === "diretor" || eu?.perfil === "engenheiro";
  const assist = o.numero === 0; // obra 00 = Assistência técnica, sem contrato nem %
  const vePct = veAvanco(eu?.perfil) && !assist;
  const { data: a } = vePct ? await sb.rpc("avanco_obra", { o: id }).single<{ pct: number }>() : { data: null };

  let corpo;
  if (aba === "itens") {
    const [{ data: itens }, { data: ativs }, { data: conc }, { data: feitas }, { data: pcts }] = await Promise.all([
      sb.from("itens").select("id,cod,descricao,ordem").eq("obra_id", id).order("ordem"),
      sb.from("atividades").select("id,item_id,descricao,ordem").eq("obra_id", id).order("ordem"),
      sb.from("conclusoes").select("atividade_id,em,por_nome").eq("obra_id", id),
      sb.rpc("atividades_feitas", { o: id }),
      sb.rpc("avanco_itens", { o: id }),
    ]);
    const fset = new Set((feitas ?? []).map((f: { atividade_id: string }) => f.atividade_id));
    const cmap = new Map((conc ?? []).map((c) => [c.atividade_id, c]));
    const pmap = new Map((pcts ?? []).map((p: { item_id: string; pct: number }) => [p.item_id, p.pct]));
    const lista = (itens ?? []).map((i) => ({
      id: i.id, cod: i.cod, descricao: i.descricao, pct: Number(pmap.get(i.id) ?? 0),
      ativs: (ativs ?? []).filter((x) => x.item_id === i.id).map((x) => ({
        id: x.id, descricao: x.descricao, feita: fset.has(x.id), conc: cmap.get(x.id),
      })),
    }));
    corpo = (
      <>
        <p className="meta">
          O % sobe com as atividades concluídas em RDOs aprovados
          {podeMarcar ? ". Engenheiro e diretor podem marcar aqui direto: toque na atividade para dar o ok (toque de novo para desfazer)." : " ou validadas pelo engenheiro."}
        </p>
        <Checklist obraId={id} itens={lista} podeMarcar={podeMarcar} vePct={vePct} />
      </>
    );
  } else {
    const { data: rdos } = await sb.from("rdos").select("id,data,status").eq("obra_id", id).order("data", { ascending: false });
    const podeCriar = ["diretor", "engenheiro", "encarregado"].includes(eu?.perfil ?? "");
    const ST: Record<string, string> = { rascunho: "Rascunho", enviado: "Aguardando aprovação", aprovado: "Aprovado" };
    corpo = (
      <>
        {podeCriar && <a href={`/obras/${id}/novo-rdo`} className="card acc" style={{ textAlign: "center", fontWeight: 700 }}>+ Novo RDO</a>}
        {(rdos ?? []).length === 0 && <p className="meta">Nenhum relatório ainda.</p>}
        {(rdos ?? []).map((r) => (
          <Link key={r.id} href={`/rdo/${r.id}`} className="card obra">
            <div style={{ flex: 1 }}><b>RDO de {new Date(r.data + "T12:00").toLocaleDateString("pt-BR")}</b></div>
            <span className="meta">{ST[r.status] ?? r.status}</span>
          </Link>
        ))}
      </>
    );
  }

  return (
    <main className="wrap">
      <Link href="/obras" className="meta">‹ Obras</Link>
      <h2 style={{ marginBottom: 0 }}>{o.nome}</h2>
      <p className="meta" style={{ marginTop: 4 }}>{o.apto ? `${o.apto} · ` : ""}{o.endereco}</p>
      {vePct && <div className="card">
        <div className="meta">Avanço físico ponderado</div>
        <div style={{ font: "700 36px/1 system-ui" }}>{Number(a?.pct ?? 0).toLocaleString("pt-BR")}%</div>
        <div className="bar" style={{ height: 10 }}><i style={{ width: `${a?.pct ?? 0}%` }} /></div>
      </div>}
      {!assist && <nav className="abas">
        <Link href={`/obras/${id}`} className={aba === "rdo" ? "on" : ""}>Relatórios diários</Link>
        <Link href={`/obras/${id}?aba=itens`} className={aba === "itens" ? "on" : ""}>Itens do contrato</Link>
      </nav>}
      {corpo}
    </main>
  );
}
