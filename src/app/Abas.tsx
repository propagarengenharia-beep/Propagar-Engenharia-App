"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEu } from "@/lib/useEu";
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
  if (!eu || rota.startsWith("/login") || rota.startsWith("/primeiro-acesso")) return null;
  const interno = !["cliente", "arquiteta"].includes(eu.perfil);
  const ativo = (h: string) => (h === "/obras" ? rota.startsWith("/obras") || rota.startsWith("/rdo") || rota === "/relatorio" : rota.startsWith(h));
  const tab = (href: string, rot: string, d: React.ReactNode) => (
    <Link href={href} aria-label={rot} aria-current={ativo(href) ? "page" : undefined}
      style={{ flex: 1, display: "flex", flexDirection: "column", alignItems: "center", gap: 2, textDecoration: "none", fontSize: 11, fontWeight: ativo(href) ? 700 : 500, color: ativo(href) ? "var(--ink)" : "var(--mute)", padding: "6px 0" }}>
      {ic(d, ativo(href))}{rot}
    </Link>
  );
  return (
    <>
      <nav aria-label="Navegação" style={{ position: "fixed", left: 0, right: 0, bottom: 0, zIndex: 15, background: "var(--card)", borderTop: "1px solid var(--line)", paddingBottom: "env(safe-area-inset-bottom)" }}>
        <div style={{ maxWidth: 560, margin: "0 auto", display: "flex", alignItems: "center" }}>
          {interno && tab("/feed", "Feed", FEED)}
          {tab("/obras", "Obras", OBRAS)}
          {interno && (
            <div style={{ flex: 1, display: "flex", justifyContent: "center" }}>
              <button onClick={() => setMais(true)} aria-label="Nova ação" aria-expanded={mais}
                style={{ width: 54, height: 54, borderRadius: 16, background: "#EBBE12", border: 0, color: "#000", fontSize: 34, lineHeight: 1, padding: 0, boxShadow: "0 3px 10px #0004", marginTop: -14 }}>+</button>
            </div>
          )}
          {interno && tab("/solicitacoes", "Pedidos", PEDIDOS)}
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
