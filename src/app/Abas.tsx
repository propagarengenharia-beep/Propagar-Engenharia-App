"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEu } from "@/lib/useEu";
import { criarClienteNavegador } from "@/lib/supabase/client";
import Avatar from "./Avatar";
import Mais from "./Mais";

// Barra fixa embaixo, estilo Instagram: Feed · Obras · + · Pedidos · Perfil
const ic = (d: React.ReactNode, on: boolean) => (
  <svg width="27" height="27" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={on ? 2.4 : 1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{d}</svg>
);
const FEED = <><path d="M3 10.5L12 3l9 7.5" /><path d="M5 9.5V21h14V9.5" /><path d="M10 21v-6h4v6" /></>;
const OBRAS = <><path d="M3 21h18" /><path d="M5 21V10l7-6 7 6v11" /><rect x="9" y="13" width="6" height="8" /></>;
const PEDIDOS = <><path d="M3 7l9-4 9 4-9 4z" /><path d="M3 7v10l9 4 9-4V7" /><path d="M12 11v10" /></>;

export default function Abas() {
  const eu = useEu();
  const rota = usePathname();
  const [mais, setMais] = useState(false);
  useEffect(() => setMais(false), [rota]);
  // Contadores: RDO para aprovar (Obras) e pedidos em aberto (Pedidos)
  const [cont, setCont] = useState({ obras: 0, pedidos: 0 });
  useEffect(() => {
    if (!eu || ["cliente", "arquiteta"].includes(eu.perfil)) return;
    const sb = criarClienteNavegador();
    const aprova = eu.perfil === "diretor" || eu.perfil === "engenheiro";
    const rua = ["logistica", "motorista", "diretor"].includes(eu.perfil) || !!eu.logistica;
    Promise.all([
      aprova ? sb.from("rdos").select("id", { count: "exact", head: true }).eq("status", "enviado") : Promise.resolve({ count: 0 }),
      rua ? sb.from("solicitacoes").select("id", { count: "exact", head: true }).not("status", "in", "(entregue,concluido)")
        : sb.from("solicitacoes").select("id", { count: "exact", head: true }).not("status", "in", "(entregue,concluido)").eq("criado_por", eu.id),
    ]).then(([a, b]) => setCont({ obras: a.count ?? 0, pedidos: b.count ?? 0 }));
  }, [eu, rota]);
  if (!eu || rota.startsWith("/login") || rota.startsWith("/primeiro-acesso")) return null;
  const interno = !["cliente", "arquiteta"].includes(eu.perfil);
  const ativo = (h: string) => (h === "/obras" ? rota.startsWith("/obras") || rota.startsWith("/rdo") || rota.startsWith("/relatorio") : rota.startsWith(h));
  const bolinha = (n: number) => n > 0 ? <span aria-label={`${n} pendentes`} style={{ position: "absolute", top: -4, right: -10, minWidth: 18, height: 18, borderRadius: 9, background: "#d64933", color: "#fff", fontSize: 11, fontWeight: 700, display: "flex", alignItems: "center", justifyContent: "center", padding: "0 4px" }}>{n > 99 ? "99+" : n}</span> : null;
  const tab = (href: string, rot: string, d: React.ReactNode, n = 0) => (
    <Link href={href} aria-label={rot} aria-current={ativo(href) ? "page" : undefined}
      style={{ flex: 1, display: "flex", flexDirection: "column", alignItems: "center", gap: 2, textDecoration: "none", fontSize: 11, fontWeight: ativo(href) ? 700 : 500, color: ativo(href) ? "var(--ink)" : "var(--mute)", padding: "6px 0" }}>
      <span style={{ position: "relative", display: "flex" }}>{ic(d, ativo(href))}{bolinha(n)}</span>{rot}
    </Link>
  );
  return (
    <>
      <nav aria-label="Navegação" style={{ position: "fixed", left: 0, right: 0, bottom: 0, zIndex: 15, background: "var(--card)", borderTop: "1px solid var(--line)", paddingBottom: "env(safe-area-inset-bottom)" }}>
        <div style={{ maxWidth: 560, margin: "0 auto", display: "flex", alignItems: "center" }}>
          {interno && tab("/feed", "Feed", FEED)}
          {tab("/obras", "Obras", OBRAS, cont.obras)}
          {interno && (
            <div style={{ flex: 1, display: "flex", justifyContent: "center" }}>
              <button onClick={() => setMais(true)} aria-label="Nova ação" aria-expanded={mais}
                style={{ width: 54, height: 54, borderRadius: 16, background: "#EBBE12", border: 0, color: "#000", fontSize: 34, lineHeight: 1, padding: 0, boxShadow: "0 3px 10px #0004", marginTop: -14 }}>+</button>
            </div>
          )}
          {interno && tab("/solicitacoes", "Pedidos", PEDIDOS, cont.pedidos)}
          <Link href="/perfil" aria-label="Perfil" aria-current={ativo("/perfil") ? "page" : undefined}
            style={{ flex: 1, display: "flex", flexDirection: "column", alignItems: "center", gap: 2, textDecoration: "none", fontSize: 11, fontWeight: ativo("/perfil") ? 700 : 500, color: ativo("/perfil") ? "var(--ink)" : "var(--mute)", padding: "6px 0" }}>
            <span style={{ borderRadius: 16, outline: ativo("/perfil") ? "2px solid var(--ink)" : "none", outlineOffset: 1, display: "flex" }}><Avatar nome={eu.nome} url={eu.url} tam={27} /></span>Perfil
          </Link>
        </div>
      </nav>
      <Mais aberto={mais} setAberto={setMais} />
    </>
  );
}
