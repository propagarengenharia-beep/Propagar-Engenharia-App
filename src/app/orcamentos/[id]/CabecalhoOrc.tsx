"use client";
import Link from "next/link";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { criarClienteNavegador } from "@/lib/supabase/client";
import { ORC_STATUS, orcInfo } from "@/lib/orc";

type O = { id: string; num: number; cliente: string; telefone: string; endereco: string; descricao: string; status: string;
  visita_por: string; visita_em: string; criado: string; obra: { id: string; nome: string } | null };

export default function CabecalhoOrc({ o, equipe, diretor }: { o: O; equipe: { id: string; nome: string }[]; diretor: boolean }) {
  const sb = criarClienteNavegador();
  const router = useRouter();
  const [editar, setEditar] = useState(false);
  const [f, setF] = useState({ cliente: o.cliente, telefone: o.telefone, endereco: o.endereco, descricao: o.descricao, visita_por: o.visita_por, visita_em: o.visita_em });
  const [ocupado, setOcupado] = useState(false);
  const [msg, setMsg] = useState("");
  const [excluir, setExcluir] = useState(false);
  const st = orcInfo(o.status);
  const idx = ORC_STATUS.findIndex((s) => s.v === o.status);
  const proximo = idx >= 0 && idx < 3 ? ORC_STATUS[idx + 1] : null; // visita → visitado → em orçamento → enviado
  const nomeVisita = equipe.find((p) => p.id === o.visita_por)?.nome ?? "";
  const tel = o.telefone.replace(/\D/g, "");

  async function salvar() {
    if (!f.cliente.trim()) return setMsg("Digite o nome do cliente.");
    setOcupado(true); setMsg("");
    const r = await sb.from("orcamentos").update({ cliente: f.cliente.trim(), telefone: f.telefone.trim(), endereco: f.endereco.trim(), descricao: f.descricao.trim(),
      visita_por: f.visita_por || null, visita_em: f.visita_em || null }).eq("id", o.id);
    setOcupado(false);
    if (r.error) return setMsg("Não salvou: " + r.error.message);
    setEditar(false); router.refresh();
  }
  async function mudar(novo: string) {
    setOcupado(true); setMsg("");
    const r = await sb.from("orcamentos").update({ status: novo }).eq("id", o.id);
    setOcupado(false);
    if (r.error) return setMsg("Não salvou: " + r.error.message);
    router.refresh();
  }
  async function apagar() {
    if (!excluir) return setExcluir(true);
    setOcupado(true);
    const r = await sb.from("orcamentos").delete().eq("id", o.id);
    setOcupado(false);
    if (r.error) return setMsg("Não apagou: " + r.error.message);
    router.push("/orcamentos"); router.refresh();
  }

  if (editar) return (
    <div className="card">
      <h3 style={{ marginTop: 0 }}>Editar orçamento nº {o.num}</h3>
      <label htmlFor="ec">Cliente *</label>
      <input id="ec" value={f.cliente} onChange={(e) => setF({ ...f, cliente: e.target.value })} style={{ minHeight: 50 }} />
      <label htmlFor="et">Telefone / WhatsApp</label>
      <input id="et" inputMode="tel" value={f.telefone} onChange={(e) => setF({ ...f, telefone: e.target.value })} style={{ minHeight: 50 }} />
      <label htmlFor="ee">Endereço</label>
      <input id="ee" value={f.endereco} onChange={(e) => setF({ ...f, endereco: e.target.value })} style={{ minHeight: 50 }} />
      <label htmlFor="ed">O que o cliente quer</label>
      <textarea id="ed" rows={4} value={f.descricao} onChange={(e) => setF({ ...f, descricao: e.target.value })} />
      <label htmlFor="ev">Quem visita</label>
      <select id="ev" value={f.visita_por} onChange={(e) => setF({ ...f, visita_por: e.target.value })} style={{ minHeight: 50 }}>
        <option value="">Ainda não definido</option>
        {equipe.map((p) => <option key={p.id} value={p.id}>{p.nome}</option>)}
      </select>
      <label htmlFor="ed2">Data da visita</label>
      <input id="ed2" type="date" value={f.visita_em} onChange={(e) => setF({ ...f, visita_em: e.target.value })} style={{ minHeight: 50 }} />
      {msg && <p className="erro" role="status">{msg}</p>}
      <button className="pri" disabled={ocupado} onClick={salvar} style={{ width: "100%", minHeight: 52, marginTop: 12 }}>Salvar</button>
      <button disabled={ocupado} onClick={() => setEditar(false)} style={{ width: "100%", marginTop: 8 }}>Cancelar</button>
      {diretor && <button disabled={ocupado} onClick={apagar} style={{ width: "100%", marginTop: 16, color: "var(--bad)", borderColor: "var(--bad)" }}>{excluir ? "Toque de novo para apagar tudo (registros e arquivos)" : "Apagar esta solicitação"}</button>}
    </div>
  );

  return (
    <div className="card" style={{ borderLeft: `6px solid ${st.cor}` }}>
      <div style={{ display: "flex", gap: 8, alignItems: "flex-start" }}>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div className="meta">Orçamento nº {o.num} · <b style={{ color: "var(--ink)" }}>{st.rot}</b></div>
          <h2 style={{ margin: "2px 0 0", fontSize: 21 }}>{o.cliente}</h2>
        </div>
        <button type="button" className="btn-mini" onClick={() => setEditar(true)} aria-label="Editar dados do orçamento">✎ Editar</button>
      </div>
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 8 }}>
        {tel && <a className="btn-mini" href={`https://wa.me/${tel.length <= 11 ? "55" + tel : tel}`} target="_blank" rel="noopener">WhatsApp {o.telefone}</a>}
        {tel && <a className="btn-mini" href={`tel:${tel}`}>📞 Ligar</a>}
        {o.endereco && <a className="btn-mini" href={`https://maps.google.com/?q=${encodeURIComponent(o.endereco)}`} target="_blank" rel="noopener">📍 {o.endereco}</a>}
      </div>
      {o.descricao && <p style={{ whiteSpace: "pre-wrap", margin: "10px 0 0" }}>{o.descricao}</p>}
      <div className="meta" style={{ marginTop: 8 }}>
        Visita: {nomeVisita || "sem responsável"}{o.visita_em ? ` · ${o.visita_em.split("-").reverse().join("/")}` : ""} · Aberto por {o.criado}
      </div>

      {/* Linha do funil: toca para mudar a situação */}
      <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginTop: 12 }}>
        {ORC_STATUS.map((s) => (
          <button key={s.v} type="button" disabled={ocupado || s.v === o.status} onClick={() => mudar(s.v)} aria-pressed={s.v === o.status}
            style={{ minHeight: 46, flex: "1 1 30%", fontSize: 14, padding: "0 6px", fontWeight: s.v === o.status ? 700 : 500,
              background: s.v === o.status ? s.cor : "var(--card)", color: s.v === o.status ? (s.v === "visita" ? "#000" : "#fff") : "var(--ink)", borderColor: s.cor, opacity: 1 }}>
            {s.rot}
          </button>
        ))}
      </div>
      {proximo && <button type="button" disabled={ocupado} onClick={() => mudar(proximo.v)} className="pri" style={{ width: "100%", minHeight: 54, marginTop: 10, fontSize: 17 }}>Avançar: {proximo.rot} ›</button>}
      {o.status === "enviado" && (
        <div style={{ display: "flex", gap: 8, marginTop: 10 }}>
          <button type="button" disabled={ocupado} onClick={() => mudar("fechado")} style={{ flex: 1, minHeight: 54, background: "#2e9e5b", borderColor: "#2e9e5b", color: "#fff", fontWeight: 700 }}>✓ Fechou</button>
          <button type="button" disabled={ocupado} onClick={() => mudar("nao_fechado")} style={{ flex: 1, minHeight: 54 }}>Não fechou</button>
        </div>
      )}
      {o.obra && <Link href={`/obras/${o.obra.id}`} className="btn-caixa" style={{ marginTop: 10 }}>Virou a {o.obra.nome} ›</Link>}
      {o.status === "fechado" && !o.obra && (diretor
        ? <Link href={`/obras/nova?orc=${o.id}`} className="btn-caixa acc" style={{ marginTop: 10, color: "#000", minHeight: 54 }}>Cadastrar como obra ›</Link>
        : <p className="meta">Fechado. A diretoria cadastra a obra a partir deste orçamento.</p>)}
      {msg && <p className="erro" role="status">{msg}</p>}
    </div>
  );
}
