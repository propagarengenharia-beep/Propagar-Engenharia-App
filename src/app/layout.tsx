import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "PROPAGAR APP",
  description: "Gestão de obras da Propagar Engenharia: RDO, solicitações e estoque",
  manifest: "/manifest.webmanifest",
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
        <header className="top"><Logo /><h1>PROPAGAR APP</h1></header>
        {children}
      </body>
    </html>
  );
}
