"use client";
import { useEffect, useState } from "react";

// Conserta um defeito do React que vem no Next 15: às vezes a resposta de router.refresh() chega e a tela
// não troca (a pessoa salva e nada muda) até acontecer qualquer outra atualização. Aqui, cada resposta do
// servidor (_rsc) provoca duas atualizações vazias, que soltam a tela. Testado: sem isto, parava em 1 de cada 10.
export default function Destrava() {
  const [, tique] = useState(0);
  useEffect(() => {
    if (typeof PerformanceObserver === "undefined") return;
    const ts = new Set<ReturnType<typeof setTimeout>>();
    const daqui = (ms: number) => { const t = setTimeout(() => { ts.delete(t); tique((n) => n + 1); }, ms); ts.add(t); };
    const o = new PerformanceObserver((l) => { if (l.getEntries().some((e) => e.name.includes("_rsc="))) { daqui(120); daqui(700); } });
    o.observe({ type: "resource" });
    return () => { o.disconnect(); ts.forEach(clearTimeout); };
  }, []);
  return null;
}
