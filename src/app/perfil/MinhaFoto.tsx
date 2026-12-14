"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { criarClienteNavegador } from "@/lib/supabase/client";
import Avatar from "../Avatar";

// Recorta a foto em quadrado de 400 px (centro) antes de enviar
async function quadrado(f: File): Promise<Blob> {
  const img = await createImageBitmap(f);
  const lado = Math.min(img.width, img.height);
  const c = document.createElement("canvas"); c.width = c.height = 400;
  c.getContext("2d")!.drawImage(img, (img.width - lado) / 2, (img.height - lado) / 2, lado, lado, 0, 0, 400, 400);
  return await new Promise((ok) => c.toBlob((b) => ok(b!), "image/jpeg", 0.85));
}

export default function MinhaFoto({ id, nome, url }: { id: string; nome: string; url?: string }) {
  const sb = criarClienteNavegador();
  const router = useRouter();
  const [prev, setPrev] = useState(url);
  const [msg, setMsg] = useState("");
  const [ocupado, setOcupado] = useState(false);
  async function enviar(files: FileList | null) {
    if (!files?.length) return;
    setOcupado(true); setMsg("Enviando…");
    const blob = await quadrado(files[0]);
    const path = `perfil/${id}/${crypto.randomUUID()}.jpg`;
    const up = await sb.storage.from("fotos").upload(path, blob, { contentType: "image/jpeg" });
    if (up.error) { setOcupado(false); return setMsg("Erro ao enviar: " + up.error.message); }
    const r = await sb.rpc("minha_foto", { caminho: path });
    setOcupado(false);
    if (r.error) return setMsg("Erro: " + r.error.message);
    setPrev(URL.createObjectURL(blob)); setMsg("Foto salva. Ela aparece no feed e nos comentários.");
    router.refresh();
  }
  async function tirar() {
    await sb.rpc("minha_foto", { caminho: null });
    setPrev(undefined); setMsg("Foto removida."); router.refresh();
  }
  const estilo = { flex: 1, margin: 0, textAlign: "center" as const, fontWeight: 700, cursor: "pointer", display: "flex", flexDirection: "column" as const, alignItems: "center", gap: 4, color: "#000" };
  return (
    <div className="card" style={{ textAlign: "center" }}>
      <div style={{ display: "flex", justifyContent: "center", marginBottom: 8 }}><Avatar nome={nome} url={prev} tam={140} /></div>
      <h3 style={{ margin: "0 0 12px" }}>{nome}</h3>
      <div style={{ display: "flex", gap: 8 }}>
        <label className="card acc" style={estilo}>
          <svg width="34" height="34" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M3 8a2 2 0 0 1 2-2h2l2-2h6l2 2h2a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" /><circle cx="12" cy="13" r="4" /></svg>
          Tirar foto
          <input type="file" accept="image/*" capture="user" hidden disabled={ocupado} onChange={(e) => { enviar(e.target.files); e.target.value = ""; }} />
        </label>
        <label className="card" style={{ ...estilo, color: "inherit" }}>
          <svg width="34" height="34" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="2" /><circle cx="9" cy="9" r="2" /><path d="M21 15l-5-5L5 21" /></svg>
          Da galeria
          <input type="file" accept="image/*" hidden disabled={ocupado} onChange={(e) => { enviar(e.target.files); e.target.value = ""; }} />
        </label>
      </div>
      {prev && <button onClick={tirar} className="meta" style={{ border: 0, background: "none", marginTop: 8 }}>Remover foto</button>}
      {msg && <p className="meta" role="status">{msg}</p>}
    </div>
  );
}
