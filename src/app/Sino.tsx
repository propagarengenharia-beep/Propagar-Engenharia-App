"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { criarClienteNavegador } from "@/lib/supabase/client";
import { useEu } from "@/lib/useEu";

// Sininho no topo: abre a tela de notificações e mostra quantas ainda não foram vistas.
export default function Sino() {
  const eu = useEu();
  const rota = usePathname();
  const [n, setN] = useState(0);
  useEffect(() => {
    if (!eu) return;
    const sb = criarClienteNavegador();
    const contar = () => sb.from("notificacoes").select("id", { count: "exact", head: true }).is("lida_em", null)
      .then(({ count }) => setN(count ?? 0), () => {});
    contar();
    const t = setInterval(contar, 60000);
    const vis = () => { if (document.visibilityState === "visible") contar(); };
    document.addEventListener("visibilitychange", vis);
    return () => { clearInterval(t); document.removeEventListener("visibilitychange", vis); };
  }, [eu, rota]);
  if (!eu || rota.startsWith("/login") || rota.startsWith("/primeiro-acesso")) return null;
  const on = rota.startsWith("/notificacoes");
  return (
    <Link href="/notificacoes" aria-label={n ? `Notificações, ${n} novas` : "Notificações"} aria-current={on ? "page" : undefined}
      style={{ position: "relative", display: "flex", alignItems: "center", justifyContent: "center", width: 44, height: 44, borderRadius: 12, color: "#fff", border: on ? "2px solid #EBBE12" : "2px solid #fff4" }}>
      <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M6 8a6 6 0 1 1 12 0c0 7 3 9 3 9H3s3-2 3-9" /><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0" />
      </svg>
      {n > 0 && <span style={{ position: "absolute", top: -6, right: -6, minWidth: 20, height: 20, borderRadius: 10, background: "#d64933", color: "#fff", fontSize: 12, fontWeight: 700, display: "flex", alignItems: "center", justifyContent: "center", padding: "0 5px" }}>{n > 99 ? "99+" : n}</span>}
    </Link>
  );
}
