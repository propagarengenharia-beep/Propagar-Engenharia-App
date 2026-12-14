"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { criarClienteNavegador } from "@/lib/supabase/client";
import { TIPO_NOME, hojeBR } from "@/lib/solic";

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
  const achados = busca.length >= 2 ? mats.filter((m) => m.nome.toLowerCase().includes(busca.toLowerCase())).slice(0, 8) : [];

  function add(m: Mat | null) {
    if (m) setLinhas([...linhas.filter((l) => l.material_id !== m.id), { material_id: m.id, nome: m.nome, un: m.un, qtd }]);
    else setLinhas([...linhas, { material_id: "novo-" + crypto.randomUUID(), nome: busca.trim(), un: "un", qtd, novo: true }]);
    setBusca(""); setQtd(1);
  }
  async function enviar() {
    setErro("");
    if (!obra) return setErro("Escolha a obra.");
    if (tipo !== "organizacao" && !linhas.length) return setErro("Adicione pelo menos um material.");
    if (tipo === "organizacao" && !obs.trim()) return setErro("Escreva o que precisa ser feito.");
    setOcupado(true);
    // material fora do estoque entra no cadastro com saldo 0 ("a definir / comprar")
    const final: Linha[] = [];
    for (const l of linhas) {
      if (!l.novo) { final.push(l); continue; }
      const r = await sb.from("materiais").insert({ nome: l.nome, un: l.un, saldo: 0, local: "A definir (comprar)" }).select("id").single();
      if (r.error) { setOcupado(false); return setErro("Erro ao cadastrar " + l.nome + ": " + r.error.message); }
      final.push({ ...l, material_id: r.data.id });
    }
    const s = await sb.from("solicitacoes").insert({ tipo, obra_id: obra, precisa_ate: ate, obs }).select("id").single();
    if (s.error) { setOcupado(false); return setErro("Erro: " + s.error.message); }
    if (final.length) {
      const it = await sb.from("solicitacao_itens").insert(final.map((l) => ({ solicitacao_id: s.data.id, material_id: l.material_id, qtd: l.qtd })));
      if (it.error) { setOcupado(false); return setErro("Erro nos itens: " + it.error.message); }
    }
    router.push(`/solicitacoes?d=${s.data.id}`);
    router.refresh();
  }

  return (
    <div className="card">
      <h2 style={{ marginTop: 0 }}>{TIPO_NOME[tipo]}</h2>
      <label htmlFor="o">Obra</label>
      <select id="o" value={obra} onChange={(e) => setObra(e.target.value)}>{obras.map((o) => <option key={o.id} value={o.id}>{o.nome}</option>)}</select>
      <label htmlFor="a">{tipo === "material" ? "Precisa na obra até" : "Fazer até"}</label>
      <input id="a" type="date" value={ate} onChange={(e) => setAte(e.target.value)} />
      {tipo !== "organizacao" && (
        <>
          <label htmlFor="b">Material</label>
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
                <li key={l.material_id}>{l.qtd} {l.un} · {l.nome}{l.novo && <span className="meta"> (comprar)</span>} <button onClick={() => setLinhas(linhas.filter((x) => x !== l))} style={{ minHeight: 32, padding: "0 8px" }}>remover</button></li>
              ))}
            </ul>
          )}
        </>
      )}
      <label htmlFor="obs">{tipo === "organizacao" ? "O que precisa ser feito" : "Observações"}</label>
      <textarea id="obs" rows={4} value={obs} onChange={(e) => setObs(e.target.value)} placeholder="Dica: use o microfone do teclado do celular para ditar" />
      {erro && <p className="erro" role="alert">{erro}</p>}
      <button disabled={ocupado} onClick={enviar} style={{ width: "100%", marginTop: 14, minHeight: 56, background: "#2e9e5b", borderColor: "#2e9e5b", color: "#000", fontWeight: 700 }}>
        {ocupado ? "Enviando…" : "Enviar para logística"}
      </button>
    </div>
  );
}
