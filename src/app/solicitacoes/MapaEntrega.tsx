"use client";
import { useEffect, useState } from "react";
import { criarClienteNavegador } from "@/lib/supabase/client";

type Pos = { lat: number; lng: number; em: string; precisao: number | null };

// Onde está a entrega agora: última posição enviada pelo celular de quem saiu para entregar.
export default function MapaEntrega({ sid }: { sid: string }) {
  const [abrir, setAbrir] = useState(false);
  const [pos, setPos] = useState<Pos | null>(null);
  const [carregou, setCarregou] = useState(false);
  const [, tique] = useState(0);

  useEffect(() => {
    if (!abrir) return;
    const sb = criarClienteNavegador();
    let vivo = true;
    const ler = async () => {
      const { data } = await sb.from("entrega_posicoes").select("lat,lng,em,precisao").eq("solicitacao_id", sid).order("em", { ascending: false }).limit(1);
      if (!vivo) return;
      setPos(data?.[0] ?? null); setCarregou(true);
    };
    ler();
    const t = setInterval(() => { ler(); tique((n) => n + 1); }, 20_000);
    return () => { vivo = false; clearInterval(t); };
  }, [abrir, sid]);

  const ha = pos ? Math.max(0, Math.round((Date.now() - new Date(pos.em).getTime()) / 60000)) : 0;
  const d = 0.008;
  return (
    <div style={{ marginTop: 8 }}>
      <button type="button" onClick={() => setAbrir(!abrir)} aria-expanded={abrir} style={{ width: "100%", minHeight: 48, fontWeight: 700, display: "flex", gap: 8, alignItems: "center", justifyContent: "center" }}>
        📍 {abrir ? "Fechar mapa" : "Ver onde está a entrega"}
      </button>
      {abrir && (
        <div style={{ marginTop: 8 }}>
          {!carregou && <p className="meta">Carregando…</p>}
          {carregou && !pos && <p className="meta">Ainda sem posição. Aparece quando o celular de quem saiu para entregar mandar a localização (o app precisa estar aberto nele).</p>}
          {pos && (
            <>
              <iframe title="Mapa da entrega" loading="lazy"
                src={`https://www.openstreetmap.org/export/embed.html?bbox=${pos.lng - d},${pos.lat - d * 0.6},${pos.lng + d},${pos.lat + d * 0.6}&layer=mapnik&marker=${pos.lat},${pos.lng}`}
                style={{ width: "100%", height: 260, border: 0, borderRadius: 10 }} />
              <div className="meta" style={{ display: "flex", justifyContent: "space-between", gap: 8, flexWrap: "wrap", marginTop: 4 }}>
                <span style={{ color: ha > 10 ? "var(--bad)" : undefined }}>Atualizado {ha === 0 ? "agora" : `há ${ha} min`}{ha > 10 ? " (o app pode estar fechado no celular)" : ""}</span>
                <a href={`https://maps.google.com/?q=${pos.lat},${pos.lng}`} target="_blank" rel="noopener" className="btn-caixa">Abrir no Google Maps</a>
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
}
