import type { Metadata, Viewport } from "next";
import "./globals.css";
import { VERSAO } from "@/lib/versao";
import Abas from "./Abas";
import FilaEnvio from "./FilaEnvio";
import Rastreador from "./Rastreador";
import PerfilTopo from "./PerfilTopo";
import Sino from "./Sino";
import RegistrarSW from "./RegistrarSW";
import Destrava from "./Destrava";

export const metadata: Metadata = {
  title: "PROPAGAR APP",
  description: "Gestão de obras da Propagar Engenharia: RDO, solicitações e estoque",
  manifest: "/manifest.webmanifest",
  icons: { icon: "/icone-192.png", apple: "/apple-touch-icon.png" },
  appleWebApp: { capable: true, title: "PROPAGAR", statusBarStyle: "black-translucent" },
};
export const viewport: Viewport = { themeColor: "#333333", width: "device-width", initialScale: 1 };

const Logo = () => (
  <svg width="32" height="32" viewBox="0 0 40 40" aria-hidden="true">
    {[[2, 2], [22, 2], [2, 22], [22, 22]].map(([x, y]) => (
      <rect key={`${x}${y}`} x={x} y={y} width="16" height="16" rx="4" fill="none" stroke="#EBBE12" strokeWidth="4" />
    ))}
  </svg>
);

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt-BR">
      <body>
        <div style={{ position: "sticky", top: 0, zIndex: 15 }}>
        <header className="top"><Logo /><h1>PROPAGAR APP</h1>
          <span className="selo-rev" title={`${VERSAO.fase}, revisão ${VERSAO.rev} de ${VERSAO.data}`} style={{ background: "#EBBE12", color: "#000", borderRadius: 999, padding: "3px 10px", fontSize: 12, fontWeight: 700, whiteSpace: "nowrap" }}>
            <span className="so-largo">TESTE · </span>rev. {VERSAO.rev}<span className="so-largo"> · {VERSAO.data.slice(0, 5)}</span>
          </span>
          <Sino />
          <PerfilTopo />
        </header>
        <FilaEnvio />
        <Rastreador />
        </div>
        {children}
        <Abas />
        <RegistrarSW />
        <Destrava />
      </body>
    </html>
  );
}
