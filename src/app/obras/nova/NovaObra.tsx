"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { criarClienteNavegador } from "@/lib/supabase/client";
import { ETAPAS_PADRAO } from "@/lib/modelo-obra";
import LerComIA, { type ResultadoIA } from "./LerComIA";

type Etapa = { desc: string; peso: number; ativs: string };

export default function NovaObra({ proximo, engenheiros, orc }: { proximo: number; engenheiros: string[]; orc?: { id: string; cliente: string; endereco: string } }) {
  const sb = criarClienteNavegador();
  const router = useRouter();
  const [numTxt, setNumTxt] = useState(String(proximo));
  const numero = Number(numTxt) || 0;
  const [cliente, setCliente] = useState(orc?.cliente ?? "");
  const [endereco, setEndereco] = useState(orc?.endereco ?? "");
  const [apto, setApto] = useState("");
  const [resp, setResp] = useState("");
  const [valor, setValor] = useState("");
  const [pasta, setPasta] = useState("");
  const [etapas, setEtapas] = useState<Etapa[]>(ETAPAS_PADRAO.map((e) => ({ desc: e.desc, peso: e.peso, ativs: e.ativs.join("\n") })));
  const [aberta, setAberta] = useState<number | null>(null);
  const [erro, setErro] = useState("");
  const [ocupado, setOcupado] = useState(false);
  const soma = Math.round(etapas.reduce((s, e) => s + (Number(e.peso) || 0), 0) * 10) / 10;
  const total = Number(valor.replace(/\./g, "").replace(",", ".")) || 0;
  const brl = (v: number) => v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
  const mudaEtapa = (k: number, p: Partial<Etapa>) => setEtapas(etapas.map((e, i) => (i === k ? { ...e, ...p } : e)));
  const [daIA, setDaIA] = useState(false);

  // Resultado da IA: troca as etapas e preenche o que estiver vazio (o que já foi digitado fica)
  function usarIA(r: ResultadoIA) {
    const lista = (r.etapas ?? []).filter((e) => e && String(e.desc ?? "").trim());
    if (lista.length) {
      const soma0 = lista.reduce((s, e) => s + (Number(e.peso) || 0), 0) || 1;
      const pesos = lista.map((e) => Math.round(((Number(e.peso) || 0) * 1000) / soma0) / 10);
      const dif = Math.round((100 - pesos.reduce((s, x) => s + x, 0)) * 10) / 10;
      const maior = pesos.indexOf(Math.max(...pesos));
      if (dif && maior >= 0) pesos[maior] = Math.round((pesos[maior] + dif) * 10) / 10;
      setEtapas(lista.map((e, i) => ({ desc: String(e.desc).trim().slice(0, 80), peso: pesos[i], ativs: (e.ativs ?? []).map((x) => String(x).trim().slice(0, 100)).filter(Boolean).join("\n") })));
      setAberta(null);
    }
    if (!cliente.trim() && r.cliente) setCliente(r.cliente);
    if (!endereco.trim() && r.endereco) setEndereco(r.endereco);
    if (!apto.trim() && r.apto) setApto(r.apto);
    if (!valor.trim() && r.valor_contrato) setValor(r.valor_contrato.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 }));
    setDaIA(true);
  }

  async function salvar() {
    setErro("");
    if (!numero || !cliente.trim()) return setErro("Preencha o número da obra e o cliente.");
    if (!total) return setErro("Preencha o valor do contrato.");
    if (Math.abs(soma - 100) > 0.5) return setErro(`Os pesos das etapas somam ${soma}%. Ajuste para 100%.`);
    setOcupado(true);
    const id = "o" + numero;
    const nome = `Obra ${numero} · ${cliente.trim()}`;
    const o = await sb.from("obras").insert({
      id, numero, nome, cliente: cliente.trim(), endereco: endereco.trim(), apto: apto.trim(),
      responsavel_nome: resp, dropbox_pasta: pasta.trim(), fonte_valores: daIA ? "Cadastrada no app (pesos lidos pela IA do contrato/orçamento)" : "Cadastrada no app (pesos padrão ajustáveis)",
    });
    if (o.error) { setOcupado(false); return setErro(o.error.code === "23505" ? `Já existe a obra ${numero}.` : "Erro: " + o.error.message); }
    const usadas = etapas.filter((e) => Number(e.peso) > 0);
    for (let k = 0; k < usadas.length; k++) {
      const e = usadas[k];
      const it = await sb.from("itens").insert({ obra_id: id, cod: String(k + 1), descricao: e.desc.trim() || `Etapa ${k + 1}`, ordem: k + 1 }).select("id").single();
      if (it.error) { setOcupado(false); return setErro("Erro na etapa " + e.desc + ": " + it.error.message); }
      const lista = e.ativs.split("\n").map((x) => x.trim()).filter(Boolean);
      const ativs = lista.length ? lista : [e.desc];
      const at = await sb.from("atividades").insert(ativs.map((d, j) => ({ item_id: it.data.id, obra_id: id, descricao: d, ordem: j + 1 }))).select("id");
      if (at.error || !at.data) { setOcupado(false); return setErro("Erro nas atividades de " + e.desc + ": " + at.error?.message); }
      // valor da etapa = peso × contrato, dividido igualmente entre as atividades
      const vEtapa = (total * Number(e.peso)) / 100;
      const cada = Math.round((vEtapa / at.data.length) * 100) / 100;
      const vals = at.data.map((a, j) => ({ atividade_id: a.id, valor: j === at.data.length - 1 ? Math.round((vEtapa - cada * (at.data.length - 1)) * 100) / 100 : cada }));
      const v = await sb.from("valores").insert(vals);
      if (v.error) { setOcupado(false); return setErro("Erro nos valores: " + v.error.message); }
    }
    // Orçamento fechado que virou obra: fica ligado (fotos e arquivos da visita aparecem na obra)
    if (orc) await sb.from("orcamentos").update({ obra_id: id }).eq("id", orc.id);
    router.push(`/obras/${id}?aba=itens`);
  }

  return (
    <>
      <LerComIA aoLer={usarIA} />
      <div className="card">
        <label htmlFor="n">Número da obra</label>
        <input id="n" type="text" inputMode="numeric" pattern="[0-9]*" autoComplete="off" value={numTxt} onChange={(e) => setNumTxt(e.target.value.replace(/\D/g, "").slice(0, 5))} />
        <label htmlFor="c">Cliente</label>
        <input id="c" value={cliente} onChange={(e) => setCliente(e.target.value)} placeholder="Ex.: Débora e Pedro" />
        <label htmlFor="e">Endereço</label>
        <input id="e" value={endereco} onChange={(e) => setEndereco(e.target.value)} placeholder="Ex.: SQSW 300, Bloco S, Sudoeste, Brasília/DF" />
        <label htmlFor="a">Apartamento / unidade</label>
        <input id="a" value={apto} onChange={(e) => setApto(e.target.value)} placeholder="Ex.: Apto 106" />
        <label htmlFor="r">Engenheiro responsável (recebe os avisos)</label>
        <select id="r" value={resp} onChange={(e) => setResp(e.target.value)}>
          <option value="">Escolha</option>
          {engenheiros.map((n) => <option key={n} value={n}>{n}</option>)}
        </select>
        <label htmlFor="v">Valor do contrato (R$)</label>
        <input id="v" inputMode="decimal" value={valor} onChange={(e) => setValor(e.target.value)} placeholder="Ex.: 250.000,00" />
        <label htmlFor="p">Pasta do contrato no Dropbox (opcional)</label>
        <input id="p" value={pasta} onChange={(e) => setPasta(e.target.value)} placeholder="Ex.: 02-OBRAS/251 CLIENTE/CONTRATO" />
      </div>

      <div className="card">
        <h3 style={{ marginTop: 0 }}>Etapas e atividades</h3>
        <p className="meta" style={{ marginTop: 0 }}>
          {daIA ? "Preenchido pela IA a partir dos arquivos. Confira os pesos e as atividades." : "Já vem com as etapas padrão e o peso médio dos nossos orçamentos."} Ajuste o % de cada etapa (tem que somar 100%) e toque na etapa para editar as atividades, uma por linha. Peso 0 tira a etapa.
        </p>
        {etapas.map((e, k) => (
          <div key={k} style={{ borderTop: "1px solid var(--line, #ddd)", padding: "8px 0" }}>
            <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
              <button type="button" onClick={() => setAberta(aberta === k ? null : k)} style={{ flex: 1, textAlign: "left", fontWeight: 600 }}>
                {k + 1}. {e.desc} <span className="meta">({e.ativs.split("\n").filter((x) => x.trim()).length} atividades)</span>
              </button>
              <input aria-label={"Peso de " + e.desc} type="number" step="0.1" min={0} inputMode="decimal" value={e.peso} onChange={(x) => mudaEtapa(k, { peso: +x.target.value })} style={{ width: 76 }} />
              <span>%</span>
            </div>
            {total > 0 && <div className="meta" style={{ textAlign: "right" }}>{brl((total * (Number(e.peso) || 0)) / 100)}</div>}
            {aberta === k && (
              <>
                <label htmlFor={"d" + k}>Nome da etapa</label>
                <input id={"d" + k} value={e.desc} onChange={(x) => mudaEtapa(k, { desc: x.target.value })} />
                <label htmlFor={"t" + k}>Atividades (uma por linha)</label>
                <textarea id={"t" + k} rows={Math.max(4, e.ativs.split("\n").length + 1)} value={e.ativs} onChange={(x) => mudaEtapa(k, { ativs: x.target.value })} />
              </>
            )}
          </div>
        ))}
        <button type="button" onClick={() => { setEtapas([...etapas, { desc: "Nova etapa", peso: 0, ativs: "" }]); setAberta(etapas.length); }} style={{ marginTop: 8 }}>+ Adicionar etapa</button>
        <p style={{ fontWeight: 700, color: Math.abs(soma - 100) > 0.5 ? "#d64545" : "inherit" }}>Soma dos pesos: {soma}%</p>
      </div>

      {erro && <p className="erro" role="alert">{erro}</p>}
      <button disabled={ocupado} onClick={salvar} style={{ width: "100%", minHeight: 56, background: "#2e9e5b", borderColor: "#2e9e5b", color: "#000", fontWeight: 700 }}>
        {ocupado ? "Cadastrando…" : "Cadastrar obra"}
      </button>
    </>
  );
}
