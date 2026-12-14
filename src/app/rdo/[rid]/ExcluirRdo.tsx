"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { criarClienteNavegador } from "@/lib/supabase/client";

// Só a diretoria: excluir o relatório inteiro (fotos, vídeos e atividades marcadas nele).
export default function ExcluirRdo({ id, obraId, aprovado }: { id: string; obraId: string; aprovado: boolean }) {
  const sb = criarClienteNavegador();
  const router = useRouter();
  const [conf, setConf] = useState(false);
  const [indo, setIndo] = useState(false);
  const [erro, setErro] = useState("");

  async function excluir() {
    setIndo(true); setErro("");
    const r = await sb.from("rdos").delete().eq("id", id).select("id");
    setIndo(false);
    if (r.error || !r.data?.length) return setErro("Não foi possível excluir" + (r.error ? ": " + r.error.message : "."));
    router.push(`/obras/${obraId}`);
    router.refresh();
  }

  return (
    <div className="card" style={{ borderColor: "#d64545" }}>
      {!conf ? (
        <button type="button" onClick={() => setConf(true)} style={{ width: "100%", background: "none", color: "#c0392b", borderColor: "#d64545", fontWeight: 700 }}>
          Excluir relatório
        </button>
      ) : (
        <>
          <p style={{ marginTop: 0 }}>
            <b>Excluir este relatório?</b> Some do app junto com as fotos, os vídeos e as atividades marcadas nele.
            {aprovado ? " Como já foi aprovado, o avanço da obra é recalculado sem ele." : ""} Não dá para desfazer.
          </p>
          <div style={{ display: "flex", gap: 8 }}>
            <button type="button" onClick={excluir} disabled={indo} style={{ flex: 1, background: "#c0392b", borderColor: "#c0392b", color: "#fff", fontWeight: 700 }}>{indo ? "Excluindo…" : "Sim, excluir"}</button>
            <button type="button" onClick={() => setConf(false)} style={{ flex: 1 }}>Cancelar</button>
          </div>
        </>
      )}
      {erro && <p className="erro" role="alert">{erro}</p>}
    </div>
  );
}
