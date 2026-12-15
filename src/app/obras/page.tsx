import Link from "next/link";
import { criarClienteServidor, usuarioAtual } from "@/lib/supabase/server";
import { brl, veAvanco } from "@/lib/tipos";
import { hojeBR, TIPO_NOME } from "@/lib/solic";

export const dynamic = "force-dynamic";

export default async function Inicio() {
  const sb = await criarClienteServidor();
  const uid = (await usuarioAtual(sb)).data.user?.id ?? "";
  const hoje = hojeBR();
  // Rapidez: obras, perfil e o "Para fazer hoje" (RDO para aprovar, meus rascunhos, pedidos atrasados, obras sem RDO) numa leva só
  const [{ data: obras }, { data: eu }, { data: rdosAb }, { data: atras }, { data: ults }] = await Promise.all([
    sb.from("obras").select("id,numero,nome,cliente,apto,endereco,responsavel_nome,contrato_assinado,status,foto")
      .eq("status", "andamento").order("numero", { ascending: false }),
    sb.from("profiles").select("perfil").eq("id", uid).single(),
    sb.from("rdos").select("id,obra_id,data,status,criado_por").in("status", ["rascunho", "enviado"]).order("data"),
    sb.from("solicitacoes").select("id,num,tipo,obra_id,precisa_ate,status").not("status", "in", "(entregue,concluido)").lt("precisa_ate", hoje).order("precisa_ate"),
    sb.from("rdos").select("obra_id,data").neq("status", "rascunho").gte("data", new Date(Date.now() - 60 * 86400e3).toISOString().slice(0, 10)).order("data", { ascending: false }),
  ]);
  const aprova = eu?.perfil === "diretor" || eu?.perfil === "engenheiro";
  const vePct = veAvanco(eu?.perfil);
  const interno = !!eu && !["cliente", "arquiteta"].includes(eu.perfil);
  const rdosAbertos = interno ? rdosAb : [], atrasados = interno ? atras : [], ultimos = interno ? ults : [];
  // Obra 00 = Assistência técnica: não conta como obra em andamento e não tem % nem contrato
  const assist = (obras ?? []).filter((o) => o.numero === 0);
  const proj = (obras ?? []).filter((o) => o.numero !== 0);
  const nomeObra = new Map((obras ?? []).map((o) => [o.id, o.nome]));
  const ultimoRdo = new Map<string, string>();
  for (const r of ultimos ?? []) if (!ultimoRdo.has(r.obra_id)) ultimoRdo.set(r.obra_id, r.data);
  const dias = (d?: string) => (d ? Math.round((Date.parse(hoje) - Date.parse(d)) / 86400e3) : null);
  const paraAprovar = eu?.perfil === "diretor" ? (rdosAbertos ?? []).filter((r) => r.status === "enviado") : [];
  const meusRascunhos = (rdosAbertos ?? []).filter((r) => r.status === "rascunho" && r.criado_por === uid);
  const semRdo = aprova ? proj.map((o) => ({ o, d: dias(ultimoRdo.get(o.id)) })).filter((x) => x.d === null || x.d >= 3).sort((a, b) => (b.d ?? 999) - (a.d ?? 999)) : [];
  const dBR = (d: string) => d.split("-").reverse().slice(0, 2).join("/");
  const tarefas = paraAprovar.length + meusRascunhos.length + (atrasados ?? []).length + semRdo.length;
  const diretor = eu?.perfil === "diretor";
  const comFoto = (obras ?? []).filter((o) => o.foto);
  const [avancos, capas] = await Promise.all([
    Promise.all(proj.map((o) => !vePct ? Promise.resolve({ data: null }) : sb.rpc("avanco_obra", { o: o.id }).single<{ pct: number; executado: number | null; total: number | null }>())),
    comFoto.length ? sb.storage.from("fotos").createSignedUrls(comFoto.map((o) => o.foto as string), 3600) : Promise.resolve({ data: [] }),
  ]);
  const capa = new Map(comFoto.map((o, k) => [o.id, capas.data?.[k]?.signedUrl ?? ""]));
  const Capa = ({ id }: { id: string }) => capa.get(id) ? <img src={capa.get(id)} alt="" style={{ width: 56, height: 56, objectFit: "cover", borderRadius: 10, flex: "0 0 auto", marginRight: 12 }} /> : null;

  return (
    <main className="wrap">
      {interno && tarefas > 0 && (
        <div className="card" style={{ borderLeft: "5px solid var(--acc)" }}>
          <h3 style={{ marginTop: 0 }}>Para fazer hoje</h3>
          {paraAprovar.length > 0 && <>
            <div className="meta" style={{ fontWeight: 700, marginTop: 4 }}>RDO esperando sua aprovação ({paraAprovar.length})</div>
            {paraAprovar.map((r) => <Link key={r.id} href={`/rdo/${r.id}`} style={{ display: "block", padding: "8px 0", borderBottom: "1px solid var(--line)" }}>{nomeObra.get(r.obra_id) ?? r.obra_id} · {dBR(r.data)} <b style={{ float: "right" }}>Aprovar ›</b></Link>)}
          </>}
          {meusRascunhos.length > 0 && <>
            <div className="meta" style={{ fontWeight: 700, marginTop: 10 }}>RDO começado e não enviado ({meusRascunhos.length})</div>
            {meusRascunhos.map((r) => <Link key={r.id} href={`/rdo/${r.id}`} style={{ display: "block", padding: "8px 0", borderBottom: "1px solid var(--line)" }}>{nomeObra.get(r.obra_id) ?? r.obra_id} · {dBR(r.data)} <b style={{ float: "right" }}>Terminar ›</b></Link>)}
          </>}
          {(atrasados ?? []).length > 0 && <>
            <div className="meta" style={{ fontWeight: 700, marginTop: 10, color: "var(--bad)" }}>Pedidos atrasados ({(atrasados ?? []).length})</div>
            {(atrasados ?? []).map((x) => <Link key={x.id} href={`/solicitacoes?d=${x.id}`} style={{ display: "block", padding: "8px 0", borderBottom: "1px solid var(--line)" }}><span style={{ color: "var(--bad)" }}>●</span> {TIPO_NOME[x.tipo as keyof typeof TIPO_NOME]} nº {x.num} · {nomeObra.get(x.obra_id) ?? x.obra_id} <span className="meta">· era até {dBR(x.precisa_ate)}</span></Link>)}
          </>}
          {semRdo.length > 0 && <>
            <div className="meta" style={{ fontWeight: 700, marginTop: 10 }}>Obras sem RDO há 3 dias ou mais ({semRdo.length})</div>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginTop: 6 }}>
              {semRdo.map(({ o, d }) => <Link key={o.id} href={`/obras/${o.id}`} className="meta" style={{ border: "1px solid var(--line)", borderRadius: 999, padding: "4px 10px", textDecoration: "none" }}>{o.nome.replace(/ · .*/, "")} · {d === null ? "sem RDO" : `${d} dias`}</Link>)}
            </div>
          </>}
        </div>
      )}
      <h2>Obras em andamento <span style={{ background: "#EBBE12", color: "#000", borderRadius: 999, padding: "1px 10px", fontSize: 16, verticalAlign: "middle" }}>{proj.length}</span></h2>
      {proj.map((o, k) => {
        const a = avancos[k].data;
        const pct = Number(a?.pct ?? 0);
        return (
          <Link key={o.id} href={`/obras/${o.id}`} className="card obra">
            <Capa id={o.id} />
            <div style={{ flex: 1 }}>
              <h3>{o.nome}</h3>
              <div className="meta">
                {o.cliente}
                {o.responsavel_nome ? ` · Resp.: ${o.responsavel_nome}` : ""}
                {interno && ultimoRdo.has(o.id) ? ` · último RDO ${dias(ultimoRdo.get(o.id)) === 0 ? "hoje" : dias(ultimoRdo.get(o.id)) === 1 ? "ontem" : `há ${dias(ultimoRdo.get(o.id))} dias`}` : ""}
                {diretor && a ? ` · ${brl(a.executado)} de ${brl(a.total)}` : ""}
                {diretor && !o.contrato_assinado ? <b className="ruim"> · falta contrato assinado</b> : null}
              </div>
              {vePct && <div className="bar"><i style={{ width: `${pct}%` }} /></div>}
            </div>
            {vePct && <div className="pct">{Math.round(pct)}%</div>}
          </Link>
        );
      })}
      {assist.map((o) => (
        <Link key={o.id} href={`/obras/${o.id}`} className="card obra" style={{ borderLeft: "5px solid var(--acc)" }}>
          <Capa id={o.id} />
          <div style={{ flex: 1 }}>
            <h3>{o.nome}</h3>
            <div className="meta">Relatórios e pedidos de assistência técnica{o.responsavel_nome ? ` · Resp.: ${o.responsavel_nome}` : ""}</div>
          </div>
        </Link>
      ))}
    </main>
  );
}
