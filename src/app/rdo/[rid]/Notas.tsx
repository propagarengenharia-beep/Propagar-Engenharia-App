"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { criarClienteNavegador } from "@/lib/supabase/client";
import { avisar } from "@/lib/avisar";
import Mic from "../../solicitacoes/nova/Mic";

export type Nota = { id: string; tipo: "ocorrencia" | "comentario"; texto: string; em: string; autor: string; meu: boolean; resposta_a?: string | null };

const INFO = {
  ocorrencia: { titulo: "Ocorrências", dica: "Problema ou algo que deu errado (ex.: material errado, vazamento, atraso de fornecedor)", botao: "Adicionar ocorrência", mic: "Falar ocorrência", cor: "#d64933" },
  comentario: { titulo: "Comentários", dica: "Recado do dia a dia (ex.: combinado com o montador, aviso para a equipe)", botao: "Adicionar comentário", mic: "Falar comentário", cor: "#EBBE12" },
};

// Uma seção de Ocorrências ou de Comentários do RDO, como no Diário de Obra:
// cada item com autor, data e hora. Qualquer pessoa da equipe interna pode adicionar.
// "Responder" (pedido do usuário 22/12/2026): a resposta fica embaixo do item e avisa só quem escreveu o item.
export default function Notas({ rdoId, tipo, notas, pode, diretor }: { rdoId: string; tipo: Nota["tipo"]; notas: Nota[]; pode: boolean; diretor: boolean }) {
  const sb = criarClienteNavegador();
  const router = useRouter();
  const [txt, setTxt] = useState("");
  const [resp, setResp] = useState<{ pai: string; txt: string } | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const [msg, setMsg] = useState("");
  const [apagar, setApagar] = useState("");
  const i = INFO[tipo];
  const daSecao = notas.filter((n) => n.tipo === tipo);
  const ids = new Set(daSecao.map((n) => n.id));
  const principais = daSecao.filter((n) => !n.resposta_a || !ids.has(n.resposta_a));
  const respostas = (id: string) => daSecao.filter((n) => n.resposta_a === id);

  async function adicionar() {
    if (!txt.trim()) return;
    setOcupado(true); setMsg("");
    const r = await sb.from("rdo_notas").insert({ rdo_id: rdoId, tipo, texto: txt.trim() });
    setOcupado(false);
    if (r.error) return setMsg("Erro: " + r.error.message);
    setTxt(""); router.refresh();
  }
  async function responder() {
    if (!resp || !resp.txt.trim()) return;
    setOcupado(true); setMsg("");
    const r = await sb.from("rdo_notas").insert({ rdo_id: rdoId, tipo, texto: resp.txt.trim(), resposta_a: resp.pai }).select("id").single();
    setOcupado(false);
    if (r.error) return setMsg("Erro: " + r.error.message);
    avisar("nota", r.data.id);
    setResp(null); router.refresh();
  }
  async function remover(id: string) {
    if (apagar !== id) return setApagar(id);
    const r = await sb.from("rdo_notas").delete().eq("id", id);
    setApagar("");
    if (r.error) return setMsg("Erro: " + r.error.message);
    router.refresh();
  }
  const quando = (d: string) => new Date(d).toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo", day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" }).replace(",", "");

  const item = (n: Nota, filho: boolean) => (
    <div key={n.id} id={"n-" + n.id} style={{ borderLeft: `4px solid ${filho ? "var(--line)" : i.cor}`, padding: "4px 0 4px 10px", margin: filho ? "8px 0 0 14px" : "10px 0", scrollMarginTop: 80 }}>
      <div style={{ display: "flex", justifyContent: "space-between", gap: 8, alignItems: "baseline" }}>
        <b>{filho ? "↳ " : ""}{n.autor}</b><span className="meta" style={{ fontSize: 13, whiteSpace: "nowrap" }}>{quando(n.em)}</span>
      </div>
      <div style={{ whiteSpace: "pre-wrap", marginTop: 2 }}>{n.texto}</div>
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 6 }}>
        {pode && !filho && <button type="button" onClick={() => setResp(resp?.pai === n.id ? null : { pai: n.id, txt: "" })} className="btn-mini" style={{ minHeight: 42, fontSize: 14 }}>↩ Responder</button>}
        {(n.meu || diretor) && <button type="button" onClick={() => remover(n.id)} className="btn-mini" style={{ minHeight: 42, fontSize: 14, color: apagar === n.id ? "var(--bad)" : undefined }}>{apagar === n.id ? "Toque de novo para apagar" : "apagar"}</button>}
      </div>
      {!filho && respostas(n.id).map((x) => item(x, true))}
      {!filho && resp?.pai === n.id && (
        <div style={{ margin: "8px 0 0 14px" }}>
          <div className="meta" style={{ fontSize: 13 }}>Respondendo a <b>{n.autor}</b> (só {n.autor.split(" ")[0]} recebe o aviso)</div>
          <textarea aria-label={`Resposta para ${n.autor}`} rows={2} autoFocus value={resp.txt} onChange={(e) => setResp({ ...resp, txt: e.target.value })} placeholder="Escreva a resposta…" style={{ marginTop: 4 }} />
          <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
            <Mic valor={resp.txt} mudar={(v: string) => setResp({ ...resp, txt: v })} rotulo="Falar resposta" />
            <button type="button" className="pri" disabled={ocupado || !resp.txt.trim()} onClick={responder} style={{ flex: 1 }}>Enviar resposta</button>
            <button type="button" onClick={() => setResp(null)}>Cancelar</button>
          </div>
        </div>
      )}
    </div>
  );

  return (
    <div className="card">
      <h3 style={{ marginTop: 0 }}>{i.titulo} ({principais.length})</h3>
      {principais.map((n) => item(n, false))}
      {pode && (
        <>
          <textarea aria-label={i.titulo} rows={3} placeholder={i.dica} value={txt} onChange={(e) => setTxt(e.target.value)} style={{ marginTop: 8 }} />
          <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
            <Mic valor={txt} mudar={setTxt} rotulo={i.mic} />
            <button type="button" className="pri" disabled={ocupado || !txt.trim()} onClick={adicionar} style={{ flex: 1 }}>{i.botao}</button>
          </div>
        </>
      )}
      {msg && <p className="meta" role="status">{msg}</p>}
    </div>
  );
}
