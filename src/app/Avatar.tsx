// Bolinha com a foto da pessoa (ou a inicial, se não tiver foto)
export default function Avatar({ nome, url, tam = 38 }: { nome: string; url?: string; tam?: number }) {
  const base = { width: tam, height: tam, borderRadius: tam / 2, flex: "none" as const };
  // eslint-disable-next-line @next/next/no-img-element
  if (url) return <img src={url} alt={"Foto de " + nome} style={{ ...base, objectFit: "cover" }} />;
  return <span aria-hidden="true" style={{ ...base, background: "var(--acc)", color: "#000", display: "inline-flex", alignItems: "center", justifyContent: "center", fontWeight: 800, fontSize: tam * 0.42 }}>{(nome || "?").slice(0, 1).toUpperCase()}</span>;
}
