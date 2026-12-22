"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { criarClienteNavegador } from "@/lib/supabase/client";

type N = { id: string; evento: string; titulo: string; corpo: string; url: string; em: string; lida_em: string | null; porNome: string };

const ICONE: Record<string, string> = {
  comentario: "💬", nota: "💬", rdo_aprovado: "✅", rdo_enviado: "📋", rdo_iniciado: "📝", solicitacao: "📦", urgente: "🚨",
};
const diaKey = (iso: string) => new Date(new Date(iso).getTime() - 3 * 3600e3).toISOString().slice(0, 10);
const rotuloDia = (iso: string) => {
  const d = diaKey(iso), hoje = diaKey(new Date().toISOString()), ontem = diaKey(new Date(Date.now() - 86400e3).toISOString());
  return d === hoje ? "Hoje" : d === ontem ? "Ontem" : new Date(iso).toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo", weekday: "long", day: "2-digit", month: "2-digit" });
};
const hora = (iso: string) => new Date(iso).toLocaleTimeString("pt-BR", { timeZone: "America/Sao_Paulo", hour: "2-digit", minute: "2-digit" });

export default function ListaNotif({ itens }: { itens: N[] }) {
  const sb = criarClienteNavegador();
  const router = useRouter();
  const [lidas, setLidas] = useState<Set<string>>(new Set(itens.filter((n) => n.lida_em).map((n) => n.id)));
  const novas = itens.filter((n) => !lidas.has(n.id)).length;

  async function abrir(n: N) {
    if (!lidas.has(n.id)) { setLidas(new Set([...lidas, n.id])); await sb.rpc("marcar_lidas", { ids: [n.id] }); }
    router.push(n.url || "/");
  }
  async function todas() {
    setLidas(new Set(itens.map((n) => n.id)));
    await sb.rpc("marcar_lidas", { ids: null });
    router.refresh();
  }

  if (!itens.length) return (
    <div className="card">
      <p style={{ margin: 0 }}>Nenhuma notificação ainda.</p>
      <p className="meta" style={{ marginBottom: 0 }}>Aqui aparecem as respostas aos seus comentários, relatórios aprovados, pedidos das suas obras e outros avisos.</p>
    </div>
  );
  let ult = "";
  return (
    <>
      {novas > 0 && <button type="button" className="btn-caixa" onClick={todas} style={{ marginBottom: 12 }}>Marcar as {novas} como vistas</button>}
      {itens.map((n) => {
        const d = rotuloDia(n.em);
        const cab = d !== ult ? (ult = d) : "";
        const nova = !lidas.has(n.id);
        return (
          <div key={n.id}>
            {cab && <div className="meta" style={{ margin: "14px 0 6px", fontWeight: 700, textTransform: "capitalize" }}>{cab}</div>}
            <button type="button" onClick={() => abrir(n)}
              style={{ width: "100%", textAlign: "left", display: "flex", gap: 12, alignItems: "flex-start", padding: "12px 14px", marginBottom: 8, minHeight: 60,
                background: nova ? "#fff8dc" : "var(--card)", border: "1px solid var(--line)", borderLeft: nova ? "5px solid #EBBE12" : "1px solid var(--line)", borderRadius: 12, color: "var(--ink)", fontWeight: 400 }}>
              <span aria-hidden style={{ fontSize: 22, lineHeight: 1.2 }}>{ICONE[n.evento] ?? "🔔"}</span>
              <span style={{ flex: 1, minWidth: 0 }}>
                <span style={{ display: "block", fontWeight: nova ? 700 : 600 }}>{n.titulo}</span>
                {n.corpo && <span style={{ display: "block", marginTop: 2, whiteSpace: "pre-wrap" }}>{n.corpo}</span>}
                <span className="meta" style={{ display: "block", fontSize: 13, marginTop: 4 }}>{hora(n.em)}{nova ? " · nova" : ""}</span>
              </span>
              <span aria-hidden style={{ fontSize: 22, color: "var(--mute)" }}>›</span>
            </button>
          </div>
        );
      })}
    </>
  );
}
