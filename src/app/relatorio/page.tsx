import Link from "next/link";
import { criarClienteServidor } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

// Atalho da tela inicial: escolher a obra e já abrir o RDO de hoje.
export default async function Relatorio() {
  const sb = await criarClienteServidor();
  const uid = (await sb.auth.getUser()).data.user?.id ?? "";
  const { data: eu } = await sb.from("profiles").select("perfil").eq("id", uid).single();
  const podeCriar = ["diretor", "engenheiro", "encarregado"].includes(eu?.perfil ?? "");
  const { data: obras } = await sb.from("obras").select("id,nome,apto,cliente")
    .eq("status", "andamento").order("numero", { ascending: false });
  const hoje = new Date(Date.now() - 3 * 3600e3).toISOString().slice(0, 10);
  const { data: deHoje } = await sb.from("rdos").select("id,obra_id,status").eq("data", hoje);
  const ST: Record<string, string> = { rascunho: "Rascunho", enviado: "Aguardando aprovação", aprovado: "Aprovado" };

  return (
    <main className="wrap">
      <Link href="/" className="meta">‹ Obras</Link>
      <h2>Relatório de obra</h2>
      {!podeCriar ? (
        <p className="meta">Seu perfil não faz relatório de obra.</p>
      ) : (
        <>
          <p className="meta">Toque na obra para fazer o relatório de hoje.</p>
          {(obras ?? []).map((o) => {
            const r = (deHoje ?? []).find((x) => x.obra_id === o.id);
            const href = r ? `/rdo/${r.id}` : `/obras/${o.id}/novo-rdo`;
            return (
              <Link key={o.id} href={href} prefetch={false} className="card obra">
                <div style={{ flex: 1 }}>
                  <h3>{o.nome}</h3>
                  <div className="meta">{[o.cliente, o.apto].filter(Boolean).join(" · ")}</div>
                </div>
                <div style={{ fontWeight: 700, textAlign: "right" }}>
                  {r ? <>Abrir de hoje<div className="meta">{ST[r.status] ?? r.status}</div></> : "+ Novo RDO"}
                </div>
              </Link>
            );
          })}
        </>
      )}
    </main>
  );
}
