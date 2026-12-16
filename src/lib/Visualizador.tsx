"use client";
import { useCallback, useEffect, useRef, useState } from "react";

export type MidiaVis = { tipo: "foto" | "video" | string; url: string };

// Visualizador em tela cheia (pedido do usuário 16/12/2026): toca na foto e abre grande dentro do app;
// arrasta para o lado para ver as outras, sem voltar. Fecha no ✕, no botão voltar do celular ou com Esc.
export default function Visualizador({ midias, inicial, fechar }: { midias: MidiaVis[]; inicial: number; fechar: () => void }) {
  const caixa = useRef<HTMLDivElement>(null);
  const [atual, setAtual] = useState(inicial);
  const fechou = useRef(false);

  const sair = useCallback(() => {
    if (fechou.current) return;
    fechou.current = true;
    if (window.history.state?.visualizador) window.history.back();
    fechar();
  }, [fechar]);

  useEffect(() => {
    const el = caixa.current;
    if (el) el.scrollLeft = inicial * el.clientWidth;
    const corpo = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    // Botão voltar do celular fecha o visualizador em vez de sair da tela
    window.history.pushState({ ...(window.history.state ?? {}), visualizador: 1 }, "");
    const voltou = () => { if (!fechou.current) { fechou.current = true; fechar(); } };
    const tecla = (e: KeyboardEvent) => {
      if (e.key === "Escape") sair();
      if (e.key === "ArrowRight") ir(1);
      if (e.key === "ArrowLeft") ir(-1);
    };
    window.addEventListener("popstate", voltou);
    window.addEventListener("keydown", tecla);
    return () => { document.body.style.overflow = corpo; window.removeEventListener("popstate", voltou); window.removeEventListener("keydown", tecla); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function rolou() {
    const el = caixa.current;
    if (!el) return;
    const k = Math.round(el.scrollLeft / Math.max(1, el.clientWidth));
    if (k !== atual) {
      el.querySelectorAll("video").forEach((v) => v.pause());
      setAtual(k);
    }
  }
  function ir(d: number) {
    const el = caixa.current;
    if (el) el.scrollBy({ left: d * el.clientWidth, behavior: "smooth" });
  }

  const seta = (lado: "left" | "right") => ({
    position: "absolute" as const, top: "50%", [lado]: 8, transform: "translateY(-50%)", width: 52, height: 52, minHeight: 52, padding: 0,
    borderRadius: 26, border: 0, background: "rgba(0,0,0,.55)", color: "#fff", fontSize: 30, lineHeight: 1, zIndex: 2,
  });

  return (
    <div role="dialog" aria-modal="true" aria-label="Fotos em tela cheia" style={{ position: "fixed", inset: 0, zIndex: 60, background: "#000", display: "flex", flexDirection: "column" }}>
      <div style={{ display: "flex", alignItems: "center", gap: 8, padding: "calc(8px + env(safe-area-inset-top)) 10px 8px", color: "#fff" }}>
        <span style={{ flex: 1, fontWeight: 700, fontSize: 17 }}>{atual + 1} / {midias.length}</span>
        <button type="button" onClick={sair} aria-label="Fechar" style={{ minWidth: 52, minHeight: 52, padding: 0, fontSize: 24, background: "rgba(255,255,255,.14)", color: "#fff", border: "1px solid rgba(255,255,255,.3)", borderRadius: 12 }}>✕</button>
      </div>
      <div style={{ position: "relative", flex: 1, minHeight: 0 }}>
        <div ref={caixa} onScroll={rolou} style={{ display: "flex", height: "100%", overflowX: "auto", overflowY: "hidden", scrollSnapType: "x mandatory", scrollbarWidth: "none", overscrollBehavior: "contain" }}>
          {midias.map((m, k) => (
            <div key={k} style={{ flex: "0 0 100%", width: "100%", height: "100%", scrollSnapAlign: "center", scrollSnapStop: "always", display: "flex", alignItems: "center", justifyContent: "center" }}>
              {m.tipo === "video"
                ? <video src={m.url} controls playsInline preload="metadata" style={{ maxWidth: "100%", maxHeight: "100%" }} />
                // eslint-disable-next-line @next/next/no-img-element
                : <img src={m.url} alt={`Foto ${k + 1} de ${midias.length}`} loading={Math.abs(k - inicial) < 3 ? "eager" : "lazy"} style={{ maxWidth: "100%", maxHeight: "100%", objectFit: "contain", userSelect: "none" }} draggable={false} />}
            </div>
          ))}
        </div>
        {atual > 0 && <button type="button" aria-label="Foto anterior" onClick={() => ir(-1)} style={seta("left")}>‹</button>}
        {atual < midias.length - 1 && <button type="button" aria-label="Próxima foto" onClick={() => ir(1)} style={seta("right")}>›</button>}
      </div>
      <div style={{ color: "rgba(255,255,255,.7)", textAlign: "center", fontSize: 14, padding: "8px 0 calc(12px + env(safe-area-inset-bottom))" }}>
        {midias.length > 1 ? "Arraste para o lado para ver as outras" : " "}
      </div>
    </div>
  );
}
