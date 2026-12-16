"use client";
import Link from "next/link";
import { useState } from "react";

export type ResumoAssist = {
  id: string; num: number; obra: string; cliente: string; descricao: string; status: string;
  ultimo: string; registros: number; fotos: number; chkTotal: number; chkFeitos: number;
};

const sem = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

export default function ListaAssist({ lista }: { lista: ResumoAssist[] }) {
  const [ver, setVer] = useState<"aberta" | "concluida">("aberta");
  const [busca, setBusca] = useState("");
  const q = sem(busca.trim());
  const filtrada = lista.filter((a) => (q ? true : a.status === ver) && (!q || sem(`${a.num} ${a.obra} ${a.cliente} ${a.descricao}`).includes(q)));
  const abertas = lista.filter((a) => a.status === "aberta").length;
  const dia = (d: string) => new Date(d).toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo", day: "2-digit", month: "2-digit", year: "2-digit" });

  return (
    <>
      <input type="search" aria-label="Buscar assistência" placeholder="Buscar por obra, cliente ou número" value={busca} onChange={(e) => setBusca(e.target.value)} style={{ minHeight: 50, fontSize: 16 }} />
      {!q && (
        <nav className="abas">
          <a href="#" className={ver === "aberta" ? "on" : ""} onClick={(e) => { e.preventDefault(); setVer("aberta"); }}>Em aberto ({abertas})</a>
          <a href="#" className={ver === "concluida" ? "on" : ""} onClick={(e) => { e.preventDefault(); setVer("concluida"); }}>Concluídas ({lista.length - abertas})</a>
        </nav>
      )}
      {!filtrada.length && <p className="meta">{q ? "Nada encontrado." : ver === "aberta" ? "Nenhuma assistência em aberto." : "Nenhuma assistência concluída ainda."}</p>}
      {filtrada.map((a) => (
        <Link key={a.id} href={`/assistencia/${a.id}`} className="card" style={{ borderLeft: `5px solid ${a.status === "aberta" ? "var(--acc)" : "var(--ok)"}`, color: "inherit" }}>
          <div style={{ display: "flex", gap: 8, alignItems: "baseline" }}>
            <b style={{ flex: 1, fontSize: 17 }}>Nº {a.num} · {a.obra}</b>
            {q && <span className="meta" style={{ whiteSpace: "nowrap" }}>{a.status === "aberta" ? "Em aberto" : "Concluída"}</span>}
          </div>
          {a.cliente && <div className="meta">{a.cliente}</div>}
          {a.descricao && <div style={{ marginTop: 4, display: "-webkit-box", WebkitLineClamp: 2, WebkitBoxOrient: "vertical", overflow: "hidden" }}>{a.descricao}</div>}
          <div className="meta" style={{ marginTop: 6 }}>
            Último registro {dia(a.ultimo)} · {a.registros} {a.registros === 1 ? "registro" : "registros"} · {a.fotos} {a.fotos === 1 ? "foto/vídeo" : "fotos/vídeos"}
            {a.chkTotal > 0 && <> · checklist {a.chkFeitos}/{a.chkTotal}</>}
          </div>
        </Link>
      ))}
    </>
  );
}
