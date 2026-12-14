"use client";
import { useEffect, useRef, useState } from "react";
import { criarClienteNavegador } from "@/lib/supabase/client";
import { EVENTO_RASTREIO, pararRastreio, rastreioAtual, type Rastreio } from "@/lib/rastreio";

const INTERVALO = 30_000; // manda no máximo a cada 30 s

// Faixa "Compartilhando a localização" e envio da posição do motorista durante a entrega.
export default function Rastreador() {
  const [r, setR] = useState<Rastreio | null>(null);
  const [erro, setErro] = useState("");
  const ult = useRef(0);

  useEffect(() => {
    const ler = () => setR(rastreioAtual());
    ler();
    window.addEventListener(EVENTO_RASTREIO, ler);
    window.addEventListener("storage", ler);
    return () => { window.removeEventListener(EVENTO_RASTREIO, ler); window.removeEventListener("storage", ler); };
  }, []);

  useEffect(() => {
    if (!r || !("geolocation" in navigator)) return;
    const sb = criarClienteNavegador();
    setErro("");
    let trava: { release(): Promise<void> } | null = null;
    // Mantém a tela acesa para o navegador continuar mandando a posição
    const nav = navigator as unknown as { wakeLock?: { request(t: "screen"): Promise<{ release(): Promise<void> }> } };
    const pedirTrava = () => nav.wakeLock?.request("screen").then((t) => { trava = t; }).catch(() => {});
    pedirTrava();
    const voltou = () => { if (document.visibilityState === "visible") pedirTrava(); };
    document.addEventListener("visibilitychange", voltou);

    const enviar = async (p: GeolocationPosition, forcar = false) => {
      const agora = Date.now();
      if (!forcar && agora - ult.current < INTERVALO) return;
      ult.current = agora;
      const res = await sb.from("entrega_posicoes").insert({ solicitacao_id: r.sid, lat: p.coords.latitude, lng: p.coords.longitude, precisao: Math.round(p.coords.accuracy) });
      // Recusado pelo banco = pedido já não está a caminho (entregue): para sozinho
      if (res.error && !/fetch|network|load failed/i.test(res.error.message)) pararRastreio(r.sid);
    };
    const id = navigator.geolocation.watchPosition(
      (p) => { enviar(p); },
      (e) => setErro(e.code === 1 ? "GPS bloqueado: libere a localização para o app nas configurações do celular." : "Sem sinal de GPS no momento."),
      { enableHighAccuracy: true, maximumAge: 15_000, timeout: 60_000 },
    );
    navigator.geolocation.getCurrentPosition((p) => enviar(p, true), () => {}, { enableHighAccuracy: true, timeout: 20_000 });
    return () => {
      navigator.geolocation.clearWatch(id);
      document.removeEventListener("visibilitychange", voltou);
      trava?.release().catch(() => {});
    };
  }, [r]);

  if (!r) return null;
  return (
    <div role="status" style={{ background: "#2e9e5b", color: "#000", padding: "8px 14px", fontSize: 14, fontWeight: 600, display: "flex", gap: 10, alignItems: "center", justifyContent: "center", flexWrap: "wrap" }}>
      <span>📍 Compartilhando sua localização · entrega nº {r.num}. Deixe o app aberto.</span>
      <button type="button" onClick={() => pararRastreio()} style={{ minHeight: 32, padding: "2px 10px", fontSize: 13 }}>Parar</button>
      {erro && <span style={{ width: "100%", textAlign: "center", fontWeight: 500 }}>{erro}</span>}
    </div>
  );
}
