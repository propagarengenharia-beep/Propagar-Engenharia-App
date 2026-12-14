"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { criarClienteNavegador } from "@/lib/supabase/client";

type Ativ = { id: string; descricao: string; feita: boolean; conc?: { em: string; por_nome: string } };
type Item = { id: string; cod: string; descricao: string; pct: number; ativs: Ativ[] };

const dataBR = (d: string) => new Date(d + "T12:00").toLocaleDateString("pt-BR");

// Engenheiro e diretor marcam a atividade como concluída direto aqui. Toque de novo desfaz.
export default function Checklist({ obraId, itens, podeMarcar, vePct = true }: { obraId: string; itens: Item[]; podeMarcar: boolean; vePct?: boolean }) {
  const sb = criarClienteNavegador();
  const router = useRouter();
  const [ocupado, setOcupado] = useState<string | null>(null);
  const [erro, setErro] = useState("");

  async function alternar(a: Ativ) {
    if (!podeMarcar || ocupado) return;
    if (a.feita && !a.conc) { setErro("Essa atividade foi concluída em RDO aprovado."); return; }
    setOcupado(a.id); setErro("");
    const r = a.conc
      ? await sb.from("conclusoes").delete().eq("atividade_id", a.id)
      : await sb.from("conclusoes").insert({ atividade_id: a.id, obra_id: obraId });
    setOcupado(null);
    if (r.error) setErro("Não foi possível salvar: " + r.error.message); else router.refresh();
  }
  async function itemTodo(i: Item) {
    if (!podeMarcar || ocupado) return;
    const faltam = i.ativs.filter((a) => !a.feita);
    if (!faltam.length) return;
    setOcupado(i.id); setErro("");
    const r = await sb.from("conclusoes").insert(faltam.map((a) => ({ atividade_id: a.id, obra_id: obraId })));
    setOcupado(null);
    if (r.error) setErro("Não foi possível salvar: " + r.error.message); else router.refresh();
  }

  return (
    <>
      {erro && <p className="aviso">{erro}</p>}
      {itens.map((i) => {
        const nf = i.ativs.filter((a) => a.feita).length;
        return (
          <details key={i.id} className="card">
            <summary className="item-cab">
              <div style={{ flex: 1 }}>
                <b>{i.cod}. {i.descricao}</b>
                <div className="meta">{nf} de {i.ativs.length} atividades</div>
              </div>
              {vePct && <b>{Number(i.pct).toLocaleString("pt-BR")}%</b>}
            </summary>
            {vePct && <div className="bar"><i style={{ width: `${i.pct}%` }} /></div>}
            {i.ativs.map((a) => {
              const quem = a.conc ? `Ok de ${a.conc.por_nome || "engenheiro"} em ${dataBR(a.conc.em)}` : a.feita ? "Concluída em RDO aprovado" : "";
              const corpo = (
                <>
                  <span className={"caixa" + (a.feita ? " on" : "")} aria-hidden="true">{a.feita ? "✓" : ""}</span>
                  <span style={{ flex: 1, textAlign: "left" }}>
                    {a.descricao}
                    {quem && <><br /><span className="meta" style={{ fontSize: 12 }}>{quem}</span></>}
                  </span>
                </>
              );
              return podeMarcar ? (
                <button key={a.id} className="ativ" role="checkbox" aria-checked={a.feita} disabled={ocupado === a.id} onClick={() => alternar(a)}>{corpo}</button>
              ) : (
                <div key={a.id} className="ativ">{corpo}</div>
              );
            })}
            {podeMarcar && nf < i.ativs.length && (
              <button className="sec" disabled={ocupado === i.id} onClick={() => itemTodo(i)}>Marcar item todo como concluído</button>
            )}
          </details>
        );
      })}
    </>
  );
}
