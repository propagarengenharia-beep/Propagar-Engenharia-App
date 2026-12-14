"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { criarClienteNavegador } from "@/lib/supabase/client";

// Apagar um post livre do feed (autor ou diretoria). Pede confirmação com um segundo toque.
export default function ApagarPost({ id }: { id: string }) {
  const sb = criarClienteNavegador();
  const router = useRouter();
  const [conf, setConf] = useState(false);
  const [erro, setErro] = useState("");
  const [indo, setIndo] = useState(false);

  async function apagar() {
    setIndo(true); setErro("");
    const r = await sb.from("feed_posts").delete().eq("id", id).select("id");
    setIndo(false);
    if (r.error || !r.data?.length) return setErro("Não foi possível apagar.");
    const chave = "p" + id;
    await Promise.all([
      sb.from("feed_curtidas").delete().eq("post", chave),
      sb.from("feed_comentarios").delete().eq("post", chave),
    ]);
    router.refresh();
  }

  if (!conf) return <button type="button" onClick={() => setConf(true)} aria-label="Apagar post" title="Apagar post" style={{ background: "none", border: 0, fontSize: 20, padding: "4px 6px", cursor: "pointer", color: "var(--mut, #777)" }}>⋯</button>;
  return (
    <div style={{ display: "flex", gap: 6, alignItems: "center" }}>
      <button type="button" onClick={apagar} disabled={indo} style={{ background: "#c0392b", color: "#fff", border: 0, borderRadius: 8, padding: "6px 10px", fontWeight: 700, fontSize: 13 }}>{indo ? "Apagando…" : "Apagar post"}</button>
      <button type="button" onClick={() => setConf(false)} style={{ background: "none", border: "1px solid var(--line)", borderRadius: 8, padding: "6px 10px", fontSize: 13 }}>Cancelar</button>
      {erro && <span className="meta" style={{ color: "#c0392b" }}>{erro}</span>}
    </div>
  );
}
