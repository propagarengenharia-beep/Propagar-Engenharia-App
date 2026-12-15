"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { criarClienteNavegador } from "@/lib/supabase/client";
import Mic from "../../solicitacoes/nova/Mic";

export type Nota = { id: string; tipo: "ocorrencia" | "comentario"; texto: string; em: string; autor: string; meu: boolean };

const INFO = {
  ocorrencia: { titulo: "Ocorrências", dica: "Problema ou algo que deu errado (ex.: material errado, vazamento, atraso de fornecedor)", botao: "Adicionar ocorrência", mic: "Falar ocorrência", cor: "#d64933" },
  comentario: { titulo: "Comentários", dica: "Recado do dia a dia (ex.: combinado com o montador, aviso para a equipe)", botao: "Adicionar comentário", mic: "Falar comentário", cor: "#EBBE12" },
};

// Uma seção de Ocorrências ou de Comentários do RDO, como no Diário de Obra:
// cada item com autor, data e hora. Qualquer pessoa da equipe interna pode adicionar.
export default function Notas({ rdoId, tipo, notas, pode, diretor }: { rdoId: string; tipo: Nota["tipo"]; notas: Nota[]; pode: boolean; diretor: boolean }) {
  const sb = criarClienteNavegador();
  const router = useRouter();
  const [txt, setTxt] = useState("");
  const [ocupado, setOcupado] = useState(false);
  const [msg, setMsg] = useState("");
  const [apagar, setApagar] = useState("");
  const i = INFO[tipo];
  const lista = notas.filter((n) => n.tipo === tipo);

  async function adicionar() {
    if (!txt.trim()) return;
    setOcupado(true); setMsg("");
    const r = await sb.from("rdo_notas").insert({ rdo_id: rdoId, tipo, texto: txt.trim() });
    setOcupado(false);
    if (r.error) return setMsg("Erro: " + r.error.message);
    setTxt(""); router.refresh();
  }
  async function remover(id: string) {
    if (apagar !== id) return setApagar(id);
    const r = await sb.from("rdo_notas").delete().eq("id", id);
    setApagar("");
    if (r.error) return setMsg("Erro: " + r.error.message);
    router.refresh();
  }
  const quando = (d: string) => new Date(d).toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo", day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" }).replace(",", "");

  return (
    <div className="card">
      <h3 style={{ marginTop: 0 }}>{i.titulo} ({lista.length})</h3>
      {lista.map((n) => (
        <div key={n.id} style={{ borderLeft: `4px solid ${i.cor}`, padding: "4px 0 4px 10px", margin: "10px 0" }}>
          <div style={{ display: "flex", justifyContent: "space-between", gap: 8, alignItems: "baseline" }}>
            <b>{n.autor}</b><span className="meta" style={{ fontSize: 13, whiteSpace: "nowrap" }}>{quando(n.em)}</span>
          </div>
          <div style={{ whiteSpace: "pre-wrap", marginTop: 2 }}>{n.texto}</div>
          {(n.meu || diretor) && <button type="button" onClick={() => remover(n.id)} className="meta" style={{ border: 0, background: "none", padding: 0, minHeight: 0, marginTop: 4, fontSize: 12, color: apagar === n.id ? "var(--bad)" : undefined }}>{apagar === n.id ? "Toque de novo para apagar" : "apagar"}</button>}
        </div>
      ))}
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
