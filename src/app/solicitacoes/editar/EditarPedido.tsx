"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { criarClienteNavegador } from "@/lib/supabase/client";
import Mic from "../nova/Mic";

type Linha = { material_id: string; nome: string; un: string; qtd: number; novo?: boolean };
type Mat = { id: string; nome: string; un: string; saldo: number };

export default function EditarPedido({ pedido, linhasIni, obras, mats }: {
  pedido: { id: string; tipo: string; obra_id: string; precisa_ate: string; obs: string; saiu: boolean };
  linhasIni: Linha[]; obras: { id: string; nome: string }[]; mats: Mat[];
}) {
  const sb = criarClienteNavegador();
  const router = useRouter();
  const [obra, setObra] = useState(pedido.obra_id);
  const [ate, setAte] = useState(pedido.precisa_ate);
  const [obs, setObs] = useState(pedido.obs);
  const [linhas, setLinhas] = useState<Linha[]>(linhasIni);
  const [busca, setBusca] = useState("");
  const [qtd, setQtd] = useState(1);
  const [erro, setErro] = useState("");
  const [ocupado, setOcupado] = useState(false);
  const material = pedido.tipo === "material";
  const achados = busca.trim().length >= 2 ? mats.filter((m) => m.nome.toLowerCase().includes(busca.trim().toLowerCase())).slice(0, 8) : [];

  function add(m: Mat | null) {
    if (m) setLinhas([...linhas.filter((l) => l.material_id !== m.id), { material_id: m.id, nome: m.nome, un: m.un, qtd }]);
    else setLinhas([...linhas, { material_id: "novo-" + crypto.randomUUID(), nome: busca.trim(), un: "un", qtd, novo: true }]);
    setBusca(""); setQtd(1);
  }

  async function salvar() {
    setErro("");
    if (material && !linhas.length) return setErro("O pedido precisa de pelo menos um material.");
    if (linhas.some((l) => !(l.qtd > 0))) return setErro("Confira as quantidades (precisam ser maiores que zero).");
    if (!material && !obs.trim()) return setErro("Escreva o que precisa ser feito.");
    setOcupado(true);
    const final: Linha[] = [];
    for (const l of linhas) {
      if (!l.novo) { final.push(l); continue; }
      const r = await sb.from("materiais").insert({ nome: l.nome, un: l.un, saldo: 0, local: "A definir (comprar)" }).select("id").single();
      if (r.error) { setOcupado(false); return setErro("Erro ao cadastrar " + l.nome + ": " + r.error.message); }
      final.push({ ...l, material_id: r.data.id });
    }
    const r = await sb.rpc("editar_solicitacao", {
      sid: pedido.id,
      novos_itens: material ? final.map((l) => ({ material_id: l.material_id, qtd: l.qtd })) : null,
      nova_obs: obs, nova_data: ate || null, nova_obra: obra,
    });
    setOcupado(false);
    if (r.error) return setErro("Não deu para salvar: " + r.error.message);
    router.push(`/solicitacoes?d=${pedido.id}`);
    router.refresh();
  }

  return (
    <div className="card">
      <label htmlFor="o">Obra</label>
      <select id="o" value={obra} onChange={(e) => setObra(e.target.value)}>{obras.map((o) => <option key={o.id} value={o.id}>{o.nome}</option>)}</select>
      <label htmlFor="a">{material ? "Precisa na obra até" : "Fazer até"}</label>
      <input id="a" type="date" value={ate} onChange={(e) => setAte(e.target.value)} />
      {material && (
        <>
          <b style={{ display: "block", marginTop: 14 }}>Materiais</b>
          {pedido.saiu && <p className="meta" style={{ margin: "2px 0 6px" }}>Este material já saiu do estoque. Ao mudar as quantidades, o saldo do estoque é corrigido pela diferença.</p>}
          <ul style={{ paddingLeft: 0, listStyle: "none", margin: "6px 0" }}>
            {linhas.map((l) => (
              <li key={l.material_id} style={{ display: "flex", gap: 8, alignItems: "center", marginBottom: 6 }}>
                <input aria-label={"Quantidade de " + l.nome} type="number" min={0} step="any" inputMode="decimal" value={l.qtd}
                  onChange={(e) => setLinhas(linhas.map((x) => (x === l ? { ...x, qtd: Number(e.target.value) } : x)))} style={{ width: 76, minHeight: 40 }} />
                <span style={{ flex: 1 }}>{l.un} · {l.nome}{l.novo && <span className="meta"> (comprar)</span>}</span>
                <button onClick={() => setLinhas(linhas.filter((x) => x !== l))} style={{ minHeight: 36, padding: "0 10px" }}>tirar</button>
              </li>
            ))}
          </ul>
          <label htmlFor="b">Incluir material</label>
          <div style={{ display: "flex", gap: 8 }}>
            <input id="b" placeholder="Digite o nome (ex.: cimento)" value={busca} onChange={(e) => setBusca(e.target.value)} style={{ flex: 1 }} />
            <input aria-label="Quantidade" type="number" min={1} inputMode="decimal" value={qtd} onChange={(e) => setQtd(+e.target.value)} style={{ width: 76 }} />
          </div>
          {achados.map((m) => (
            <button key={m.id} className="ativ" onClick={() => add(m)}>
              <span style={{ flex: 1 }}>{m.nome}</span><span className="meta">{m.saldo} {m.un} no estoque</span>
            </button>
          ))}
          {busca.trim().length >= 2 && !achados.some((m) => m.nome.toLowerCase() === busca.trim().toLowerCase()) && (
            <button className="ativ" onClick={() => add(null)}><span style={{ flex: 1 }}>+ “{busca.trim()}” (fora do estoque: a definir / comprar)</span></button>
          )}
        </>
      )}
      <label htmlFor="obs">{pedido.tipo === "organizacao" ? "O que precisa ser feito" : pedido.tipo === "retirada" ? "O que vai ser retirado (observações)" : "Observações"}</label>
      <Mic valor={obs} mudar={setObs} rotulo="Gravar e transcrever" />
      <textarea id="obs" rows={4} value={obs} onChange={(e) => setObs(e.target.value)} />
      {erro && <p className="ruim" role="alert">{erro}</p>}
      <button disabled={ocupado} onClick={salvar} style={{ width: "100%", minHeight: 56, marginTop: 14, background: "#2e9e5b", borderColor: "#2e9e5b", color: "#000", fontWeight: 700 }}>
        {ocupado ? "Salvando…" : "Salvar alterações"}
      </button>
      <p className="meta" style={{ marginTop: 10 }}>A alteração fica registrada na linha do tempo do pedido, com quem editou e quando.</p>
    </div>
  );
}
