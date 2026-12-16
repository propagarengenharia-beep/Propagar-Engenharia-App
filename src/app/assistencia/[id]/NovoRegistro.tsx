"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { criarClienteNavegador } from "@/lib/supabase/client";
import { comprimir, problemaVideo } from "@/lib/foto";
import Mic from "../../solicitacoes/nova/Mic";

type Anexo = { f: File; tipo: "foto" | "video"; url: string };

// Um registro do dia na assistência: fotos/vídeos + comentário (escrito ou falado), com autor, data e hora.
export default function NovoRegistro({ assistId }: { assistId: string }) {
  const sb = criarClienteNavegador();
  const router = useRouter();
  const [texto, setTexto] = useState("");
  const [anexos, setAnexos] = useState<Anexo[]>([]);
  const [msg, setMsg] = useState("");
  const [ocupado, setOcupado] = useState(false);

  async function anexar(files: FileList | null) {
    if (!files) return;
    const novos: Anexo[] = [];
    for (const f of Array.from(files)) {
      const tipo = f.type.startsWith("video") ? "video" : "foto";
      if (tipo === "video") { const p = await problemaVideo(f); if (p) { setMsg(p); continue; } }
      novos.push({ f, tipo, url: URL.createObjectURL(f) });
    }
    setAnexos((l) => [...l, ...novos]);
  }

  async function salvar() {
    if (!texto.trim() && !anexos.length) return setMsg("Coloque uma foto ou escreva um comentário.");
    setOcupado(true); setMsg("");
    const midias: { path: string; tipo: string }[] = [];
    for (let k = 0; k < anexos.length; k++) {
      const a = anexos[k];
      setMsg(`Enviando ${k + 1} de ${anexos.length}…`);
      const ext = a.tipo === "foto" ? "jpg" : (a.f.name.split(".").pop() || "mp4").toLowerCase().slice(0, 5);
      const path = `assist/${assistId}/${crypto.randomUUID()}.${ext}`;
      const corpo = a.tipo === "foto" ? await comprimir(a.f) : a.f;
      const up = await sb.storage.from("fotos").upload(path, corpo, { contentType: a.tipo === "foto" ? "image/jpeg" : a.f.type || "video/mp4" });
      if (up.error) { setOcupado(false); return setMsg("Erro ao enviar a foto " + (k + 1) + ": " + up.error.message + ". Tente de novo."); }
      midias.push({ path, tipo: a.tipo });
    }
    const r = await sb.from("assist_registros").insert({ assist_id: assistId, texto: texto.trim(), midias });
    setOcupado(false);
    if (r.error) return setMsg("Não salvou: " + r.error.message);
    setTexto(""); setAnexos([]); setMsg("Registro salvo."); router.refresh();
  }

  const botao = { flex: 1, margin: 0, minHeight: 64, display: "flex", gap: 10, alignItems: "center", justifyContent: "center", fontSize: 17, fontWeight: 700, cursor: "pointer", borderRadius: 10 } as const;

  return (
    <div className="card">
      <h3 style={{ marginTop: 0 }}>Novo registro</h3>
      <div style={{ display: "flex", gap: 8 }}>
        <label className="acc" style={{ ...botao, border: "1px solid var(--acc)", color: "#000" }}>
          <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M3 8a2 2 0 0 1 2-2h2l2-2h6l2 2h2a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" /><circle cx="12" cy="13" r="4" /></svg>
          Tirar foto
          <input type="file" accept="image/*" capture="environment" hidden disabled={ocupado} onChange={(e) => { anexar(e.target.files); e.target.value = ""; }} />
        </label>
        <label style={{ ...botao, border: "1px solid var(--line)", background: "var(--card)" }}>
          <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="2" /><circle cx="9" cy="9" r="2" /><path d="M21 15l-5-5L5 21" /></svg>
          Galeria
          <input type="file" accept="image/*,video/*" multiple hidden disabled={ocupado} onChange={(e) => { anexar(e.target.files); e.target.value = ""; }} />
        </label>
      </div>
      {anexos.length > 0 && (
        <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginTop: 10 }}>
          {anexos.map((a, k) => (
            <div key={a.url} style={{ position: "relative" }}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              {a.tipo === "foto" ? <img src={a.url} alt={"Foto " + (k + 1)} style={{ width: 96, height: 96, objectFit: "cover", borderRadius: 8 }} />
                : <video src={a.url} muted playsInline style={{ width: 96, height: 96, objectFit: "cover", borderRadius: 8, background: "#000" }} />}
              <button type="button" aria-label="Remover" disabled={ocupado} onClick={() => setAnexos(anexos.filter((x) => x !== a))} style={{ position: "absolute", top: 2, right: 2, minHeight: 40, width: 40, padding: 0, borderRadius: 20, fontSize: 18, background: "rgba(0,0,0,.65)", color: "#fff", border: 0 }}>✕</button>
            </div>
          ))}
        </div>
      )}
      <label htmlFor="rc">Comentário</label>
      <Mic valor={texto} mudar={setTexto} rotulo="Falar o comentário" />
      <textarea id="rc" rows={3} value={texto} onChange={(e) => setTexto(e.target.value)} placeholder="Ex.: Refeito o rejunte do box. Cliente pediu para olhar a porta da cozinha na próxima visita." />
      {msg && <p className={msg.startsWith("Erro") || msg.startsWith("Não") ? "erro" : "meta"} role="status">{msg}</p>}
      <button className="pri" disabled={ocupado || (!texto.trim() && !anexos.length)} onClick={salvar} style={{ width: "100%", minHeight: 56, marginTop: 10, fontSize: 17 }}>{ocupado ? "Salvando…" : "Salvar registro"}</button>
    </div>
  );
}
