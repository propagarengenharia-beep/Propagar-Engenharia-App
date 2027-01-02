"use client";
import Link from "next/link";
import { useMemo, useState } from "react";

export type NotaObra = { id: string; rdo: string; data: string; num: number | null; criado: string; tipo: "ocorrencia" | "comentario"; texto: string; em: string; autor: string; resposta: boolean; pai?: string | null };
const COR = { ocorrencia: "#d64933", comentario: "#EBBE12" };
const FILTROS = [["todas", "Todas"], ["ocorrencia", "Ocorrências"], ["comentario", "Comentários"]] as const;
// sem acento e minúsculo, para a busca achar "agua" em "água"
const limpo = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
const dBR = (d: string) => new Date(d + "T12:00").toLocaleDateString("pt-BR");
const quando = (d: string) => new Date(d).toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" }).replace(",", "");

export default function ListaNotas({ notas }: { notas: NotaObra[] }) {
  const [filtro, setFiltro] = useState<(typeof FILTROS)[number][0]>("todas");
  const [busca, setBusca] = useState("");
  const conta = { todas: notas.length, ocorrencia: notas.filter((n) => n.tipo === "ocorrencia").length, comentario: notas.filter((n) => n.tipo === "comentario").length };
  const grupos = useMemo(() => {
    const b = limpo(busca.trim());
    const l = notas.filter((n) => (filtro === "todas" || n.tipo === filtro) && (!b || limpo(n.texto + " " + n.autor).includes(b)));
    const g: { rdo: string; data: string; num: number | null; notas: NotaObra[] }[] = [];
    for (const n of l) {
      const u = g[g.length - 1];
      if (u && u.rdo === n.rdo) u.notas.push(n); else g.push({ rdo: n.rdo, data: n.data, num: n.num, notas: [n] });
    }
    // a resposta fica logo embaixo do item que ela responde
    for (const x of g) {
      const ids = new Set(x.notas.map((n) => n.id));
      const filhos = (id: string) => x.notas.filter((n) => n.pai === id);
      const ord: NotaObra[] = [];
      const por = (n: NotaObra) => { ord.push(n); filhos(n.id).forEach(por); };
      x.notas.filter((n) => !n.pai || !ids.has(n.pai)).forEach(por);
      x.notas = ord;
    }
    return g;
  }, [notas, filtro, busca]);
  const achadas = grupos.reduce((s, g) => s + g.notas.length, 0);

  if (!notas.length) return <p className="meta">Nenhuma ocorrência ou comentário nos relatórios desta obra ainda.</p>;
  return (
    <>
      <div role="radiogroup" aria-label="Mostrar" style={{ display: "flex", gap: 6, marginBottom: 8 }}>
        {FILTROS.map(([k, t]) => (
          <button key={k} type="button" role="radio" aria-checked={filtro === k} onClick={() => setFiltro(k)}
            style={{ flex: 1, minHeight: 48, padding: "0 6px", fontSize: 14, fontWeight: 700, borderRadius: 10,
              border: "2px solid " + (filtro === k ? "var(--acc)" : "var(--line)"), background: filtro === k ? "var(--acc)" : "var(--card)", color: filtro === k ? "#000" : "inherit" }}>
            {t} ({conta[k]})
          </button>
        ))}
      </div>
      <input type="search" placeholder="Buscar (ex.: vazamento, rejunte, nome)" value={busca} onChange={(e) => setBusca(e.target.value)} aria-label="Buscar nas ocorrências e comentários" style={{ minHeight: 48, marginBottom: 4 }} />
      {busca.trim() && <p className="meta" role="status" style={{ margin: "4px 0 8px" }}>{achadas ? `${achadas} encontrada${achadas > 1 ? "s" : ""}` : "Nada encontrado com essa busca."}</p>}
      {grupos.map((g) => (
        <div key={g.rdo} className="card">
          <Link href={`/rdo/${g.rdo}`} className="linha-link" style={{ marginTop: 0 }}>
            <b>{dBR(g.data)}</b>{g.num ? <span className="meta">RDO nº {g.num}</span> : null}<b className="dir">Abrir ›</b>
          </Link>
          {g.notas.map((n) => (
            <div key={n.id} style={{ borderLeft: `4px solid ${COR[n.tipo]}`, padding: "4px 0 4px 10px", margin: n.resposta ? "10px 0 0 14px" : "10px 0 0" }}>
              <div className="meta" style={{ fontSize: 13 }}>
                <b style={{ color: COR[n.tipo] === "#EBBE12" ? "#a07c00" : COR[n.tipo] }}>{n.resposta ? "↩ Resposta" : n.tipo === "ocorrencia" ? "Ocorrência" : "Comentário"}</b> · {n.autor} · {quando(n.em)}
              </div>
              <div style={{ whiteSpace: "pre-wrap", overflowWrap: "anywhere", marginTop: 2 }}>{n.texto}</div>
            </div>
          ))}
        </div>
      ))}
    </>
  );
}
