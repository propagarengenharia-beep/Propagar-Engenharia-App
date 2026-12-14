"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { criarClienteNavegador } from "@/lib/supabase/client";
import Avatar from "./Avatar";

type Eu = { nome: string; perfil: string; foto: string | null; url?: string };
const CARGO: Record<string, string> = { diretor: "Diretoria", engenheiro: "Engenharia", encarregado: "Encarregado", logistica: "Logística", motorista: "Motorista", arquiteta: "Arquiteta parceira", cliente: "Cliente" };

// Menu padrão (☰) no topo de todas as telas: atalhos do perfil, minha foto, mudar senha e sair.
export default function Menu() {
  const sb = criarClienteNavegador();
  const rota = usePathname();
  const [eu, setEu] = useState<Eu | null>(null);
  const [aberto, setAberto] = useState(false);

  useEffect(() => {
    async function carregar() {
      const { data: { user } } = await sb.auth.getUser();
      if (!user) return setEu(null);
      const { data } = await sb.from("profiles").select("nome,perfil,foto").eq("id", user.id).single();
      if (!data) return setEu(null);
      const url = data.foto ? (await sb.storage.from("fotos").createSignedUrl(data.foto, 3600)).data?.signedUrl : undefined;
      setEu({ ...data, url });
    }
    carregar();
    const { data: sub } = sb.auth.onAuthStateChange(() => carregar());
    return () => sub.subscription.unsubscribe();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => setAberto(false), [rota]);
  useEffect(() => {
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") setAberto(false); };
    window.addEventListener("keydown", esc); return () => window.removeEventListener("keydown", esc);
  }, []);
  if (!eu) return null;

  const p = eu.perfil;
  const interno = !["cliente", "arquiteta"].includes(p);
  const itens: [string, string][] = [
    ...(p === "logistica" || p === "motorista" ? [] : [["/", "Obras"] as [string, string]]),
    ...(["diretor", "engenheiro", "encarregado"].includes(p) ? [["/relatorio", "Relatório de obra"] as [string, string]] : []),
    ...(interno ? [["/solicitacoes", "Solicitações"], ["/feed", "Feed"], ["/estoque", "Estoque"]] as [string, string][] : []),
    ...(p === "diretor" ? [["/reuniao", "Reunião de quinta"], ["/obras/nova", "Nova obra"], ["/usuarios", "Usuários"], ["/config", "Configurações"]] as [string, string][] : []),
  ];
  const link = { display: "block", padding: "12px 16px", textDecoration: "none", fontWeight: 600, borderBottom: "1px solid var(--line)" };

  return (
    <>
      <button onClick={() => setAberto(true)} aria-label="Abrir menu" aria-expanded={aberto}
        style={{ background: "none", border: 0, color: "#fff", minHeight: 44, padding: "0 6px", fontSize: 26, lineHeight: 1 }}>☰</button>
      {aberto && (
        <div onClick={() => setAberto(false)} style={{ position: "fixed", inset: 0, background: "#0008", zIndex: 20 }}>
          <nav onClick={(e) => e.stopPropagation()} aria-label="Menu" style={{ position: "absolute", top: 0, right: 0, bottom: 0, width: "min(320px, 86vw)", background: "var(--card)", color: "var(--ink)", overflowY: "auto", boxShadow: "-4px 0 20px #0005" }}>
            <div style={{ display: "flex", gap: 12, alignItems: "center", padding: 16, background: "var(--brand)", color: "#fff" }}>
              <Avatar nome={eu.nome} url={eu.url} tam={52} />
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ fontWeight: 700 }}>{eu.nome}</div>
                <div style={{ fontSize: 13, opacity: 0.8 }}>{CARGO[p] ?? p}</div>
              </div>
              <button onClick={() => setAberto(false)} aria-label="Fechar menu" style={{ background: "none", border: 0, color: "#fff", fontSize: 24, minHeight: 44 }}>✕</button>
            </div>
            {itens.map(([href, rot]) => (
              <Link key={href} href={href} style={{ ...link, background: rota === href ? "light-dark(#fdf6d8,#2b2a1a)" : undefined }}>{rot}</Link>
            ))}
            <div style={{ height: 10, background: "var(--bg)" }} />
            <Link href="/perfil" style={link}>Minha foto</Link>
            <Link href="/perfil#senha" style={link}>Mudar senha</Link>
            <button onClick={async () => { await sb.auth.signOut(); location.replace("/login"); }}
              style={{ ...link, width: "100%", textAlign: "left", border: 0, borderRadius: 0, background: "none", color: "var(--bad)", minHeight: 48 }}>Sair da conta</button>
          </nav>
        </div>
      )}
    </>
  );
}
