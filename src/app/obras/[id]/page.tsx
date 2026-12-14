import Link from "next/link";
import { notFound } from "next/navigation";
import { criarClienteServidor } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export default async function Obra({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const sb = await criarClienteServidor();
  const { data: o } = await sb.from("obras").select("*").eq("id", id).single();
  if (!o) notFound();
  const { data: a } = await sb.rpc("avanco_obra", { o: id }).single<{ pct: number }>();
  const { data: rdos } = await sb.from("rdos").select("id,data,status").eq("obra_id", id).order("data", { ascending: false });
  return (
    <main className="wrap">
      <Link href="/" className="meta">‹ Obras</Link>
      <h2 style={{ marginBottom: 0 }}>{o.nome}</h2>
      <p className="meta" style={{ marginTop: 4 }}>{o.apto ? `${o.apto} · ` : ""}{o.endereco}</p>
      <div className="card">
        <div className="meta">Avanço físico ponderado</div>
        <div style={{ font: "700 36px/1 system-ui" }}>{Number(a?.pct ?? 0).toLocaleString("pt-BR")}%</div>
        <div className="bar" style={{ height: 10 }}><i style={{ width: `${a?.pct ?? 0}%` }} /></div>
      </div>
      <h3>Relatórios diários</h3>
      {(rdos ?? []).length === 0 && <p className="meta">Nenhum relatório ainda.</p>}
      {(rdos ?? []).map((r) => (
        <div key={r.id} className="card">RDO de {new Date(r.data + "T12:00").toLocaleDateString("pt-BR")} · {r.status}</div>
      ))}
    </main>
  );
}
