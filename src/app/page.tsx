import Link from "next/link";
import { redirect } from "next/navigation";
import { criarClienteServidor } from "@/lib/supabase/server";
import { brl } from "@/lib/tipos";
import Sair from "./Sair";
import Notificacoes from "./Notificacoes";
import Avatar from "./Avatar";
import { urlsDeFoto } from "@/lib/avatar";

export const dynamic = "force-dynamic";

export default async function Inicio() {
  const sb = await criarClienteServidor();
  const { data: obras } = await sb.from("obras").select("id,numero,nome,cliente,apto,endereco,responsavel_nome,contrato_assinado,status")
    .eq("status", "andamento").order("numero", { ascending: false });
  const { data: eu } = await sb.from("profiles").select("id,nome,perfil,foto").eq("id", (await sb.auth.getUser()).data.user?.id ?? "").single();
  const diretor = eu?.perfil === "diretor";
  if (eu?.perfil === "logistica" || eu?.perfil === "motorista") redirect("/solicitacoes");
  const avancos = await Promise.all((obras ?? []).map((o) => sb.rpc("avanco_obra", { o: o.id }).single<{ pct: number; executado: number | null; total: number | null }>()));

  return (
    <main className="wrap">
      <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
        <h2 style={{ flex: 1 }}>Obras em andamento</h2>
        <Link href="/perfil" aria-label="Meu perfil e foto" style={{ display: "flex" }}><Avatar nome={eu?.nome ?? ""} url={eu ? (await urlsDeFoto(sb, [eu])).get(eu.id) : undefined} tam={42} /></Link>
        <Sair />
      </div>
      <Notificacoes />
      {diretor && (
        <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginBottom: 8 }}>
          <Link href="/reuniao" className="card pri" style={{ flex: 1, margin: 0, padding: "10px 12px", textAlign: "center", fontWeight: 700 }}>Reunião</Link>
          <Link href="/obras/nova" className="card" style={{ flex: 1, margin: 0, padding: "10px 12px", textAlign: "center", fontWeight: 700 }}>+ Nova obra</Link>
          <Link href="/usuarios" className="card" style={{ flex: 1, margin: 0, padding: "10px 12px", textAlign: "center", fontWeight: 700 }}>Usuários</Link>
          <Link href="/config" className="card" aria-label="Configurações" style={{ margin: 0, padding: "10px 12px", textAlign: "center", fontWeight: 700 }}>⚙</Link>
        </div>
      )}
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8, marginBottom: 12 }}>
        <Link href="/relatorio" className="card acc" style={{ flex: 1, margin: 0, textAlign: "center", fontWeight: 700, color: "#000" }}>Relatório de obra</Link>
        <Link href="/solicitacoes" className="card acc" style={{ flex: 1, margin: 0, textAlign: "center", fontWeight: 700, color: "#000" }}>Solicitações</Link>
        {eu?.perfil !== "cliente" && eu?.perfil !== "arquiteta" && <Link href="/feed" className="card" style={{ flex: 1, margin: 0, textAlign: "center", fontWeight: 700 }}>Feed</Link>}
        <Link href="/estoque" className="card" style={{ flex: 1, margin: 0, textAlign: "center", fontWeight: 700 }}>Estoque</Link>
      </div>
      {(obras ?? []).map((o, k) => {
        const a = avancos[k].data;
        const pct = Number(a?.pct ?? 0);
        return (
          <Link key={o.id} href={`/obras/${o.id}`} className="card obra">
            <div style={{ flex: 1 }}>
              <h3>{o.nome}</h3>
              <div className="meta">
                {o.cliente}
                {o.responsavel_nome ? ` · Resp.: ${o.responsavel_nome}` : ""}
                {diretor && a ? ` · ${brl(a.executado)} de ${brl(a.total)}` : ""}
                {diretor && !o.contrato_assinado ? <b className="ruim"> · falta contrato assinado</b> : null}
              </div>
              <div className="bar"><i style={{ width: `${pct}%` }} /></div>
            </div>
            <div className="pct">{Math.round(pct)}%</div>
          </Link>
        );
      })}
    </main>
  );
}
