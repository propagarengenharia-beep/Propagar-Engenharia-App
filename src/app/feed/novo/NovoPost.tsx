"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { criarClienteNavegador } from "@/lib/supabase/client";
import { comprimir, problemaVideo } from "@/lib/foto";
import Mic from "../../solicitacoes/nova/Mic";

type Anexo = { f: File; tipo: "foto" | "video"; url: string };

export default function NovoPost({ obras, obraInicial }: { obras: { id: string; nome: string }[]; obraInicial: string }) {
  const sb = criarClienteNavegador();
  const router = useRouter();
  const [obra, setObra] = useState(obraInicial);
  const [texto, setTexto] = useState("");
  const [anexos, setAnexos] = useState<Anexo[]>([]);
  const [erro, setErro] = useState("");
  const [ocupado, setOcupado] = useState(false);

  async function anexar(files: FileList | null) {
    if (!files) return;
    const novos: Anexo[] = [];
    for (const f of Array.from(files)) {
      const tipo = f.type.startsWith("video") ? "video" : "foto";
      if (tipo === "video") { const p = await problemaVideo(f); if (p) { setErro(p); continue; } }
      novos.push({ f, tipo, url: URL.createObjectURL(f) });
    }
    setAnexos([...anexos, ...novos]);
  }
  async function postar() {
    if (!texto.trim() && !anexos.length) return setErro("Coloque uma foto ou escreva um recado.");
    setOcupado(true); setErro("");
    const id = crypto.randomUUID();
    const midias: { path: string; tipo: string }[] = [];
    for (let k = 0; k < anexos.length; k++) {
      const a = anexos[k];
      setErro(`Enviando ${k + 1} de ${anexos.length}…`);
      const ext = a.tipo === "foto" ? "jpg" : (a.f.name.split(".").pop() || "mp4").toLowerCase().slice(0, 5);
      const path = `feed/${id}/${crypto.randomUUID()}.${ext}`;
      const up = await sb.storage.from("fotos").upload(path, a.tipo === "foto" ? await comprimir(a.f) : a.f, { contentType: a.tipo === "foto" ? "image/jpeg" : a.f.type || "video/mp4" });
      if (up.error) { setOcupado(false); return setErro("Erro ao enviar: " + up.error.message); }
      midias.push({ path, tipo: a.tipo });
    }
    const r = await sb.from("feed_posts").insert({ id, obra_id: obra || null, texto: texto.trim(), midias });
    setOcupado(false);
    if (r.error) return setErro("Erro: " + r.error.message);
    router.push("/feed"); router.refresh();
  }
  const botao = { flex: 1, margin: 0, textAlign: "center" as const, fontWeight: 700, cursor: "pointer", display: "flex", flexDirection: "column" as const, alignItems: "center", gap: 4, color: "#000" };

  return (
    <div className="card">
      <label htmlFor="ob" style={{ marginTop: 0 }}>Obra</label>
      <select id="ob" value={obra} onChange={(e) => setObra(e.target.value)}>
        <option value="">Geral (empresa)</option>
        {obras.map((o) => <option key={o.id} value={o.id}>{o.nome}</option>)}
      </select>
      <div style={{ display: "flex", gap: 8, marginTop: 12 }}>
        <label className="card acc" style={botao}>
          <svg width="34" height="34" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M3 8a2 2 0 0 1 2-2h2l2-2h6l2 2h2a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" /><circle cx="12" cy="13" r="4" /></svg>
          Tirar foto
          <input type="file" accept="image/*" capture="environment" hidden onChange={(e) => { anexar(e.target.files); e.target.value = ""; }} />
        </label>
        <label className="card acc" style={botao}>
          <svg width="34" height="34" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="2" y="6" width="14" height="12" rx="2" /><path d="M16 10l6-3v10l-6-3z" /></svg>
          Gravar vídeo
          <input type="file" accept="video/*" capture="environment" hidden onChange={(e) => { anexar(e.target.files); e.target.value = ""; }} />
        </label>
      </div>
      <label style={{ display: "block", textAlign: "center", marginTop: 8, cursor: "pointer", textDecoration: "underline" }}>
        Escolher da galeria
        <input type="file" accept="image/*,video/*" multiple hidden onChange={(e) => { anexar(e.target.files); e.target.value = ""; }} />
      </label>
      {anexos.length > 0 && (
        <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginTop: 8 }}>
          {anexos.map((a, k) => (
            <div key={a.url} style={{ position: "relative" }}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              {a.tipo === "foto" ? <img src={a.url} alt={"Foto " + (k + 1)} style={{ width: 100, height: 100, objectFit: "cover", borderRadius: 8 }} />
                : <video src={a.url} muted playsInline style={{ width: 100, height: 100, objectFit: "cover", borderRadius: 8, background: "#000" }} />}
              <button type="button" aria-label="Remover" onClick={() => setAnexos(anexos.filter((x) => x !== a))} style={{ position: "absolute", top: 2, right: 2, minHeight: 40, width: 40, padding: 0, borderRadius: 20, fontSize: 18, background: "rgba(0,0,0,.65)", color: "#fff", border: 0 }}>✕</button>
            </div>
          ))}
        </div>
      )}
      <label htmlFor="tx">Recado</label>
      <Mic valor={texto} mudar={setTexto} rotulo="Falar o recado" />
      <textarea id="tx" rows={3} value={texto} onChange={(e) => setTexto(e.target.value)} placeholder="Ex.: Forro da sala fechado. Atenção ao ponto de luz do corredor." />
      {erro && <p className={erro.startsWith("Enviando") ? "meta" : "erro"} role="status">{erro}</p>}
      <button disabled={ocupado} onClick={postar} style={{ width: "100%", minHeight: 56, marginTop: 12, background: "#2e9e5b", borderColor: "#2e9e5b", color: "#000", fontWeight: 700 }}>{ocupado ? "Postando…" : "Postar"}</button>
    </div>
  );
}
