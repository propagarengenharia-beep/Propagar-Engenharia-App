"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { criarClienteNavegador } from "@/lib/supabase/client";
import Mic from "../../solicitacoes/nova/Mic";

export type ItemChk = {
  id: string; texto: string; criadoEm: string; autor: string; meu: boolean;
  feitoEm: string | null; feitoPor: string; feitoRdo: string | null;
};

// Checklist da obra dentro do RDO (pedido do usuário 16/12/2026).
// A pessoa escreve ou fala o que falta, a IA separa em itens, e cada RDO seguinte da mesma obra
// mostra o que ainda está pendente, até tudo ser concluído. Serve muito na finalização da obra.
// Também usado na Assistência técnica (assistId, sem RDO).
export default function Checklist({ obraId, assistId, rdoId, itens: inicial, pode, diretor }: {
  obraId?: string; assistId?: string; rdoId?: string; itens: ItemChk[]; pode: boolean; diretor: boolean;
}) {
  const sb = criarClienteNavegador();
  const router = useRouter();
  const [itens, setItens] = useState(inicial);
  useEffect(() => setItens(inicial), [inicial]);
  const [txt, setTxt] = useState("");
  const [previa, setPrevia] = useState<string[] | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const [editar, setEditar] = useState(false);
  const [msg, setMsg] = useState("");

  const pendentes = itens.filter((i) => !i.feitoEm);
  const nesteRdo = rdoId ? itens.filter((i) => i.feitoEm && i.feitoRdo === rdoId) : [];
  const antes = itens.filter((i) => i.feitoEm && !(rdoId && i.feitoRdo === rdoId));
  const total = itens.length, feitos = total - pendentes.length;
  const pct = total ? Math.round((feitos / total) * 100) : 0;

  async function marcar(i: ItemChk) {
    if (!pode || editar) return;
    const feito = !i.feitoEm;
    setItens((l) => l.map((x) => (x.id === i.id ? { ...x, feitoEm: feito ? new Date().toISOString() : null, feitoRdo: feito ? rdoId ?? null : null, feitoPor: feito ? "Você" : "" } : x)));
    const r = await sb.from("obra_checklist").update(feito ? { feito_em: new Date().toISOString(), feito_rdo: rdoId ?? null } : { feito_em: null }).eq("id", i.id);
    if (r.error) { setMsg("Não salvou: " + r.error.message); setItens(inicial); return; }
    router.refresh();
  }

  function separar(t: string) {
    return t.split(/\n|;|,|\.\s/).map((x) => x.replace(/^[\s\-–•*\d.)]+/, "").trim()).filter((x) => x.length > 1).map((x) => x[0].toUpperCase() + x.slice(1));
  }

  async function gerar(texto = txt) {
    if (!texto.trim()) return;
    setOcupado(true); setMsg("");
    let lista: string[] | null = null;
    try {
      const r = await fetch("/api/checklist-ia", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ texto }) });
      const j = (await r.json()) as { itens: string[] | null };
      lista = j.itens;
    } catch { /* sem internet ou erro: separa pelo texto */ }
    if (!lista || !lista.length) { lista = separar(texto); if (lista.length) setMsg("A IA não respondeu; separei pelo texto. Confira os itens."); }
    setPrevia(lista); setOcupado(false);
  }

  async function adicionar() {
    if (!previa?.length) return;
    setOcupado(true); setMsg("");
    const r = await sb.from("obra_checklist").insert(previa.map((texto) => (assistId ? { assist_id: assistId, texto } : { obra_id: obraId, texto, rdo_id: rdoId ?? null })));
    setOcupado(false);
    if (r.error) return setMsg("Não salvou: " + r.error.message);
    setPrevia(null); setTxt(""); router.refresh();
  }

  async function remover(i: ItemChk) {
    setItens((l) => l.filter((x) => x.id !== i.id));
    const r = await sb.from("obra_checklist").delete().eq("id", i.id);
    if (r.error) { setMsg("Não apagou: " + r.error.message); setItens(inicial); return; }
    router.refresh();
  }

  const quando = (d: string) => new Date(d).toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" }).replace(",", "");

  const linha = (i: ItemChk) => {
    const on = !!i.feitoEm;
    const podeApagar = editar && (i.meu || diretor);
    return (
      <div key={i.id} style={{ display: "flex", alignItems: "center", gap: 6 }}>
        <button type="button" className="ativ" role="checkbox" aria-checked={on} disabled={!pode || editar} onClick={() => marcar(i)} style={{ minHeight: 56 }}>
          <span className={"caixa" + (on ? " on" : "")} aria-hidden="true" style={{ width: 34, height: 34, fontSize: 20 }}>{on ? "✓" : ""}</span>
          <span style={{ flex: 1 }}>
            <span style={on ? { textDecoration: "line-through", color: "var(--mute)" } : undefined}>{i.texto}</span>
            {on && <span className="meta" style={{ display: "block", fontSize: 13 }}>Concluído por {i.feitoPor || "—"} · {quando(i.feitoEm!)}</span>}
          </span>
        </button>
        {podeApagar && <button type="button" aria-label={"Apagar " + i.texto} onClick={() => remover(i)} style={{ minWidth: 48, padding: 0, color: "var(--bad)", fontSize: 18 }}>✕</button>}
      </div>
    );
  };

  return (
    <div className="card">
      <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
        <h3 style={{ margin: 0, flex: 1 }}>{assistId ? "Checklist da assistência" : "Checklist da obra"}</h3>
        {pode && total > 0 && <button type="button" className="btn-mini" onClick={() => setEditar(!editar)}>{editar ? "Pronto" : "Editar"}</button>}
      </div>
      {total > 0 ? (
        <>
          <div className="meta" style={{ marginTop: 6 }}>{feitos} de {total} concluídos{pendentes.length ? ` · faltam ${pendentes.length}` : " · tudo pronto!"}</div>
          <div style={{ height: 10, borderRadius: 5, background: "var(--line)", margin: "6px 0 4px", overflow: "hidden" }}>
            <div style={{ width: pct + "%", height: "100%", background: "var(--ok)" }} />
          </div>
        </>
      ) : (
        <p className="meta" style={{ marginBottom: 0 }}>{assistId ? "Se precisar, faça uma lista do que tem para fazer nessa assistência e vá marcando o que ficou pronto." : "Lista do que falta fazer na obra. Ela passa de um relatório para o outro até tudo ficar pronto."}</p>
      )}
      {editar && <p className="meta">Toque no ✕ para apagar um item. {diretor ? "" : "Só dá para apagar os itens que você criou."}</p>}

      {pendentes.map(linha)}
      {nesteRdo.length > 0 && <>
        <div className="meta" style={{ fontWeight: 700, marginTop: 10 }}>Concluídos neste relatório ({nesteRdo.length})</div>
        {nesteRdo.map(linha)}
      </>}
      {antes.length > 0 && (
        <details style={{ marginTop: 10 }}>
          <summary className="btn-mini" style={{ listStyle: "none" }}>{rdoId ? "Concluídos antes" : "Concluídos"} ({antes.length})</summary>
          {antes.map(linha)}
        </details>
      )}

      {pode && !previa && (
        <div style={{ marginTop: 14 }}>
          <b>Adicionar ao checklist</b>
          <textarea aria-label="O que falta fazer" rows={4} value={txt} onChange={(e) => setTxt(e.target.value)} style={{ marginTop: 6 }}
            placeholder="Escreva ou fale tudo o que falta (ex.: trocar a tomada da sala, retocar a pintura do teto do banheiro, limpar o rejunte da cozinha)" />
          <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
            <Mic valor={txt} mudar={setTxt} rotulo="Falar o que falta" ao_terminar={(v) => gerar(v)} />
            <button type="button" className="pri" disabled={ocupado || !txt.trim()} onClick={() => gerar()} style={{ flex: 1 }}>{ocupado ? "Gerando…" : "Gerar checklist com IA"}</button>
          </div>
        </div>
      )}

      {previa && (
        <div style={{ marginTop: 14, padding: 12, border: "2px solid var(--acc)", borderRadius: 12 }}>
          <b>Confira os itens ({previa.length})</b>
          <p className="meta" style={{ margin: "4px 0 8px" }}>Toque no ✕ para tirar um item que veio errado.</p>
          {previa.map((t, k) => (
            <div key={k} style={{ display: "flex", alignItems: "center", gap: 8, borderBottom: "1px solid var(--line)", minHeight: 52 }}>
              <span style={{ flex: 1 }}>{t}</span>
              <button type="button" aria-label={"Tirar " + t} onClick={() => setPrevia(previa.filter((_, j) => j !== k))} style={{ minWidth: 48, padding: 0, fontSize: 18 }}>✕</button>
            </div>
          ))}
          <button type="button" className="pri" disabled={ocupado || !previa.length} onClick={adicionar} style={{ width: "100%", marginTop: 10 }}>
            {ocupado ? "Salvando…" : `Adicionar ${previa.length} ${previa.length === 1 ? "item" : "itens"} ao checklist`}
          </button>
          <button type="button" onClick={() => setPrevia(null)} style={{ width: "100%", marginTop: 8 }}>Voltar e mudar o texto</button>
        </div>
      )}
      {msg && <p className="meta" role="status">{msg}</p>}
    </div>
  );
}
