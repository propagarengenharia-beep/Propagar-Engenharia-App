"use client";
import { avisar } from "@/lib/avisar";
import { useEffect, useRef, useState } from "react";
import { EVENTO, blobDoItem, enfileirar, listarFila, processarFila, tipoDoItem } from "@/lib/fila";
import { extensaoVideo, problemaVideo } from "@/lib/foto";
import { useRouter } from "next/navigation";
import { rdoSt } from "@/lib/rdoStatus";
import { criarClienteNavegador } from "@/lib/supabase/client";
import Visualizador from "@/lib/Visualizador";
import ProximoDiario from "./ProximoDiario";

type Mao = { funcao: string; qtd: number };
type Props = {
  rdo: { id: string; obra_id: string; status: string; clima: { manha?: string; tarde?: string; praticavel?: boolean }; mao: Mao[]; ocorrencias: string };
  fotos: { id: string; url: string; legenda: string; video?: boolean }[];
  grupos: { id: string; titulo: string; ativs: { id: string; descricao: string }[] }[];
  marcadas: string[];
  podeEditar: boolean;
  podeAprovar: boolean;
  uid?: string;
  notas?: React.ReactNode; // seções de Ocorrências e Comentários (vêm prontas da página)
};
const CLIMA = ["Ensolarado", "Nublado", "Chuvoso"];
const FUNCOES = ["Engenheiro", "Mestre de obras", "Pedreiro", "Ajudante", "Servente", "Eletricista", "Encanador", "Pintor", "Gesseiro", "Marceneiro", "Marmorista", "Serralheiro", "Vidraceiro",
  "Técnico de ar-condicionado", "Técnico de automação", "Instalador de cortina", "Instalador de papel de parede", "Instalador de molduras/vinílico/rodapé", "Limpeza"]; // 18/12: +5 funções (pedido do usuário)

// Reduz a foto no celular antes de enviar (máx. 1600 px, JPEG).
async function comprimir(f: File): Promise<Blob> {
  const img = await createImageBitmap(f);
  const k = Math.min(1, 1600 / Math.max(img.width, img.height));
  const c = document.createElement("canvas");
  c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
  c.getContext("2d")!.drawImage(img, 0, 0, c.width, c.height);
  return await new Promise((ok) => c.toBlob((b) => ok(b!), "image/jpeg", 0.75));
}

const Cam = () => (
  <svg width="30" height="30" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M4 7h3l2-3h6l2 3h3a1 1 0 0 1 1 1v11a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V8a1 1 0 0 1 1-1z" /><circle cx="12" cy="13" r="4" />
  </svg>
);

export default function FormRdo({ rdo, fotos, grupos, marcadas, podeEditar, podeAprovar, notas, uid = "" }: Props) {
  const sb = criarClienteNavegador();
  const router = useRouter();
  // Se a tela abriu pelo endereço "novo-rdo", troca para o endereço do próprio RDO:
  // assim atualizar a página não cria outro rascunho.
  useEffect(() => {
    if (!location.pathname.startsWith("/rdo/")) router.replace(`/rdo/${rdo.id}`);
  }, [rdo.id, router]);
  const arq = useRef<HTMLInputElement>(null);
  const gal = useRef<HTMLInputElement>(null);
  const [clima, setClima] = useState({ manha: rdo.clima.manha ?? "Ensolarado", tarde: rdo.clima.tarde ?? "Ensolarado", praticavel: rdo.clima.praticavel ?? true });
  const [mao, setMao] = useState<Mao[]>(rdo.mao);
  const [sel, setSel] = useState(new Set(marcadas));
  const [busca, setBusca] = useState("");
  const [msg, setMsg] = useState("");
  const [ocupado, setOcupado] = useState(false);
  const [salvou, setSalvou] = useState(0); // a cada salvar/mudar status: procura o próximo diário aberto
  const edita = podeEditar && (rdo.status !== "aprovado");

  // Fotos guardadas no celular que ainda não subiram (sem sinal)
  const [vis, setVis] = useState<number | null>(null); // foto aberta em tela cheia
  const [pend, setPend] = useState<{ id: string; url: string; video: boolean }[]>([]);
  useEffect(() => {
    let urls: string[] = [];
    let antes = -1;
    const ler = async () => {
      const l = (await listarFila().catch(() => [])).filter((i) => i.acao.tipo === "rdo" && i.acao.rdo_id === rdo.id);
      if (antes > l.length) router.refresh(); // terminou de subir: mostra a versão salva
      antes = l.length;
      urls.forEach((u) => URL.revokeObjectURL(u));
      const novos = l.map((i) => ({ id: i.id, url: URL.createObjectURL(blobDoItem(i)), video: tipoDoItem(i).startsWith("video/") }));
      urls = novos.map((x) => x.url); setPend(novos);
    };
    ler();
    window.addEventListener(EVENTO, ler);
    return () => { window.removeEventListener(EVENTO, ler); urls.forEach((u) => URL.revokeObjectURL(u)); };
  }, [rdo.id, router]);

  useEffect(() => {
    const perdido = () => setMsg("Um vídeo ou foto não chegou inteiro ao app e não foi enviado. Escolha de novo na Galeria.");
    window.addEventListener("fila-perdido", perdido);
    return () => window.removeEventListener("fila-perdido", perdido);
  }, []);
  async function enviarFotos(lista: FileList | null) {
    if (!lista?.length) return;
    setOcupado(true); setMsg(`Guardando ${lista.length} arquivo(s)…`);
    const recusados: string[] = [];
    try {
      for (const f of Array.from(lista)) {
        const id = crypto.randomUUID();
        if (f.type.startsWith("video/")) {
          const p = await problemaVideo(f);
          if (p) { recusados.push(p); continue; }
          await enfileirar({ path: `rdo/${rdo.id}/${id}.${extensaoVideo(f)}`, blob: f, acao: { tipo: "rdo", rdo_id: rdo.id } });
        } else {
          const blob = await comprimir(f).catch(() => f); // se não der para reduzir, envia o original
          await enfileirar({ path: `rdo/${rdo.id}/${id}.jpg`, blob, acao: { tipo: "rdo", rdo_id: rdo.id } });
        }
      }
    } catch (e) { setOcupado(false); return setMsg("Não consegui guardar o arquivo: " + (e as Error).message); }
    if (arq.current) arq.current.value = "";
    if (gal.current) gal.current.value = "";
    setOcupado(false);
    const aviso = recusados.length ? ` Não enviado: ${recusados.join(" ")}` : "";
    setMsg("Enviando em segundo plano. Pode continuar o relatório; as fotos e vídeos aparecem aqui quando terminarem." + aviso);
    processarFila(sb).catch(() => {}); // sobe sem travar a tela; sem sinal, fica guardado no celular
  }
  async function salvar(status?: string) {
    setOcupado(true); setMsg("");
    const r = await sb.from("rdos").update({ clima, mao_de_obra: mao.filter((m) => m.qtd > 0), ...(status ? { status } : {}) }).eq("id", rdo.id);
    if (r.error) { setOcupado(false); return setMsg("Erro: " + r.error.message); }
    if (edita) {
      await sb.from("rdo_atividades").delete().eq("rdo_id", rdo.id);
      if (sel.size) await sb.from("rdo_atividades").insert([...sel].map((a) => ({ rdo_id: rdo.id, atividade_id: a })));
    }
    setOcupado(false);
    if (status === "enviado") avisar("rdo_enviado", rdo.id);
    if (status === "aprovado") avisar("rdo_aprovado", rdo.id);
    setMsg(status === "enviado" ? "Marcado como Revisar." : status === "aprovado" ? "RDO aprovado. O avanço da obra foi atualizado." : status === "rascunho" ? "Voltou para Preenchendo." : "Salvo.");
    setSalvou((n) => n + 1);
    router.refresh();
  }
  // Bolinhas de status, como no Diário de Obra: 1º Preenchendo · 2º Revisar · 3º Aprovado (só diretoria)
  async function mudarStatus(st: string) {
    if (st === rdo.status || ocupado) return;
    if (edita) return salvar(st);
    setOcupado(true); setMsg("");
    const r = await sb.from("rdos").update({ status: st }).eq("id", rdo.id);
    setOcupado(false);
    if (r.error) return setMsg("Erro: " + r.error.message);
    if (st === "enviado") avisar("rdo_enviado", rdo.id);
    setMsg(st === "rascunho" ? "Voltou para Preenchendo." : st === "enviado" ? "Marcado como Revisar." : "Salvo.");
    setSalvou((n) => n + 1);
    router.refresh();
  }
  // Quem pode tocar em cada bolinha
  const podeStatus = (st: string) =>
    st === "aprovado" ? podeAprovar : rdo.status === "aprovado" ? podeAprovar : podeEditar;
  const alterna = (id: string) => { const s = new Set(sel); if (s.has(id)) s.delete(id); else s.add(id); setSel(s); };

  return (
    <>
      {vis !== null && <Visualizador midias={fotos.map((f) => ({ tipo: f.video ? "video" : "foto", url: f.url }))} inicial={vis} fechar={() => setVis(null)} />}
      <div className="card">
        <h3 style={{ marginTop: 0 }}>Fotos e vídeos ({fotos.length + pend.length})</h3>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(3,1fr)", gap: 6 }}>
          {fotos.map((f, k) => f.video
            ? <video key={f.id} src={f.url} controls playsInline preload="metadata" style={{ width: "100%", aspectRatio: "1", objectFit: "cover", borderRadius: 8, background: "#000" }} />
            : <button key={f.id} type="button" onClick={() => setVis(k)} aria-label={`Abrir foto ${k + 1} em tela cheia`} style={{ padding: 0, border: 0, minHeight: 0, background: "none", borderRadius: 8, overflow: "hidden" }}><img src={f.url} alt="Foto do RDO" style={{ width: "100%", aspectRatio: "1", objectFit: "cover", borderRadius: 8, display: "block" }} /></button>)}
          {pend.map((f) => (
            <div key={f.id} style={{ position: "relative" }}>
              {f.video
                ? <video src={f.url} muted playsInline preload="metadata" style={{ width: "100%", aspectRatio: "1", objectFit: "cover", borderRadius: 8, opacity: 0.6, background: "#000" }} />
                : <img src={f.url} alt="Foto aguardando envio" style={{ width: "100%", aspectRatio: "1", objectFit: "cover", borderRadius: 8, opacity: 0.6 }} />}
              <span style={{ position: "absolute", left: 4, bottom: 4, right: 4, background: "rgba(0,0,0,.7)", color: "#fff", fontSize: 11, borderRadius: 6, padding: "2px 4px", textAlign: "center" }}>no celular · aguardando sinal</span>
            </div>
          ))}
        </div>
        {edita && (
          <>
            <input ref={arq} type="file" accept="image/*" capture="environment" multiple hidden onChange={(e) => enviarFotos(e.target.files)} />
            <input ref={gal} type="file" accept="image/*,video/*" multiple hidden onChange={(e) => enviarFotos(e.target.files)} />
            <div style={{ display: "flex", gap: 8, marginTop: 10 }}>
              <button className="acc" disabled={ocupado} onClick={() => arq.current?.click()} style={{ flex: 1, minHeight: 64, display: "flex", gap: 10, alignItems: "center", justifyContent: "center", fontSize: 17 }}>
                <Cam /> Tirar foto
              </button>
              <button disabled={ocupado} onClick={() => gal.current?.click()} style={{ flex: 1, minHeight: 64, display: "flex", gap: 10, alignItems: "center", justifyContent: "center", fontSize: 17 }}>
                <svg width="28" height="28" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="3" width="18" height="18" rx="2" /><circle cx="9" cy="9" r="2" /><path d="M21 15l-5-5L5 21" /></svg>
                Galeria (fotos e vídeos)
              </button>
            </div>
          </>
        )}
      </div>

      <div className="card">
        <h3 style={{ marginTop: 0 }}>Clima</h3>
        <div style={{ display: "flex", gap: 8 }}>
          {(["manha", "tarde"] as const).map((p) => (
            <div key={p} style={{ flex: 1 }}>
              <label htmlFor={p}>{p === "manha" ? "Manhã" : "Tarde"}</label>
              <select id={p} disabled={!edita} value={clima[p]} onChange={(e) => setClima({ ...clima, [p]: e.target.value })}>{CLIMA.map((c) => <option key={c}>{c}</option>)}</select>
            </div>
          ))}
        </div>
        <label style={{ display: "flex", gap: 8, alignItems: "center", fontWeight: 500 }}>
          <input type="checkbox" disabled={!edita} style={{ width: 22, minHeight: 22 }} checked={clima.praticavel} onChange={(e) => setClima({ ...clima, praticavel: e.target.checked })} /> Dia praticável
        </label>
      </div>

      <div className="card">
        <h3 style={{ marginTop: 0 }}>Equipe</h3>
        {mao.length === 0 && <p className="meta">Ninguém lançado.</p>}
        {mao.map((m, k) => (
          <div key={k} style={{ display: "flex", gap: 8, marginBottom: 8, alignItems: "center" }}>
            <select aria-label="Função" disabled={!edita} value={m.funcao} onChange={(e) => setMao(mao.map((x, j) => j === k ? { ...x, funcao: e.target.value } : x))} style={{ flex: 1, minWidth: 0, minHeight: 48 }}>
              {[m.funcao, ...FUNCOES.filter((f) => f !== m.funcao)].map((f) => <option key={f}>{f}</option>)}
            </select>
            <input aria-label="Quantidade" disabled={!edita} type="number" min={0} inputMode="numeric" value={m.qtd} onChange={(e) => setMao(mao.map((x, j) => j === k ? { ...x, qtd: +e.target.value } : x))} style={{ width: 70, minHeight: 48 }} />
            {edita && <button type="button" aria-label={"Excluir " + m.funcao} onClick={() => setMao(mao.filter((_, j) => j !== k))} style={{ minWidth: 48, padding: 0, fontSize: 20, color: "var(--bad)", borderColor: "var(--bad)" }}>✕</button>}
          </div>
        ))}
        {edita && <button onClick={() => setMao([...mao, { funcao: "Pedreiro", qtd: 1 }])} style={{ width: "100%" }}>+ Função</button>}
        {edita && mao.length > 0 && <p className="meta" style={{ margin: "6px 0 0" }}>Lançou errado? Toque no ✕ vermelho e depois em Salvar.</p>}
      </div>

      <div className="card">
        <h3 style={{ marginTop: 0 }}>Atividades concluídas hoje</h3>
        <p className="meta" style={{ marginTop: 0 }}>Marque o que foi finalizado. As já concluídas antes não aparecem. Só contam no avanço depois que o RDO for aprovado.</p>
        {edita && <input placeholder="Buscar atividade" value={busca} onChange={(e) => setBusca(e.target.value)} style={{ marginBottom: 8 }} />}
        {grupos.map((g) => {
          const l = g.ativs.filter((a) => (edita || sel.has(a.id)) && a.descricao.toLowerCase().includes(busca.toLowerCase()));
          if (!l.length) return null;
          return (
            <div key={g.id} style={{ marginBottom: 8 }}>
              <b style={{ fontSize: 14 }}>{g.titulo}</b>
              {l.map((a) => (
                <button key={a.id} className="ativ" role="checkbox" aria-checked={sel.has(a.id)} disabled={!edita} onClick={() => alterna(a.id)}>
                  <span className={"caixa" + (sel.has(a.id) ? " on" : "")} aria-hidden="true">{sel.has(a.id) ? "✓" : ""}</span>
                  <span style={{ flex: 1 }}>{a.descricao}</span>
                </button>
              ))}
            </div>
          );
        })}
      </div>

      {notas}

      {msg && <p className="meta" role="status">{msg}</p>}
      {edita && <button disabled={ocupado} onClick={() => salvar()} style={{ width: "100%" }}>Salvar</button>}
      <div className="card" style={{ marginTop: 10 }}>
        <h3 style={{ marginTop: 0, display: "flex", alignItems: "center", gap: 8 }}>
          <span style={{ width: 14, height: 14, borderRadius: 999, background: rdoSt(rdo.status).cor }} />{rdoSt(rdo.status).nome}
        </h3>
        <div role="radiogroup" aria-label="Status do relatório" style={{ display: "flex", flexDirection: "column", gap: 8 }}>
          {(["rascunho", "enviado", "aprovado"] as const).map((st, k) => {
            const on = rdo.status === st;
            const pode = podeStatus(st);
            return (
              <button key={st} type="button" role="radio" aria-checked={on} disabled={ocupado || (!on && !pode)} onClick={() => mudarStatus(st)}
                style={{ display: "flex", alignItems: "center", gap: 12, textAlign: "left", padding: "12px 14px", borderRadius: 12, fontWeight: on ? 700 : 500,
                  border: "2px solid " + (on ? rdoSt(st).cor : "var(--line)"), background: on ? rdoSt(st).cor + "22" : "transparent", opacity: !on && !pode ? 0.5 : 1 }}>
                <span aria-hidden="true" style={{ width: 22, height: 22, borderRadius: 999, flex: "none", border: "2px solid " + rdoSt(st).cor, display: "flex", alignItems: "center", justifyContent: "center" }}>
                  {on && <span style={{ width: 12, height: 12, borderRadius: 999, background: rdoSt(st).cor }} />}
                </span>
                <span style={{ flex: 1 }}>{k + 1}º {rdoSt(st).nome}{st === "aprovado" ? "" : " relatório"}</span>
                {st === "aprovado" && !podeAprovar && <span className="meta" style={{ fontSize: 12 }}>só diretoria</span>}
              </button>
            );
          })}
        </div>
      </div>
      <ProximoDiario atual={rdo.id} uid={uid} diretoria={podeAprovar} vez={salvou} />
    </>
  );
}
