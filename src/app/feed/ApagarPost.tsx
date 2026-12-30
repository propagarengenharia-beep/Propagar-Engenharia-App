"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { criarClienteNavegador } from "@/lib/supabase/client";

// Excluir uma publicação do feed. Pede confirmação com um segundo toque.
// Post livre (autor ou diretoria): apaga de verdade. Relatório/pedido (só diretoria): sai do feed, mas continua no app.
export default function ApagarPost({ chave, livre }: { chave: string; livre?: string }) {
  const sb = criarClienteNavegador();
  const router = useRouter();
  const [conf, setConf] = useState(false);
  const [erro, setErro] = useState("");
  const [indo, setIndo] = useState(false);

  async function apagar() {
    setIndo(true); setErro("");
    if (livre) {
      const r = await sb.from("feed_posts").delete().eq("id", livre).select("id");
      if (r.error || !r.data?.length) { setIndo(false); return setErro("Não foi possível excluir."); }
      await Promise.all([
        sb.from("feed_curtidas").delete().eq("post", chave),
        sb.from("feed_comentarios").delete().eq("post", chave),
      ]);
    } else {
      const r = await sb.from("feed_ocultos").upsert({ post: chave }, { onConflict: "post", ignoreDuplicates: true });
      if (r.error) { setIndo(false); return setErro("Não foi possível excluir."); }
    }
    setIndo(false);
    router.refresh();
  }

  if (!conf) return (
    <button type="button" onClick={() => setConf(true)} aria-label="Excluir do feed" title="Excluir do feed"
      style={{ background: "none", border: "1px solid var(--line)", borderRadius: 10, fontSize: 22, minHeight: 44, minWidth: 44, padding: 0, cursor: "pointer", color: "var(--mut, #777)", flex: "0 0 auto" }}>⋯</button>
  );
  return (
    <div style={{ display: "flex", flexWrap: "wrap", gap: 6, alignItems: "center", justifyContent: "flex-end", flex: "0 0 auto" }}>
      <button type="button" onClick={apagar} disabled={indo} className="btn-mini" style={{ background: "#c0392b", color: "#fff", borderColor: "#c0392b" }}>{indo ? "Excluindo…" : "Excluir do feed"}</button>
      <button type="button" onClick={() => setConf(false)} className="btn-mini">Cancelar</button>
      {!livre && <span className="meta" style={{ flexBasis: "100%", textAlign: "right", fontSize: 12 }}>{chave.startsWith("r") ? "O relatório continua no app." : "O pedido continua no app."}</span>}
      {erro && <span className="meta" style={{ color: "#c0392b" }}>{erro}</span>}
    </div>
  );
}
