"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { criarClienteNavegador } from "@/lib/supabase/client";
import Mic from "../../solicitacoes/nova/Mic";

// A obra é digitada (a assistência é depois da entrega, fora da lista de obras em andamento).
export default function NovaAssist() {
  const sb = criarClienteNavegador();
  const router = useRouter();
  const [obra, setObra] = useState("");
  const [cliente, setCliente] = useState("");
  const [endereco, setEndereco] = useState("");
  const [descricao, setDescricao] = useState("");
  const [erro, setErro] = useState("");
  const [ocupado, setOcupado] = useState(false);

  async function criar() {
    if (!obra.trim()) return setErro("Digite qual é a obra.");
    setOcupado(true); setErro("");
    const r = await sb.from("assistencias").insert({ obra: obra.trim(), cliente: cliente.trim() || null, endereco: endereco.trim() || null, descricao: descricao.trim() || null }).select("id").single();
    if (r.error || !r.data) { setOcupado(false); return setErro("Não salvou: " + (r.error?.message ?? "")); } // deu certo: o botão segue travado até trocar de tela
    router.push(`/assistencia/${r.data.id}`);
  }

  return (
    <div className="card">
      <label htmlFor="ob" style={{ marginTop: 0 }}>Obra *</label>
      <input id="ob" value={obra} onChange={(e) => setObra(e.target.value)} placeholder="Ex.: Obra 227 - Ana Paula, ou Edifício Ipê apto 302" style={{ minHeight: 50 }} />
      <label htmlFor="cl">Cliente (opcional)</label>
      <input id="cl" value={cliente} onChange={(e) => setCliente(e.target.value)} placeholder="Nome do cliente" style={{ minHeight: 50 }} />
      <label htmlFor="en">Endereço (opcional)</label>
      <input id="en" value={endereco} onChange={(e) => setEndereco(e.target.value)} placeholder="Rua, quadra, bloco, apto" style={{ minHeight: 50 }} />
      <label htmlFor="ds">O que o cliente pediu / qual o problema</label>
      <Mic valor={descricao} mudar={setDescricao} rotulo="Falar o problema" />
      <textarea id="ds" rows={4} value={descricao} onChange={(e) => setDescricao(e.target.value)} placeholder="Ex.: Infiltração no teto do banheiro social e tomada da cozinha sem energia." />
      {erro && <p className="erro" role="status">{erro}</p>}
      <button className="pri" disabled={ocupado} onClick={criar} style={{ width: "100%", minHeight: 56, marginTop: 12, fontSize: 17 }}>{ocupado ? "Salvando…" : "Criar assistência"}</button>
    </div>
  );
}
