"use client";
import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { criarClienteNavegador } from "@/lib/supabase/client";
import { comprimir } from "@/lib/foto";

const Camera = ({ t = 22 }: { t?: number }) => (
  <svg width={t} height={t} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M3 8a2 2 0 0 1 2-2h2l2-2h6l2 2h2a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" /><circle cx="12" cy="13" r="4" /></svg>
);
const Lapis = () => (
  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 20h9" /><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z" /></svg>
);
const botao = { display: "inline-flex", alignItems: "center", justifyContent: "center", width: 40, height: 40, borderRadius: 999, border: "1px solid var(--line)", background: "var(--card, #fff)", color: "inherit", cursor: "pointer", flex: "0 0 auto" } as const;

// Topo da obra: foto de capa, nome, lápis (editar, diretoria) e câmera (foto, diretoria e engenheiros)
export default function CabecalhoObra({ obraId, nome, sub, fotoUrl, podeEditar, podeFoto }: {
  obraId: string; nome: string; sub: string; fotoUrl?: string; podeEditar: boolean; podeFoto: boolean;
}) {
  const sb = criarClienteNavegador();
  const router = useRouter();
  const [prev, setPrev] = useState(fotoUrl);
  const [msg, setMsg] = useState("");
  const [ocupado, setOcupado] = useState(false);
  async function enviar(files: FileList | null) {
    if (!files?.length) return;
    setOcupado(true); setMsg("Enviando a foto da obra…");
    try {
      const blob = await comprimir(files[0]);
      const path = `obras/${obraId}/${crypto.randomUUID()}.jpg`;
      const up = await sb.storage.from("fotos").upload(path, blob, { contentType: "image/jpeg" });
      if (up.error) throw new Error(up.error.message);
      const r = await sb.rpc("definir_foto_obra", { o: obraId, caminho: path });
      if (r.error) throw new Error(r.error.message);
      setPrev(URL.createObjectURL(blob)); setMsg("");
      router.refresh();
    } catch (e) {
      setMsg("Não deu para salvar a foto: " + (e as Error).message);
    }
    setOcupado(false);
  }
  const cam = podeFoto && (
    <label style={botao} title="Foto da obra" aria-label="Trocar a foto da obra">
      <Camera />
      <input type="file" accept="image/*" hidden disabled={ocupado} onChange={(e) => { enviar(e.target.files); e.target.value = ""; }} />
    </label>
  );
  return (
    <>
      {prev && <img src={prev} alt={`Foto da ${nome}`} style={{ display: "block", width: "100%", height: 190, objectFit: "cover", borderRadius: 12, marginTop: 8 }} />}
      <div style={{ display: "flex", alignItems: "center", gap: 8, marginTop: 8 }}>
        <h2 style={{ margin: 0, flex: 1 }}>{nome}</h2>
        {podeEditar && <Link href={`/obras/${obraId}/editar`} style={botao} title="Editar obra" aria-label="Editar obra"><Lapis /></Link>}
        {cam}
      </div>
      <p className="meta" style={{ marginTop: 4 }}>{sub}</p>
      {msg && <p className="meta" role="status">{msg}</p>}
    </>
  );
}
