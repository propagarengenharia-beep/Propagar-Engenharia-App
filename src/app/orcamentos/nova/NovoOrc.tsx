"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { criarClienteNavegador } from "@/lib/supabase/client";
import Mic from "../../solicitacoes/nova/Mic";

export default function NovoOrc({ equipe }: { equipe: { id: string; nome: string }[] }) {
  const sb = criarClienteNavegador();
  const router = useRouter();
  const [f, setF] = useState({ cliente: "", telefone: "", endereco: "", descricao: "", visita_por: "", visita_em: "" });
  const [erro, setErro] = useState("");
  const [ocupado, setOcupado] = useState(false);
  const muda = (k: keyof typeof f, v: string) => setF((x) => ({ ...x, [k]: v }));

  async function criar() {
    if (!f.cliente.trim()) return setErro("Digite o nome do cliente.");
    setOcupado(true); setErro("");
    const r = await sb.from("orcamentos").insert({
      cliente: f.cliente.trim(), telefone: f.telefone.trim(), endereco: f.endereco.trim(), descricao: f.descricao.trim(),
      visita_por: f.visita_por || null, visita_em: f.visita_em || null,
    }).select("id").single();
    if (r.error || !r.data) { setOcupado(false); return setErro("Não salvou: " + (r.error?.message ?? "")); } // deu certo: o botão segue travado até trocar de tela
    router.push(`/orcamentos/${r.data.id}`);
  }

  return (
    <div className="card">
      <label htmlFor="cl" style={{ marginTop: 0 }}>Cliente *</label>
      <input id="cl" value={f.cliente} onChange={(e) => muda("cliente", e.target.value)} placeholder="Nome do cliente" style={{ minHeight: 50 }} />
      <label htmlFor="tl">Telefone / WhatsApp</label>
      <input id="tl" inputMode="tel" value={f.telefone} onChange={(e) => muda("telefone", e.target.value)} placeholder="(61) 9 9999-9999" style={{ minHeight: 50 }} />
      <label htmlFor="en">Endereço</label>
      <input id="en" value={f.endereco} onChange={(e) => muda("endereco", e.target.value)} placeholder="Quadra, bloco, apto, bairro" style={{ minHeight: 50 }} />
      <label htmlFor="ds">O que o cliente quer</label>
      <Mic valor={f.descricao} mudar={(v: string) => muda("descricao", v)} rotulo="Falar o pedido" />
      <textarea id="ds" rows={4} value={f.descricao} onChange={(e) => muda("descricao", e.target.value)} placeholder="Ex.: Reforma do banheiro social e troca do piso da sala." />
      <label htmlFor="vp">Quem vai visitar</label>
      <select id="vp" value={f.visita_por} onChange={(e) => muda("visita_por", e.target.value)} style={{ minHeight: 50 }}>
        <option value="">Ainda não definido</option>
        {equipe.map((p) => <option key={p.id} value={p.id}>{p.nome}</option>)}
      </select>
      <label htmlFor="ve">Data da visita</label>
      <input id="ve" type="date" value={f.visita_em} onChange={(e) => muda("visita_em", e.target.value)} style={{ minHeight: 50 }} />
      {erro && <p className="erro" role="status">{erro}</p>}
      <button className="pri" disabled={ocupado} onClick={criar} style={{ width: "100%", minHeight: 56, marginTop: 12, fontSize: 17 }}>{ocupado ? "Salvando…" : "Criar solicitação"}</button>
      <p className="meta" style={{ marginBottom: 0 }}>Depois de criar, coloque as fotos da visita, a descrição e os arquivos (planta, projeto, PDF).</p>
    </div>
  );
}
