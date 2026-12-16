"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { criarClienteNavegador } from "@/lib/supabase/client";

type A = { id: string; num: number; obra: string; cliente: string; endereco: string; descricao: string; status: string; criado: string; concluida: string };

export default function Cabecalho({ a, diretor }: { a: A; diretor: boolean }) {
  const sb = criarClienteNavegador();
  const router = useRouter();
  const [editar, setEditar] = useState(false);
  const [f, setF] = useState({ obra: a.obra, cliente: a.cliente, endereco: a.endereco, descricao: a.descricao });
  const [ocupado, setOcupado] = useState(false);
  const [msg, setMsg] = useState("");
  const [excluir, setExcluir] = useState(false);
  const aberta = a.status === "aberta";

  async function salvar() {
    if (!f.obra.trim()) return setMsg("Digite qual é a obra.");
    setOcupado(true); setMsg("");
    const r = await sb.from("assistencias").update({ obra: f.obra.trim(), cliente: f.cliente.trim() || null, endereco: f.endereco.trim() || null, descricao: f.descricao.trim() || null }).eq("id", a.id);
    setOcupado(false);
    if (r.error) return setMsg("Não salvou: " + r.error.message);
    setEditar(false); router.refresh();
  }
  async function status(novo: "aberta" | "concluida") {
    setOcupado(true); setMsg("");
    const r = await sb.from("assistencias").update({ status: novo }).eq("id", a.id);
    setOcupado(false);
    if (r.error) return setMsg("Não salvou: " + r.error.message);
    router.refresh();
  }
  async function apagar() {
    if (!excluir) return setExcluir(true);
    setOcupado(true);
    const r = await sb.from("assistencias").delete().eq("id", a.id);
    setOcupado(false);
    if (r.error) return setMsg("Não apagou: " + r.error.message);
    router.push("/assistencia"); router.refresh();
  }

  if (editar) return (
    <div className="card">
      <h3 style={{ marginTop: 0 }}>Editar assistência nº {a.num}</h3>
      <label htmlFor="eo">Obra *</label>
      <input id="eo" value={f.obra} onChange={(e) => setF({ ...f, obra: e.target.value })} style={{ minHeight: 50 }} />
      <label htmlFor="ec">Cliente</label>
      <input id="ec" value={f.cliente} onChange={(e) => setF({ ...f, cliente: e.target.value })} style={{ minHeight: 50 }} />
      <label htmlFor="ee">Endereço</label>
      <input id="ee" value={f.endereco} onChange={(e) => setF({ ...f, endereco: e.target.value })} style={{ minHeight: 50 }} />
      <label htmlFor="ed">O que o cliente pediu / qual o problema</label>
      <textarea id="ed" rows={4} value={f.descricao} onChange={(e) => setF({ ...f, descricao: e.target.value })} />
      {msg && <p className="erro" role="status">{msg}</p>}
      <button className="pri" disabled={ocupado} onClick={salvar} style={{ width: "100%", minHeight: 52, marginTop: 12 }}>Salvar</button>
      <button disabled={ocupado} onClick={() => { setEditar(false); setF({ obra: a.obra, cliente: a.cliente, endereco: a.endereco, descricao: a.descricao }); }} style={{ width: "100%", marginTop: 8 }}>Cancelar</button>
      {diretor && <button disabled={ocupado} onClick={apagar} style={{ width: "100%", marginTop: 16, color: "var(--bad)", borderColor: "var(--bad)" }}>{excluir ? "Toque de novo para apagar tudo (registros, fotos e checklist)" : "Apagar esta assistência"}</button>}
    </div>
  );

  return (
    <div className="card" style={{ borderLeft: `5px solid ${aberta ? "var(--acc)" : "var(--ok)"}` }}>
      <div style={{ display: "flex", gap: 8, alignItems: "flex-start" }}>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div className="meta">Assistência nº {a.num} · {aberta ? "Em aberto" : "Concluída"}</div>
          <h2 style={{ margin: "2px 0 0", fontSize: 21 }}>{a.obra}</h2>
          {a.cliente && <div style={{ marginTop: 2 }}>{a.cliente}</div>}
        </div>
        <button type="button" className="btn-mini" onClick={() => setEditar(true)} aria-label="Editar dados da assistência">✎ Editar</button>
      </div>
      {a.endereco && <a className="btn-mini" style={{ marginTop: 8, fontSize: 14 }} href={`https://maps.google.com/?q=${encodeURIComponent(a.endereco)}`} target="_blank" rel="noopener">📍 {a.endereco}</a>}
      {a.descricao && <p style={{ whiteSpace: "pre-wrap", margin: "10px 0 0" }}>{a.descricao}</p>}
      <div className="meta" style={{ marginTop: 8 }}>Aberta por {a.criado}{a.concluida ? ` · Concluída por ${a.concluida}` : ""}</div>
      {msg && <p className="erro" role="status">{msg}</p>}
      {aberta
        ? <button disabled={ocupado} onClick={() => status("concluida")} style={{ width: "100%", minHeight: 52, marginTop: 12, background: "var(--ok)", borderColor: "var(--ok)", color: "#fff", fontWeight: 700 }}>✓ Marcar assistência como concluída</button>
        : <button disabled={ocupado} onClick={() => status("aberta")} style={{ width: "100%", marginTop: 12 }}>Reabrir assistência</button>}
    </div>
  );
}
