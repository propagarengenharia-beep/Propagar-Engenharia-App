"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { criarClienteNavegador } from "@/lib/supabase/client";
import Visualizador from "@/lib/Visualizador";

export type Registro = { id: string; em: string; texto: string; autor: string; meu: boolean; midias: { tipo: "foto" | "video"; url: string }[] };

export default function Historico({ registros, diretor }: { registros: Registro[]; diretor: boolean }) {
  const sb = criarClienteNavegador();
  const router = useRouter();
  const [apagar, setApagar] = useState("");
  const [msg, setMsg] = useState("");
  const [vis, setVis] = useState<number | null>(null);
  const todas = registros.flatMap((r) => r.midias); // todas as fotos da assistência, para arrastar entre elas
  const quando = (d: string) => new Date(d).toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo", day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" }).replace(",", "");

  async function remover(id: string) {
    if (apagar !== id) return setApagar(id);
    const r = await sb.from("assist_registros").delete().eq("id", id);
    setApagar("");
    if (r.error) return setMsg("Não apagou: " + r.error.message);
    router.refresh();
  }

  return (
    <div className="card">
      {vis !== null && <Visualizador midias={todas} inicial={vis} fechar={() => setVis(null)} />}
      <h3 style={{ marginTop: 0 }}>Histórico ({registros.length})</h3>
      {!registros.length && <p className="meta" style={{ marginBottom: 0 }}>Nenhum registro ainda. Use o Novo registro para colocar fotos e comentários.</p>}
      {registros.map((r) => (
        <div key={r.id} style={{ borderLeft: "4px solid var(--acc)", padding: "4px 0 4px 10px", margin: "12px 0" }}>
          <div style={{ display: "flex", justifyContent: "space-between", gap: 8, alignItems: "baseline" }}>
            <b>{r.autor}</b><span className="meta" style={{ fontSize: 13, whiteSpace: "nowrap" }}>{quando(r.em)}</span>
          </div>
          {r.texto && <div style={{ whiteSpace: "pre-wrap", marginTop: 4 }}>{r.texto}</div>}
          {r.midias.length > 0 && (
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(100px, 1fr))", gap: 6, marginTop: 8 }}>
              {r.midias.map((m, k) => m.tipo === "video"
                ? <video key={k} src={m.url} controls playsInline preload="metadata" style={{ width: "100%", aspectRatio: "1", objectFit: "cover", borderRadius: 8, background: "#000" }} />
                // eslint-disable-next-line @next/next/no-img-element
                : <button key={k} type="button" onClick={() => setVis(todas.indexOf(m))} aria-label={"Abrir foto " + (k + 1) + " em tela cheia"} style={{ padding: 0, border: 0, minHeight: 0, background: "none" }}><img src={m.url} alt={"Foto " + (k + 1)} loading="lazy" style={{ width: "100%", aspectRatio: "1", objectFit: "cover", borderRadius: 8, display: "block" }} /></button>)}
            </div>
          )}
          {(r.meu || diretor) && <button type="button" onClick={() => remover(r.id)} className="btn-mini" style={{ marginTop: 8, minHeight: 40, fontSize: 14, color: apagar === r.id ? "var(--bad)" : undefined }}>{apagar === r.id ? "Toque de novo para apagar" : "Apagar registro"}</button>}
        </div>
      ))}
      {msg && <p className="erro" role="status">{msg}</p>}
    </div>
  );
}
