"use client";
import { useEffect } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEu } from "@/lib/useEu";

// Ícones simples (traço) para as ações do botão +
const I = {
  rdo: <><rect x="5" y="3" width="14" height="18" rx="2" /><path d="M9 8h6M9 12h6M9 16h3" /></>,
  material: <><path d="M3 7l9-4 9 4-9 4z" /><path d="M3 7v10l9 4 9-4V7" /><path d="M12 11v10" /></>,
  retirar: <><path d="M3 13h11V5H3z" /><path d="M14 9h4l3 3v1h-7" /><circle cx="7" cy="17" r="2" /><circle cx="17" cy="17" r="2" /></>,
  organizar: <><path d="M4 20h16" /><path d="M6 20V9l6-5 6 5v11" /><path d="M10 20v-5h4v5" /></>,
  post: <><path d="M3 8a2 2 0 0 1 2-2h2l2-2h6l2 2h2a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" /><circle cx="12" cy="13" r="4" /></>,
  reuniao: <><rect x="3" y="4" width="18" height="17" rx="2" /><path d="M8 2v4M16 2v4M3 10h18" /><path d="M8 15h5" /></>,
  obra: <><path d="M3 21h18" /><path d="M5 21V8l7-5 7 5v13" /><path d="M12 10v6M9 13h6" /></>,
  estoque: <><rect x="3" y="3" width="8" height="8" rx="1" /><rect x="13" y="3" width="8" height="8" rx="1" /><rect x="3" y="13" width="8" height="8" rx="1" /><rect x="13" y="13" width="8" height="8" rx="1" /></>,
  assist: <><path d="M14.7 6.3a4 4 0 0 0-5.4 5.4L3 18l3 3 6.3-6.3a4 4 0 0 0 5.4-5.4l-2.5 2.5-2.4-.6-.6-2.4z" /></>,
  usuario: <><circle cx="12" cy="8" r="4" /><path d="M4 21c1-4 4-6 8-6s7 2 8 6" /></>,
  orcamento: <><path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z" /><path d="M14 3v6h6" /><path d="M9 14h6M9 18h4" /></>,
};
type Acao = { href: string; rot: string; sub: string; ic: keyof typeof I; cor?: string };

export default function Mais({ aberto, setAberto }: { aberto: boolean; setAberto: (v: boolean) => void }) {
  const eu = useEu();
  const rota = usePathname();
  useEffect(() => {
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") setAberto(false); };
    window.addEventListener("keydown", esc); return () => window.removeEventListener("keydown", esc);
  }, [setAberto]);
  if (!eu || ["cliente", "arquiteta"].includes(eu.perfil) || rota.startsWith("/login") || rota.startsWith("/primeiro-acesso")) return null;
  const p = eu.perfil;
  const campo = ["diretor", "engenheiro", "encarregado"].includes(p);
  const acoes: Acao[] = p === "motorista" ? [
    { href: "/feed/novo", rot: "Postar no feed", sub: "Foto e recado para a equipe", ic: "post", cor: "#EBBE12" },
  ] : [
    ...(campo ? [{ href: "/relatorio", rot: "Relatório de obra", sub: "RDO de hoje com fotos", ic: "rdo", cor: "#EBBE12" } as Acao] : []),
    { href: "/orcamentos", rot: "Orçamentos", sub: "Cliente pediu orçamento: visita, fotos e arquivos", ic: "orcamento" },
    { href: "/assistencia", rot: "Assistência técnica", sub: "Diário pós-entrega: fotos, comentários e checklist", ic: "assist" },
    { href: "/solicitacoes/nova?tipo=material", rot: "Pedir material", sub: "Escreva ou fale a lista", ic: "material", cor: "#EBBE12" },
    { href: "/solicitacoes/nova?tipo=retirada", rot: "Retirar material", sub: "Lixo, entulho, ferramenta ou sobra", ic: "retirar" },
    { href: "/solicitacoes/nova?tipo=organizacao", rot: "Organizar obra", sub: "Com foto e vídeo", ic: "organizar" },
    { href: "/feed/novo", rot: "Postar no feed", sub: "Foto e recado para a equipe", ic: "post" },
    ...(p === "logistica" || p === "diretor" || eu.logistica ? [{ href: "/estoque", rot: "Estoque", sub: "Entrada, saída e foto", ic: "estoque" } as Acao] : []),
    ...(p === "diretor" ? [
      { href: "/reuniao", rot: "Nota para reunião", sub: "Pauta de quinta", ic: "reuniao" },
      { href: "/obras/nova", rot: "Nova obra", sub: "Cadastrar contrato", ic: "obra" },
      { href: "/usuarios", rot: "Novo usuário", sub: "Login e senha", ic: "usuario" },
    ] as Acao[] : []),
  ];

  return (
    <>
      {aberto && (
        <div onClick={() => setAberto(false)} style={{ position: "fixed", inset: 0, background: "#0009", zIndex: 25, display: "flex", alignItems: "flex-end", justifyContent: "center" }}>
          <div role="dialog" aria-label="O que você vai fazer?" onClick={(e) => e.stopPropagation()}
            style={{ background: "var(--card)", color: "var(--ink)", width: "100%", maxWidth: 560, borderRadius: "20px 20px 0 0", padding: "14px 14px calc(18px + env(safe-area-inset-bottom))", maxHeight: "85vh", overflowY: "auto" }}>
            <div style={{ width: 44, height: 5, borderRadius: 3, background: "var(--line)", margin: "0 auto 10px" }} />
            <div style={{ display: "flex", alignItems: "center", marginBottom: 10 }}>
              <h2 style={{ margin: 0, flex: 1, fontSize: 20 }}>O que você vai fazer?</h2>
              <button onClick={() => setAberto(false)} aria-label="Fechar" style={{ fontSize: 22, minWidth: 48, padding: 0 }}>✕</button>
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(150px, 1fr))", gap: 10 }}>
              {acoes.map((a) => (
                <Link key={a.href} href={a.href} style={{ display: "flex", flexDirection: "column", gap: 6, padding: 14, borderRadius: 14, textDecoration: "none", border: "1px solid var(--line)", background: a.cor ? a.cor : "var(--bg)", color: a.cor ? "#000" : "inherit", minHeight: 112 }}>
                  <svg width="34" height="34" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{I[a.ic]}</svg>
                  <b style={{ fontSize: 16 }}>{a.rot}</b>
                  <span style={{ fontSize: 13, opacity: 0.75 }}>{a.sub}</span>
                </Link>
              ))}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
