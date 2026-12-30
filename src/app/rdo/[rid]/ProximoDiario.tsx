"use client";
// Botão "Próximo diário" (ideia do usuário de 23/12, feito em 30/12): aparece depois de salvar ou
// aprovar um RDO e leva ao próximo diário ainda aberto. Diretoria: primeiro os que esperam aprovação,
// depois os próprios rascunhos. Demais: os próprios rascunhos. Não pula sozinho; sem nenhum, não aparece.
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { criarClienteNavegador } from "@/lib/supabase/client";

type Prox = { id: string; obra: string; data: string; aprovar: boolean; total: number };
const dBR = (d: string) => new Date(d + "T12:00").toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" });

export default function ProximoDiario({ atual, uid, diretoria, vez }: { atual: string; uid: string; diretoria: boolean; vez: number }) {
  const sb = criarClienteNavegador();
  const router = useRouter();
  const [p, setP] = useState<Prox | null>(null);
  const [indo, setIndo] = useState(false);

  useEffect(() => {
    if (!vez || !uid) return;
    let vivo = true;
    (async () => {
      const { data } = await sb.from("rdos").select("id,obra_id,data,status,criado_por")
        .in("status", diretoria ? ["enviado", "rascunho"] : ["rascunho"]).neq("id", atual).order("data").order("id");
      const l = (data ?? []).filter((r) => (diretoria && r.status === "enviado") || (r.status === "rascunho" && r.criado_por === uid));
      l.sort((a, b) => Number(b.status === "enviado") - Number(a.status === "enviado")); // aprovação primeiro (sort estável mantém a data)
      if (!vivo) return;
      if (!l.length) return setP(null);
      const { data: o } = await sb.from("obras").select("nome").eq("id", l[0].obra_id).single();
      if (vivo) setP({ id: l[0].id, obra: o?.nome ?? "Obra", data: l[0].data, aprovar: l[0].status === "enviado", total: l.length });
    })();
    return () => { vivo = false; };
  }, [vez, atual, uid, diretoria]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!p) return null;
  // Tamanho normal, em caixa (pedido do usuário 30/12: "um botão que dê pra ver já tá bom")
  return (
    <button type="button" className="btn-caixa" disabled={indo} onClick={() => { setIndo(true); router.push(`/rdo/${p.id}`); }}
      aria-label={`Próximo diário: ${p.obra}, ${dBR(p.data)}, ${p.aprovar ? "para aprovar" : "para terminar"}`} style={{ marginTop: 10, minHeight: 52 }}>
      {indo ? "Abrindo…" : <>Próximo diário <span className="meta" style={{ fontWeight: 500 }}>· {p.obra} · {dBR(p.data)}{p.total > 1 ? ` · faltam ${p.total}` : ""}</span> ›</>}
    </button>
  );
}
