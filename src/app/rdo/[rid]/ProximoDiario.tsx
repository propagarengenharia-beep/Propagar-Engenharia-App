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
  return (
    <div className="card" style={{ marginTop: 10 }}>
      <button type="button" className="acc" disabled={indo} onClick={() => { setIndo(true); router.push(`/rdo/${p.id}`); }}
        style={{ width: "100%", minHeight: 60, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 2, fontSize: 17 }}>
        <span style={{ fontWeight: 700 }}>{indo ? "Abrindo…" : "Próximo diário ›"}</span>
        <span style={{ fontSize: 14, fontWeight: 500 }}>{p.obra} · {dBR(p.data)} · {p.aprovar ? "para aprovar" : "para terminar"}</span>
      </button>
      <p className="meta" style={{ margin: "6px 0 0", textAlign: "center" }}>
        {p.total === 1 ? "É o último diário aberto." : `Faltam ${p.total} diários abertos.`}
      </p>
    </div>
  );
}
