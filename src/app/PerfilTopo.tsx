"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEu } from "@/lib/useEu";
import Avatar from "./Avatar";

// Foto da pessoa no canto superior direito: abre o Perfil (saiu da barra de baixo).
export default function PerfilTopo() {
  const eu = useEu();
  const rota = usePathname();
  if (!eu || rota.startsWith("/login") || rota.startsWith("/primeiro-acesso")) return null;
  const on = rota.startsWith("/perfil");
  return (
    <Link href="/perfil" aria-label="Perfil" aria-current={on ? "page" : undefined}
      style={{ display: "flex", borderRadius: 999, outline: on ? "2px solid #EBBE12" : "2px solid #fff6", outlineOffset: 1 }}>
      <Avatar nome={eu.nome} url={eu.url} tam={34} />
    </Link>
  );
}
