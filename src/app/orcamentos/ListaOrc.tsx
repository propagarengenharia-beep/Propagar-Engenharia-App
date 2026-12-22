"use client";
import Link from "next/link";
import { useState } from "react";
import { ORC_STATUS, orcInfo, orcFinal } from "@/lib/orc";

export type ResumoOrc = {
  id: string; num: number; cliente: string; endereco: string; descricao: string; status: string;
  visitaPor: string; visitaEm: string | null; desde: string; obra: string | null; arquivos: number;
};

const sem = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
const dia = (d: string) => new Date(d.length === 10 ? d + "T12:00:00" : d).toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo", day: "2-digit", month: "2-digit" });

export default function ListaOrc({ lista }: { lista: ResumoOrc[] }) {
  const [ver, setVer] = useState<string>("abertos");
  const [busca, setBusca] = useState("");
  const q = sem(busca.trim());
  const conta = (v: string) => lista.filter((o) => (v === "abertos" ? !orcFinal(o.status) : o.status === v)).length;
  const filtrada = lista.filter((o) => (q ? true : ver === "abertos" ? !orcFinal(o.status) : o.status === ver)
    && (!q || sem(`${o.num} ${o.cliente} ${o.endereco} ${o.descricao}`).includes(q)));
  const chip = (v: string, rot: string) => (
    <button key={v} type="button" onClick={() => setVer(v)} aria-pressed={ver === v}
      style={{ minHeight: 46, borderRadius: 999, padding: "0 14px", fontWeight: ver === v ? 700 : 500, background: ver === v ? "var(--brand)" : "var(--card)", color: ver === v ? "#fff" : "var(--ink)", border: "1px solid var(--line)" }}>
      {rot} ({conta(v)})
    </button>
  );
  return (
    <>
      <input type="search" aria-label="Buscar orçamento" placeholder="Buscar por cliente, endereço ou número" value={busca} onChange={(e) => setBusca(e.target.value)} style={{ minHeight: 50, fontSize: 16 }} />
      {!q && <div style={{ display: "flex", gap: 8, flexWrap: "wrap", margin: "10px 0" }}>{chip("abertos", "Em aberto")}{ORC_STATUS.map((s) => chip(s.v, s.rot))}</div>}
      {!filtrada.length && <p className="meta">{q ? "Nada encontrado." : "Nenhuma solicitação aqui."}</p>}
      {filtrada.map((o) => {
        const st = orcInfo(o.status);
        return (
          <Link key={o.id} href={`/orcamentos/${o.id}`} className="card" style={{ display: "block", borderLeft: `6px solid ${st.cor}`, color: "inherit", textDecoration: "none" }}>
            <div style={{ display: "flex", gap: 8, alignItems: "baseline" }}>
              <b style={{ flex: 1, fontSize: 17 }}>Nº {o.num} · {o.cliente}</b>
              <span style={{ fontSize: 13, fontWeight: 700, whiteSpace: "nowrap", color: st.cor === "#EBBE12" ? "#8a6d00" : st.cor }}>{st.rot}</span>
            </div>
            {o.endereco && <div className="meta">{o.endereco}</div>}
            {o.descricao && <div style={{ marginTop: 4, display: "-webkit-box", WebkitLineClamp: 2, WebkitBoxOrient: "vertical", overflow: "hidden" }}>{o.descricao}</div>}
            <div className="meta" style={{ marginTop: 6 }}>
              {o.visitaPor ? `Visita: ${o.visitaPor}${o.visitaEm ? " · " + dia(o.visitaEm) : ""}` : "Visita sem responsável"}
              {" · "}{o.arquivos} {o.arquivos === 1 ? "foto/arquivo" : "fotos/arquivos"}{" · "}nesta etapa desde {dia(o.desde)}
              {o.obra && " · virou obra"}
            </div>
          </Link>
        );
      })}
    </>
  );
}
