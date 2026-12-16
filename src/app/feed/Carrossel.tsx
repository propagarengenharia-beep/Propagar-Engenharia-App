"use client";
import { useRef, useState } from "react";
import Visualizador from "@/lib/Visualizador";

type Midia = { tipo: string; url: string };

// Carrossel do feed: com mais de uma foto/vídeo mostra "1/5" no canto e bolinhas embaixo (estilo Instagram).
export default function Carrossel({ midias, nome }: { midias: Midia[]; nome: string }) {
  const caixa = useRef<HTMLDivElement>(null);
  const [atual, setAtual] = useState(0);
  const [vis, setVis] = useState<number | null>(null);
  const varias = midias.length > 1;
  function rolou() {
    const el = caixa.current;
    if (el) setAtual(Math.round(el.scrollLeft / Math.max(1, el.clientWidth)));
  }
  function ir(k: number) {
    const el = caixa.current;
    if (el) el.scrollTo({ left: k * el.clientWidth, behavior: "smooth" });
  }
  return (
    <div style={{ position: "relative" }}>
      {vis !== null && <Visualizador midias={midias} inicial={vis} fechar={() => setVis(null)} />}
      <div ref={caixa} onScroll={varias ? rolou : undefined} style={{ display: "flex", overflowX: "auto", scrollSnapType: "x mandatory", gap: 2, background: "#000", scrollbarWidth: "none" }}>
        {midias.map((m, k) => m.tipo === "video"
          ? <video key={k} src={m.url} controls playsInline preload="metadata" style={{ flex: "0 0 100%", width: "100%", maxHeight: 520, scrollSnapAlign: "start" }} />
          // eslint-disable-next-line @next/next/no-img-element
          : <img key={k} src={m.url} alt={`Foto ${k + 1} de ${midias.length} · ${nome}`} loading="lazy" onClick={() => setVis(k)} style={{ flex: "0 0 100%", width: "100%", maxHeight: 520, objectFit: "cover", scrollSnapAlign: "start", cursor: "zoom-in" }} />)}
      </div>
      {varias && (
        <>
          <span aria-label={`Foto ${atual + 1} de ${midias.length}`} style={{ position: "absolute", top: 10, right: 10, display: "flex", alignItems: "center", gap: 5, background: "rgba(0,0,0,.65)", color: "#fff", borderRadius: 999, padding: "3px 10px", fontSize: 13, fontWeight: 600, pointerEvents: "none" }}>
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden="true"><rect x="7" y="7" width="14" height="14" rx="2" /><path d="M3 17V5a2 2 0 0 1 2-2h12" /></svg>
            {atual + 1}/{midias.length}
          </span>
          <div style={{ display: "flex", justifyContent: "center", gap: 6, padding: "8px 0 0" }}>
            {midias.slice(0, 12).map((_, k) => (
              <button key={k} type="button" onClick={() => ir(k)} aria-label={`Ver foto ${k + 1}`}
                style={{ width: 8, height: 8, minHeight: 8, padding: 0, border: 0, borderRadius: 999, background: k === atual ? "#EBBE12" : "var(--line)" }} />
            ))}
            {midias.length > 12 && <span className="meta" style={{ fontSize: 11, lineHeight: "8px" }}>+{midias.length - 12}</span>}
          </div>
        </>
      )}
    </div>
  );
}
