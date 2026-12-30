"use client";
import Link from "next/link";
import { useState } from "react";
import { rdoSt } from "@/lib/rdoStatus";
import Visualizador, { type MidiaVis } from "@/lib/Visualizador";

export type Grupo = { rdo: string; data: string; num: number | null; status: string; midias: MidiaVis[] };
const POR_VEZ = 60; // fotos mostradas por vez; "Ver mais fotos" mostra as próximas

export default function Galeria({ grupos }: { grupos: Grupo[] }) {
  const [limite, setLimite] = useState(POR_VEZ);
  const [aberta, setAberta] = useState<{ midias: MidiaVis[]; k: number } | null>(null);
  let resta = limite;
  const vis = [];
  for (const g of grupos) {
    if (resta <= 0) break;
    vis.push({ ...g, midias: g.midias.slice(0, resta) });
    resta -= g.midias.length;
  }
  const total = grupos.reduce((s, g) => s + g.midias.length, 0);
  const mostradas = Math.min(limite, total);

  return (
    <>
      {aberta && <Visualizador midias={aberta.midias} inicial={aberta.k} fechar={() => setAberta(null)} />}
      {vis.map((g) => (
        <div key={g.rdo} className="card">
          <Link href={`/rdo/${g.rdo}`} className="linha-link" style={{ marginTop: 0, marginBottom: 8 }}>
            <b>{new Date(g.data + "T12:00").toLocaleDateString("pt-BR")}</b>
            {g.num ? <span className="meta">RDO nº {g.num}</span> : null}
            {g.status !== "aprovado" && <span style={{ background: rdoSt(g.status).cor, color: "#fff", fontWeight: 700, fontSize: 12, borderRadius: 6, padding: "2px 7px" }}>{rdoSt(g.status).nome}</span>}
            <b className="dir">Abrir ›</b>
          </Link>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(3,1fr)", gap: 6 }}>
            {g.midias.map((m, k) => (
              <button key={k} type="button" onClick={() => setAberta({ midias: grupos.find((x) => x.rdo === g.rdo)!.midias, k })}
                aria-label={`Abrir ${m.tipo === "video" ? "vídeo" : "foto"} ${k + 1} de ${new Date(g.data + "T12:00").toLocaleDateString("pt-BR")} em tela cheia`}
                style={{ position: "relative", padding: 0, border: 0, minHeight: 0, background: "#000", borderRadius: 8, overflow: "hidden", aspectRatio: "1" }}>
                {m.tipo === "video"
                  ? <><video src={m.url + "#t=0.1"} muted playsInline preload="metadata" style={{ width: "100%", height: "100%", objectFit: "cover", display: "block", pointerEvents: "none" }} />
                    <span aria-hidden="true" style={{ position: "absolute", inset: 0, display: "flex", alignItems: "center", justifyContent: "center", color: "#fff", fontSize: 30, textShadow: "0 0 6px #000" }}>▶</span></>
                  // eslint-disable-next-line @next/next/no-img-element
                  : <img src={m.url} alt="" loading="lazy" decoding="async" style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }} />}
              </button>
            ))}
          </div>
        </div>
      ))}
      {mostradas < total && (
        <button type="button" className="btn-caixa" onClick={() => setLimite(limite + POR_VEZ)} style={{ minHeight: 52, marginBottom: 16 }}>
          Ver mais fotos ({total - mostradas} restantes)
        </button>
      )}
    </>
  );
}
