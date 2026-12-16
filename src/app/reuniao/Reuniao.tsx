"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { criarClienteNavegador } from "@/lib/supabase/client";
import Mic from "../solicitacoes/nova/Mic";

type Nota = { id: string; texto: string; obra_id: string | null; urgente: boolean; autor: string; criado_em: string; tratado_em: string | null; reuniao_data: string | null; decisao: string | null };

// Próxima quinta-feira (hoje, se hoje for quinta), no horário de Brasília
function proximaQuinta() {
  const hoje = new Date(Date.now() - 3 * 3600e3);
  const d = new Date(Date.UTC(hoje.getUTCFullYear(), hoje.getUTCMonth(), hoje.getUTCDate()));
  d.setUTCDate(d.getUTCDate() + ((4 - d.getUTCDay() + 7) % 7));
  return d.toISOString().slice(0, 10);
}
const dBR = (s: string) => new Date(s + "T12:00:00").toLocaleDateString("pt-BR");
const dhBR = (s: string) => new Date(s).toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });

export default function Reuniao({ notas, obras }: { notas: Nota[]; obras: { id: string; nome: string }[] }) {
  const sb = criarClienteNavegador();
  const router = useRouter();
  const quinta = proximaQuinta();
  const [texto, setTexto] = useState("");
  const [obra, setObra] = useState("");
  const [urg, setUrg] = useState(false);
  const [erro, setErro] = useState("");
  const [ocupado, setOcupado] = useState(false);
  const [aberta, setAberta] = useState<string | null>(null);
  const [decisao, setDecisao] = useState("");
  const [ver, setVer] = useState<"pauta" | "historico">("pauta");
  const nomeObra = (id: string | null) => obras.find((o) => o.id === id)?.nome ?? (id ? id.replace(/^o/, "Obra ") : "");
  const pauta = notas.filter((n) => !n.tratado_em).sort((a, b) => Number(b.urgente) - Number(a.urgente) || a.criado_em.localeCompare(b.criado_em));
  const tratadas = notas.filter((n) => n.tratado_em).sort((a, b) => (b.tratado_em ?? "").localeCompare(a.tratado_em ?? ""));
  const porReuniao = new Map<string, Nota[]>();
  for (const n of tratadas) { const k = n.reuniao_data ?? ""; porReuniao.set(k, [...(porReuniao.get(k) ?? []), n]); }

  async function adicionar() {
    if (!texto.trim()) return setErro("Escreva a nota.");
    setOcupado(true); setErro("");
    const r = await sb.from("reuniao_notas").insert({ texto: texto.trim(), obra_id: obra || null, urgente: urg });
    setOcupado(false);
    if (r.error) return setErro("Erro: " + r.error.message);
    setTexto(""); setObra(""); setUrg(false); router.refresh();
  }
  async function tratar(n: Nota) {
    setOcupado(true);
    const { data: { user } } = await sb.auth.getUser();
    const r = await sb.from("reuniao_notas").update({ tratado_em: new Date().toISOString(), tratado_por: user?.id, reuniao_data: quinta, decisao: decisao.trim() }).eq("id", n.id);
    setOcupado(false);
    if (r.error) return setErro("Erro: " + r.error.message);
    setAberta(null); setDecisao(""); router.refresh();
  }
  async function reabrir(n: Nota) {
    await sb.from("reuniao_notas").update({ tratado_em: null, tratado_por: null, reuniao_data: null }).eq("id", n.id);
    router.refresh();
  }
  async function urgente(n: Nota) {
    await sb.from("reuniao_notas").update({ urgente: !n.urgente }).eq("id", n.id);
    router.refresh();
  }

  return (
    <>
      <div className="card">
        <label htmlFor="nt" style={{ marginTop: 0 }}>Nova nota para a pauta</label>
        <Mic valor={texto} mudar={setTexto} rotulo="Falar a nota" />
        <textarea id="nt" rows={3} value={texto} onChange={(e) => setTexto(e.target.value)} placeholder="Ex.: cliente da 248 pediu orçamento de marcenaria extra" />
        <div style={{ display: "flex", gap: 8, marginTop: 8, alignItems: "center" }}>
          <select aria-label="Obra (opcional)" value={obra} onChange={(e) => setObra(e.target.value)} style={{ flex: 1 }}>
            <option value="">Geral (sem obra)</option>
            {obras.map((o) => <option key={o.id} value={o.id}>{o.nome}</option>)}
          </select>
          <label style={{ margin: 0, display: "flex", gap: 6, alignItems: "center", fontWeight: 600 }}>
            <input type="checkbox" checked={urg} onChange={(e) => setUrg(e.target.checked)} style={{ width: 22, minHeight: 22 }} /> Urgente
          </label>
        </div>
        {erro && <p className="erro" role="alert">{erro}</p>}
        <button className="acc" disabled={ocupado} onClick={adicionar} style={{ width: "100%", marginTop: 10, fontWeight: 700 }}>Adicionar à pauta</button>
      </div>

      <div className="abas">
        <a href="#" className={ver === "pauta" ? "on" : ""} onClick={(e) => { e.preventDefault(); setVer("pauta"); }}>Pauta de {dBR(quinta)} ({pauta.length})</a>
        <a href="#" className={ver === "historico" ? "on" : ""} onClick={(e) => { e.preventDefault(); setVer("historico"); }}>Tratadas ({tratadas.length})</a>
      </div>

      {ver === "pauta" && (
        <>
          {!pauta.length && <p className="meta">Pauta vazia. As notas que ninguém tratou passam para a próxima quinta.</p>}
          {pauta.map((n, k) => (
            <div key={n.id} className="card" style={{ borderLeft: `5px solid ${n.urgente ? "var(--bad)" : "var(--acc)"}` }}>
              <div style={{ display: "flex", gap: 8 }}>
                <b>{k + 1}.</b>
                <div style={{ flex: 1 }}>
                  <div style={{ whiteSpace: "pre-wrap" }}>{n.texto}</div>
                  <div className="meta">{n.obra_id ? nomeObra(n.obra_id) + " · " : ""}{n.autor} · {dhBR(n.criado_em)}{n.urgente ? " · URGENTE" : ""}</div>
                </div>
              </div>
              {aberta === n.id ? (
                <>
                  <label htmlFor={"dc" + n.id}>O que ficou decidido (opcional)</label>
                  <textarea id={"dc" + n.id} rows={2} value={decisao} onChange={(e) => setDecisao(e.target.value)} />
                  <Mic valor={decisao} mudar={setDecisao} rotulo="Falar a decisão" />
                  <div style={{ display: "flex", gap: 8, marginTop: 8 }}>
                    <button onClick={() => setAberta(null)} style={{ flex: 1 }}>Cancelar</button>
                    <button disabled={ocupado} onClick={() => tratar(n)} style={{ flex: 2, background: "var(--ok)", borderColor: "var(--ok)", color: "#000" }}>Marcar como tratado</button>
                  </div>
                </>
              ) : (
                <div style={{ display: "flex", gap: 8, marginTop: 8 }}>
                  <button onClick={() => urgente(n)} style={{ flex: 1 }}>{n.urgente ? "Tirar urgente" : "Urgente"}</button>
                  <button onClick={() => { setAberta(n.id); setDecisao(""); }} style={{ flex: 2, background: "var(--ok)", borderColor: "var(--ok)", color: "#000" }}>Tratado</button>
                </div>
              )}
            </div>
          ))}
        </>
      )}

      {ver === "historico" && (
        <>
          {!tratadas.length && <p className="meta">Nada tratado ainda.</p>}
          {[...porReuniao].map(([data, lista]) => (
            <div key={data} className="card">
              <h3 style={{ marginTop: 0 }}>Reunião de {data ? dBR(data) : "?"}</h3>
              {lista.map((n) => (
                <div key={n.id} style={{ borderTop: "1px solid var(--line)", padding: "8px 0" }}>
                  <div style={{ whiteSpace: "pre-wrap" }}>{n.texto}</div>
                  {n.decisao && <div style={{ marginTop: 4 }}><b>Decisão:</b> {n.decisao}</div>}
                  <div className="meta">{n.obra_id ? nomeObra(n.obra_id) + " · " : ""}{n.autor} <button onClick={() => reabrir(n)} className="btn-mini" style={{ marginLeft: 6, marginTop: 4 }}>voltar para a pauta</button></div>
                </div>
              ))}
            </div>
          ))}
        </>
      )}
    </>
  );
}
