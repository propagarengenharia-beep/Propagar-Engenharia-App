"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { criarClienteNavegador } from "@/lib/supabase/client";
import { comprimir, problemaVideo } from "@/lib/foto";
import Mic from "../../solicitacoes/nova/Mic";

type Anexo = { f: File; tipo: "foto" | "video" | "pdf" | "arquivo"; url: string };
const MAX_ARQ = 50 * 1024 * 1024; // limite do plano do banco por arquivo

// Registro da visita/orçamento: fotos, vídeos, arquivos (PDF, planta, projeto) e descrição escrita ou falada.
export default function RegistroOrc({ orcId }: { orcId: string }) {
  const sb = criarClienteNavegador();
  const router = useRouter();
  const [texto, setTexto] = useState("");
  const [anexos, setAnexos] = useState<Anexo[]>([]);
  const [msg, setMsg] = useState("");
  const [ocupado, setOcupado] = useState(false);

  async function anexar(files: FileList | null, arquivo = false) {
    if (!files) return;
    const novos: Anexo[] = [];
    for (const f of Array.from(files)) {
      const midia = !arquivo && (f.type.startsWith("image") || f.type.startsWith("video"));
      const tipo: Anexo["tipo"] = midia ? (f.type.startsWith("video") ? "video" : "foto") : (f.type === "application/pdf" || /\.pdf$/i.test(f.name) ? "pdf" : "arquivo");
      if (tipo === "video") { const p = await problemaVideo(f); if (p) { setMsg(p); continue; } }
      if (f.size > MAX_ARQ) { setMsg(`${f.name} passa de 50 MB.`); continue; }
      novos.push({ f, tipo, url: URL.createObjectURL(f) });
    }
    setAnexos((l) => [...l, ...novos]);
  }

  async function salvar() {
    if (!texto.trim() && !anexos.length) return setMsg("Coloque uma foto, um arquivo ou escreva a descrição.");
    setOcupado(true); setMsg("");
    const midias: { path: string; tipo: string; nome?: string }[] = [];
    for (let k = 0; k < anexos.length; k++) {
      const a = anexos[k];
      setMsg(`Enviando ${k + 1} de ${anexos.length}…`);
      const ext = a.tipo === "foto" ? "jpg" : (a.f.name.split(".").pop() || "bin").toLowerCase().replace(/[^a-z0-9]/g, "").slice(0, 5) || "bin";
      const path = `orc/${orcId}/${crypto.randomUUID()}.${ext}`;
      const corpo = a.tipo === "foto" ? await comprimir(a.f) : a.f;
      const up = await sb.storage.from("fotos").upload(path, corpo, { contentType: a.tipo === "foto" ? "image/jpeg" : a.f.type || "application/octet-stream" });
      if (up.error) { setOcupado(false); return setMsg("Erro ao enviar " + (a.tipo === "foto" ? "a foto " + (k + 1) : a.f.name) + ": " + up.error.message + ". Tente de novo."); }
      midias.push(a.tipo === "foto" || a.tipo === "video" ? { path, tipo: a.tipo } : { path, tipo: a.tipo, nome: a.f.name });
    }
    const r = await sb.from("orc_registros").insert({ orc_id: orcId, texto: texto.trim(), midias });
    setOcupado(false);
    if (r.error) return setMsg("Não salvou: " + r.error.message);
    setTexto(""); setAnexos([]); setMsg("Registro salvo."); router.refresh();
  }

  const botao = { flex: 1, margin: 0, minHeight: 64, display: "flex", gap: 8, alignItems: "center", justifyContent: "center", fontSize: 16, fontWeight: 700, cursor: "pointer", borderRadius: 10 } as const;

  return (
    <div className="card">
      <h3 style={{ marginTop: 0 }}>Fotos, arquivos e descrição</h3>
      <div style={{ display: "flex", gap: 8 }}>
        <label className="acc" style={{ ...botao, border: "1px solid var(--acc)", color: "#000" }}>
          <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M3 8a2 2 0 0 1 2-2h2l2-2h6l2 2h2a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" /><circle cx="12" cy="13" r="4" /></svg>
          Tirar foto
          <input type="file" accept="image/*" capture="environment" hidden disabled={ocupado} onChange={(e) => { anexar(e.target.files); e.target.value = ""; }} />
        </label>
        <label style={{ ...botao, border: "1px solid var(--line)", background: "var(--card)" }}>
          <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="2" /><circle cx="9" cy="9" r="2" /><path d="M21 15l-5-5L5 21" /></svg>
          Galeria
          <input type="file" accept="image/*,video/*" multiple hidden disabled={ocupado} onChange={(e) => { anexar(e.target.files); e.target.value = ""; }} />
        </label>
      </div>
      <label className="btn-caixa" style={{ marginTop: 8, cursor: "pointer" }}>
        📎 Anexar arquivo (PDF, planta, projeto)
        <input type="file" multiple hidden disabled={ocupado} onChange={(e) => { anexar(e.target.files, true); e.target.value = ""; }} />
      </label>
      {anexos.length > 0 && (
        <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginTop: 10 }}>
          {anexos.map((a, k) => (
            <div key={a.url} style={{ position: "relative" }}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              {a.tipo === "foto" ? <img src={a.url} alt={"Foto " + (k + 1)} style={{ width: 96, height: 96, objectFit: "cover", borderRadius: 8 }} />
                : a.tipo === "video" ? <video src={a.url} muted playsInline style={{ width: 96, height: 96, objectFit: "cover", borderRadius: 8, background: "#000" }} />
                : <div style={{ width: 96, height: 96, borderRadius: 8, border: "1px solid var(--line)", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", fontSize: 11, padding: 4, textAlign: "center", overflow: "hidden", wordBreak: "break-all" }}><span style={{ fontSize: 28 }}>📄</span>{a.f.name}</div>}
              <button type="button" aria-label="Remover" disabled={ocupado} onClick={() => setAnexos(anexos.filter((x) => x !== a))} style={{ position: "absolute", top: 2, right: 2, minHeight: 40, width: 40, padding: 0, borderRadius: 20, fontSize: 18, background: "rgba(0,0,0,.65)", color: "#fff", border: 0 }}>✕</button>
            </div>
          ))}
        </div>
      )}
      <label htmlFor="rd">Descrição</label>
      <Mic valor={texto} mudar={setTexto} rotulo="Falar a descrição" />
      <textarea id="rd" rows={3} value={texto} onChange={(e) => setTexto(e.target.value)} placeholder="Ex.: Banheiro 2,10 x 1,60. Cliente quer porcelanato 60x60 e bancada em granito." />
      {msg && <p className={msg.startsWith("Erro") || msg.startsWith("Não") ? "erro" : "meta"} role="status">{msg}</p>}
      <button className="pri" disabled={ocupado || (!texto.trim() && !anexos.length)} onClick={salvar} style={{ width: "100%", minHeight: 56, marginTop: 10, fontSize: 17 }}>{ocupado ? "Salvando…" : "Salvar"}</button>
    </div>
  );
}
