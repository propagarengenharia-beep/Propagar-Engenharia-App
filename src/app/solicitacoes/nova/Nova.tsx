"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { criarClienteNavegador } from "@/lib/supabase/client";
import { TIPO_NOME, hojeBR } from "@/lib/solic";
import Mic from "./Mic";
import { avisar } from "@/lib/avisar";
import { comprimir, problemaVideo } from "@/lib/foto";

type Mat = { id: string; nome: string; un: string; saldo: number };
type Linha = { material_id: string; nome: string; un: string; qtd: number; novo?: boolean };

export default function Nova({ tipo, obras, mats, obraInicial }: { tipo: "material" | "retirada" | "organizacao"; obras: { id: string; nome: string }[]; mats: Mat[]; obraInicial: string }) {
  const sb = criarClienteNavegador();
  const router = useRouter();
  const amanha = new Date(Date.now() - 3 * 3600e3 + 86400e3).toISOString().slice(0, 10);
  const [obra, setObra] = useState(obraInicial || obras[0]?.id || "");
  const [ate, setAte] = useState(tipo === "material" ? amanha : hojeBR());
  const [obs, setObs] = useState("");
  const [linhas, setLinhas] = useState<Linha[]>([]);
  const [busca, setBusca] = useState("");
  const [qtd, setQtd] = useState(1);
  const [erro, setErro] = useState("");
  const [ocupado, setOcupado] = useState(false);
  const [texto, setTexto] = useState("");
  const [gerando, setGerando] = useState(false);
  const [aviso, setAviso] = useState("");
  const [anexos, setAnexos] = useState<{ f: File; tipo: "foto" | "video"; url: string }[]>([]);
  const [pdfs, setPdfs] = useState<File[]>([]); // pedido em PDF (18/12/2026)
  const [subtipo, setSubtipo] = useState<"lixo" | "material">("lixo");
  function anexarPdf(files: FileList | null) {
    if (!files) return;
    const ok = Array.from(files).filter((f) => f.type === "application/pdf" || /\.pdf$/i.test(f.name));
    const grande = ok.find((f) => f.size > 20 * 1024 * 1024);
    if (grande) return setErro(`O PDF ${grande.name} passa de 20 MB.`);
    if (ok.length < files.length) setErro("Só dá para anexar arquivo PDF aqui.");
    setPdfs((l) => [...l, ...ok]);
  }
  const comMidia = tipo !== "material";
  async function anexar(files: FileList | null) {
    if (!files) return;
    const novos: typeof anexos = [];
    for (const f of Array.from(files)) {
      const tipoA = f.type.startsWith("video") ? "video" : "foto";
      if (tipoA === "video") { const p = await problemaVideo(f); if (p) { setErro(p); continue; } }
      novos.push({ f, tipo: tipoA, url: URL.createObjectURL(f) });
    }
    setAnexos([...anexos, ...novos]);
  }
  const achados = busca.length >= 2 ? mats.filter((m) => m.nome.toLowerCase().includes(busca.toLowerCase())).slice(0, 8) : [];

  function add(m: Mat | null) {
    if (m) setLinhas([...linhas.filter((l) => l.material_id !== m.id), { material_id: m.id, nome: m.nome, un: m.un, qtd }]);
    else setLinhas([...linhas, { material_id: "novo-" + crypto.randomUUID(), nome: busca.trim(), un: "un", qtd, novo: true }]);
    setBusca(""); setQtd(1);
  }
  // busca simples (reserva quando a IA não está disponível)
  function listaLocal(t: string) {
    const norm = (x: string) => x.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
    const ignora = ["sacos", "saco", "barras", "barra", "rolos", "rolo", "metros", "unidades", "pecas", "umas", "uns", "para", "mais"];
    return t.split(/[,;\n]+|\s+e\s+/).map((x) => x.trim()).filter(Boolean).map((x) => {
      const n = norm(x);
      const q = Math.max(1, Math.round(Number((n.match(/\d+(?:[.,]\d+)?/) || ["1"])[0].replace(",", ".")) || 1));
      const w = n.replace(/\d+(?:[.,]\d+)?/g, " ").split(/\W+/).filter((p) => p.length > 3 && !ignora.includes(p));
      const m = mats.find((e) => w.some((p) => norm(e.nome).includes(p.replace(/s$/, ""))));
      const nome = x.replace(/^\s*\d+(?:[.,]\d+)?\s*/, "").replace(/^(sacos?|barras?|rolos?|unidades?|m[²³23]?|kg)\s+(de\s+)?/i, "").trim();
      return m ? { id: m.id, nome: m.nome, un: m.un, q } : { id: null, nome: nome || x, un: "un", q };
    });
  }
  async function gerar(t?: string) {
    const pedido = (t ?? texto).trim();
    if (!pedido) return setAviso("Escreva ou fale o que precisa.");
    setGerando(true); setAviso("");
    let itens: { id: string | null; nome: string; un: string; q: number }[] | null = null;
    let obs = "";
    try {
      const r = await fetch("/api/lista-ia", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ texto: pedido }) });
      const j = await r.json();
      itens = Array.isArray(j.itens) && j.itens.length ? j.itens : null;
      if (!itens) obs = j.motivo === "sem_chave" ? " (IA ainda não ligada, usei a busca simples)" : " (IA indisponível agora, usei a busca simples)";
    } catch { obs = " (sem internet para a IA, usei a busca simples)"; }
    if (!itens) itens = listaLocal(pedido);
    const novas: Linha[] = [...linhas];
    for (const x of itens) {
      const m = x.id ? mats.find((e) => e.id === x.id) : mats.find((e) => e.nome.toLowerCase() === x.nome.toLowerCase());
      const l: Linha = m ? { material_id: m.id, nome: m.nome, un: m.un, qtd: x.q } : { material_id: "novo-" + crypto.randomUUID(), nome: x.nome, un: x.un, qtd: x.q, novo: true };
      const k = novas.findIndex((y) => (m ? y.material_id === m.id : y.novo && y.nome.toLowerCase() === l.nome.toLowerCase()));
      if (k >= 0) novas[k] = { ...novas[k], qtd: l.qtd }; else novas.push(l);
    }
    setLinhas(novas); setGerando(false);
    setAviso(itens.length ? `${itens.length} material(is) na lista. Confira e ajuste se precisar.${obs}` : "Não entendi os materiais. Tente: 10 sacos de cimento, 2 m³ de areia.");
  }
  async function enviar() {
    setErro("");
    if (!obra) return setErro("Escolha a obra.");
    if (tipo === "material" && !linhas.length) return setErro("Adicione pelo menos um material.");
    if (tipo === "organizacao" && !obs.trim()) return setErro("Escreva o que precisa ser feito.");
    if (tipo === "retirada" && !obs.trim()) return setErro("Escreva o que vai ser retirado.");
    setOcupado(true);
    // material fora do estoque entra no cadastro com saldo 0 ("a definir / comprar")
    const final: Linha[] = [];
    for (const l of linhas) {
      if (!l.novo) { final.push(l); continue; }
      const r = await sb.from("materiais").insert({ nome: l.nome, un: l.un, saldo: 0, local: "A definir (comprar)" }).select("id").single();
      if (r.error) { setOcupado(false); return setErro("Erro ao cadastrar " + l.nome + ": " + r.error.message); }
      final.push({ ...l, material_id: r.data.id });
    }
    const id = crypto.randomUUID();
    const enviados: { path: string; tipo: "foto" | "video" | "pdf"; nome?: string }[] = [];
    for (let k = 0; k < pdfs.length; k++) {
      const f = pdfs[k];
      setErro(`Enviando PDF ${k + 1} de ${pdfs.length}…`);
      const path = `solicitacoes/${id}/${crypto.randomUUID()}.pdf`;
      const up = await sb.storage.from("fotos").upload(path, f, { contentType: "application/pdf" });
      if (up.error) { setOcupado(false); return setErro("Erro ao enviar o PDF: " + up.error.message); }
      enviados.push({ path, tipo: "pdf", nome: f.name.slice(0, 120) });
    }
    for (let k = 0; k < anexos.length; k++) {
      const a = anexos[k];
      setErro(`Enviando ${a.tipo === "video" ? "vídeo" : "foto"} ${k + 1} de ${anexos.length}…`);
      const corpo = a.tipo === "foto" ? await comprimir(a.f) : a.f;
      const ext = a.tipo === "foto" ? "jpg" : (a.f.name.split(".").pop() || "mp4").toLowerCase().slice(0, 5);
      const path = `solicitacoes/${id}/${crypto.randomUUID()}.${ext}`;
      const up = await sb.storage.from("fotos").upload(path, corpo, { contentType: a.tipo === "foto" ? "image/jpeg" : a.f.type || "video/mp4" });
      if (up.error) { setOcupado(false); return setErro("Erro ao enviar " + (a.tipo === "video" ? "vídeo" : "foto") + ": " + up.error.message); }
      enviados.push({ path, tipo: a.tipo });
    }
    setErro("");
    const s = await sb.from("solicitacoes").insert({ id, tipo, obra_id: obra, precisa_ate: ate, obs, texto_original: texto, anexos: enviados, ...(tipo === "retirada" ? { subtipo } : {}) }).select("id").single();
    if (s.error) { setOcupado(false); return setErro("Erro: " + s.error.message); }
    if (final.length) {
      const it = await sb.from("solicitacao_itens").insert(final.map((l) => ({ solicitacao_id: s.data.id, material_id: l.material_id, qtd: l.qtd })));
      if (it.error) { setOcupado(false); return setErro("Erro nos itens: " + it.error.message); }
    }
    avisar("solicitacao", s.data.id);
    router.push(`/solicitacoes?d=${s.data.id}`);
    router.refresh();
  }

  return (
    <div className="card">
      <h2 style={{ marginTop: 0 }}>{TIPO_NOME[tipo]}</h2>
      <label htmlFor="o">Obra</label>
      <select id="o" value={obra} onChange={(e) => setObra(e.target.value)}>{obras.map((o) => <option key={o.id} value={o.id}>{o.nome}</option>)}</select>
      {tipo === "retirada" && (
        <>
          <label>O que vai ser retirado?</label>
          <div role="radiogroup" style={{ display: "flex", gap: 8 }}>
            {([["lixo", "Lixo / entulho", "Sacos, caçamba, sobras"], ["material", "Material", "Com pedido (PDF), se tiver"]] as const).map(([v, rot, sub]) => (
              <button key={v} type="button" role="radio" aria-checked={subtipo === v} onClick={() => setSubtipo(v)}
                style={{ flex: 1, minHeight: 64, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 2, padding: 8,
                  background: subtipo === v ? "var(--acc)" : "var(--card)", borderColor: subtipo === v ? "var(--acc)" : "var(--line)", color: subtipo === v ? "#000" : "inherit", borderWidth: 2 }}>
                <b style={{ fontSize: 16 }}>{subtipo === v ? "✓ " : ""}{rot}</b><span style={{ fontSize: 12, fontWeight: 400, opacity: 0.8 }}>{sub}</span>
              </button>
            ))}
          </div>
        </>
      )}
      <label htmlFor="a">{tipo === "material" ? "Precisa na obra até" : "Fazer até"}</label>
      <input id="a" type="date" value={ate} onChange={(e) => setAte(e.target.value)} />
      {tipo === "material" && (
        <>
          <div style={{ border: "2px solid #EBBE12", borderRadius: 12, padding: 12, margin: "14px 0" }}>
            <b>Fale ou escreva do seu jeito</b>
            <p className="meta" style={{ margin: "4px 0 8px" }}>Ex.: 10 sacos de cimento, 2 m³ de areia e uns 500 tijolos. A IA monta a lista e você só confere.</p>
            <Mic valor={texto} mudar={setTexto} rotulo="Falar a lista" grande ao_terminar={(v) => { if (v.trim()) gerar(v); }} />
            <textarea aria-label="Pedido em texto livre" rows={3} value={texto} onChange={(e) => setTexto(e.target.value)} placeholder="O que precisa? Escreva ou toque em Falar a lista" />
            <button type="button" disabled={gerando} onClick={() => gerar()} style={{ width: "100%", marginTop: 8, minHeight: 48, fontWeight: 700 }}>
              {gerando ? "Montando a lista…" : "Gerar lista com IA"}
            </button>
            {aviso && <p className="meta" aria-live="polite" style={{ margin: "6px 0 0" }}>{aviso}</p>}
          </div>
          <label htmlFor="b">Ou adicione um material</label>
          <div style={{ display: "flex", gap: 8 }}>
            <input id="b" placeholder="Digite o nome (ex.: cimento)" value={busca} onChange={(e) => setBusca(e.target.value)} style={{ flex: 1 }} />
            <input aria-label="Quantidade" type="number" min={1} inputMode="decimal" value={qtd} onChange={(e) => setQtd(+e.target.value)} style={{ width: 80 }} />
          </div>
          {achados.map((m) => (
            <button key={m.id} className="ativ" onClick={() => add(m)}>
              <span style={{ flex: 1 }}>{m.nome}</span><span className="meta">{m.saldo} {m.un} no estoque</span>
            </button>
          ))}
          {busca.trim().length >= 2 && !achados.some((m) => m.nome.toLowerCase() === busca.trim().toLowerCase()) && (
            <button className="ativ" onClick={() => add(null)}><span style={{ flex: 1 }}>+ “{busca.trim()}” (fora do estoque: a definir / comprar)</span></button>
          )}
          {linhas.length > 0 && (
            <ul style={{ paddingLeft: 20 }}>
              {linhas.map((l) => (
                <li key={l.material_id} style={{ marginBottom: 6 }}><input aria-label={"Quantidade de " + l.nome} type="number" min={1} inputMode="decimal" value={l.qtd} onChange={(e) => setLinhas(linhas.map((x) => (x === l ? { ...x, qtd: +e.target.value } : x)))} style={{ width: 76, display: "inline-block", minHeight: 44 }} /> {l.un} · {l.nome}{l.novo && <span className="meta"> (comprar)</span>} <button onClick={() => setLinhas(linhas.filter((x) => x !== l))} className="btn-mini">remover</button></li>
              ))}
            </ul>
          )}
        </>
      )}
      <label htmlFor="obs">{tipo === "organizacao" ? "O que precisa ser feito" : tipo === "retirada" ? "O que vai ser retirado (observações)" : "Observações"}</label>
      <Mic valor={obs} mudar={setObs} rotulo="Gravar e transcrever" grande={tipo !== "material"} />
      <textarea id="obs" rows={4} value={obs} onChange={(e) => setObs(e.target.value)} placeholder={tipo === "organizacao" ? "Ex.: trocar a caçamba e organizar o material na laje técnica" : tipo === "retirada" ? (subtipo === "lixo" ? "Ex.: retirar os sacos de entulho da varanda" : "Ex.: retirar as 3 portas e o vaso sanitário que sobraram, conforme o pedido em anexo") : "Ex.: entregar pela manhã"} />
      {comMidia && (
        <div style={{ marginTop: 12 }}>
          <b>{tipo === "organizacao" ? "Fotos e vídeos do que precisa ser feito" : "Fotos e vídeos do que vai sair"}</b>
          <p className="meta" style={{ margin: "2px 0 8px" }}>Mostre para a equipe o que precisa ser retirado ou organizado.</p>
          <div style={{ display: "flex", gap: 8 }}>
            <label className="card acc" style={{ flex: 1, margin: 0, textAlign: "center", fontWeight: 700, color: "#000", cursor: "pointer", display: "flex", flexDirection: "column", alignItems: "center", gap: 4 }}>
              <svg width="34" height="34" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M3 8a2 2 0 0 1 2-2h2l2-2h6l2 2h2a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" /><circle cx="12" cy="13" r="4" /></svg>
              Tirar foto
              <input type="file" accept="image/*" capture="environment" hidden onChange={(e) => { anexar(e.target.files); e.target.value = ""; }} />
            </label>
            <label className="card acc" style={{ flex: 1, margin: 0, textAlign: "center", fontWeight: 700, color: "#000", cursor: "pointer", display: "flex", flexDirection: "column", alignItems: "center", gap: 4 }}>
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
                  {a.tipo === "foto"
                    ? <img src={a.url} alt={"Foto " + (k + 1)} style={{ width: 110, height: 82, objectFit: "cover", borderRadius: 8 }} />
                    : <video src={a.url} muted playsInline style={{ width: 110, height: 82, objectFit: "cover", borderRadius: 8, background: "#000" }} />}
                  {a.tipo === "video" && <span style={{ position: "absolute", left: 6, bottom: 6, background: "#000a", color: "#fff", fontSize: 12, padding: "1px 6px", borderRadius: 6 }}>vídeo</span>}
                  <button type="button" aria-label="Remover anexo" onClick={() => setAnexos(anexos.filter((x) => x !== a))} style={{ position: "absolute", top: 2, right: 2, minHeight: 40, width: 40, padding: 0, borderRadius: 20, fontSize: 18, background: "rgba(0,0,0,.65)", color: "#fff", border: 0 }}>✕</button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
      <div style={{ marginTop: 14 }}>
        <b>Pedido em PDF (opcional)</b>
        <p className="meta" style={{ margin: "2px 0 8px" }}>Anexe o pedido do fornecedor ou a nota, se tiver.</p>
        <label className="btn-caixa" style={{ marginTop: 0, minHeight: 56 }}>
          <span aria-hidden style={{ fontSize: 22 }}>📄</span> Anexar pedido (PDF)
          <input type="file" accept="application/pdf,.pdf" multiple hidden onChange={(e) => { anexarPdf(e.target.files); e.target.value = ""; }} />
        </label>
        {pdfs.map((f, k) => (
          <div key={k} style={{ display: "flex", alignItems: "center", gap: 8, marginTop: 6, border: "1px solid var(--line)", borderRadius: 10, padding: "4px 4px 4px 12px" }}>
            <span style={{ flex: 1, minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>📄 {f.name}</span>
            <button type="button" aria-label={"Tirar " + f.name} onClick={() => setPdfs(pdfs.filter((_, j) => j !== k))} style={{ minWidth: 48, padding: 0, fontSize: 18 }}>✕</button>
          </div>
        ))}
      </div>
      {erro && <p className={erro.startsWith("Enviando") ? "meta" : "erro"} role="alert">{erro}</p>}
      <button disabled={ocupado} onClick={enviar} style={{ width: "100%", marginTop: 14, minHeight: 56, background: "#2e9e5b", borderColor: "#2e9e5b", color: "#000", fontWeight: 700 }}>
        {ocupado ? "Enviando…" : "Enviar para logística"}
      </button>
    </div>
  );
}
