"use client";
import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { criarClienteNavegador } from "@/lib/supabase/client";

type M = { id: string; nome: string; un: string; saldo: number; local: string; foto: string; contado: string };

async function comprimir(f: File): Promise<Blob> {
  const img = await createImageBitmap(f);
  const k = Math.min(1, 1200 / Math.max(img.width, img.height));
  const c = document.createElement("canvas");
  c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
  c.getContext("2d")!.drawImage(img, 0, 0, c.width, c.height);
  return await new Promise((ok) => c.toBlob((b) => ok(b!), "image/jpeg", 0.75));
}

export default function Estoque({ mats, edita }: { mats: M[]; edita: boolean }) {
  const sb = criarClienteNavegador();
  const router = useRouter();
  const arq = useRef<HTMLInputElement>(null);
  const [alvo, setAlvo] = useState("");
  const [busca, setBusca] = useState("");
  const [novo, setNovo] = useState({ nome: "", un: "un", saldo: 0, local: "" });
  const [mov, setMov] = useState<Record<string, number>>({});
  const [msg, setMsg] = useState("");

  async function foto(files: FileList | null) {
    if (!files?.length || !alvo) return;
    setMsg("Enviando foto…");
    const path = `materiais/${alvo}/${crypto.randomUUID()}.jpg`;
    const up = await sb.storage.from("fotos").upload(path, await comprimir(files[0]), { contentType: "image/jpeg" });
    if (up.error) return setMsg("Erro: " + up.error.message);
    const r = await sb.from("materiais").update({ foto_path: path }).eq("id", alvo);
    setMsg(r.error ? "Erro: " + r.error.message : "Foto salva.");
    if (arq.current) arq.current.value = "";
    router.refresh();
  }
  async function salvar(m: M, mud: Partial<M>) {
    const r = await sb.from("materiais").update(mud).eq("id", m.id);
    if (r.error) setMsg("Erro: " + r.error.message); else router.refresh();
  }
  async function movimentar(m: M, tipo: "entrada" | "saida") {
    const q = mov[m.id] ?? 0;
    if (q <= 0) return setMsg("Digite a quantidade.");
    const r = await sb.from("materiais").update({ saldo: m.saldo + (tipo === "entrada" ? q : -q) }).eq("id", m.id);
    if (r.error) return setMsg("Erro: " + r.error.message);
    await sb.from("movimentos").insert({ tipo, material_id: m.id, qtd: q, local: m.local, ref: "Ajuste manual" });
    setMov({ ...mov, [m.id]: 0 });
    router.refresh();
  }
  async function criar(e: React.FormEvent) {
    e.preventDefault();
    const r = await sb.from("materiais").insert(novo);
    if (r.error) return setMsg("Erro: " + r.error.message);
    setNovo({ nome: "", un: "un", saldo: 0, local: "" });
    router.refresh();
  }
  const lista = mats.filter((m) => m.nome.toLowerCase().includes(busca.toLowerCase()));

  return (
    <>
      <input ref={arq} type="file" accept="image/*" capture="environment" hidden onChange={(e) => foto(e.target.files)} />
      <input placeholder="Buscar material" value={busca} onChange={(e) => setBusca(e.target.value)} style={{ marginBottom: 10 }} />
      {msg && <p className="meta" role="status">{msg}</p>}
      {lista.map((m) => (
        <div key={m.id} className="card" style={{ display: "flex", gap: 12 }}>
          <button onClick={() => { if (edita) { setAlvo(m.id); arq.current?.click(); } }} disabled={!edita} aria-label={`Foto de ${m.nome}`}
            style={{ width: 84, height: 84, padding: 0, flex: "none", overflow: "hidden", display: "flex", alignItems: "center", justifyContent: "center" }}>
            {m.foto ? <img src={m.foto} alt="" style={{ width: "100%", height: "100%", objectFit: "cover" }} /> : <span className="meta" style={{ fontSize: 12 }}>{edita ? "📷 tirar foto" : "sem foto"}</span>}
          </button>
          <div style={{ flex: 1, minWidth: 0 }}>
            <b>{m.nome}</b>
            <div className={m.saldo <= 0 ? "ruim" : "meta"}>{m.saldo} {m.un} · {m.local || "local a definir"}</div>
            {m.contado && <div className="meta">{m.contado}</div>}
            {edita && (
              <>
                {/* Quantidade numa linha e os dois botões embaixo, inteiros no celular (rev. 64) */}
                <div style={{ display: "flex", gap: 6, marginTop: 6, flexWrap: "wrap" }}>
                  <input aria-label="Quantidade" placeholder="Quantidade" type="number" min={0} inputMode="decimal" value={mov[m.id] ?? ""} onChange={(e) => setMov({ ...mov, [m.id]: +e.target.value })} style={{ flex: "1 1 100%", minWidth: 0, minHeight: 48 }} />
                  <button style={{ flex: 1, minWidth: 0, minHeight: 48, padding: "0 6px" }} onClick={() => movimentar(m, "entrada")}>Entrada</button>
                  <button style={{ flex: 1, minWidth: 0, minHeight: 48, padding: "0 6px" }} onClick={() => movimentar(m, "saida")}>Saída</button>
                </div>
                <input aria-label="Local" defaultValue={m.local} placeholder="Local no galpão" onBlur={(e) => e.target.value !== m.local && salvar(m, { local: e.target.value })} style={{ marginTop: 6, minHeight: 48 }} />
              </>
            )}
          </div>
        </div>
      ))}
      {edita && (
        <form className="card" onSubmit={criar}>
          <h3 style={{ marginTop: 0 }}>Novo material</h3>
          <label htmlFor="nn">Nome</label><input id="nn" required value={novo.nome} onChange={(e) => setNovo({ ...novo, nome: e.target.value })} />
          <div style={{ display: "flex", gap: 8 }}>
            <div style={{ flex: 1 }}><label htmlFor="nu">Unidade</label><input id="nu" value={novo.un} onChange={(e) => setNovo({ ...novo, un: e.target.value })} /></div>
            <div style={{ flex: 1 }}><label htmlFor="ns">Saldo</label><input id="ns" type="number" value={novo.saldo} onChange={(e) => setNovo({ ...novo, saldo: +e.target.value })} /></div>
          </div>
          <label htmlFor="nl">Local no galpão</label><input id="nl" value={novo.local} onChange={(e) => setNovo({ ...novo, local: e.target.value })} />
          <button className="pri" type="submit" style={{ width: "100%", marginTop: 10 }}>Cadastrar material</button>
        </form>
      )}
    </>
  );
}
