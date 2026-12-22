"use client";
import { useState } from "react";
import { criarClienteNavegador } from "@/lib/supabase/client";

type P = { id: string; nome: string; perfil: string; cargo: string | null };

// Pessoas ligadas à obra (obra_membros), pedido do usuário 22/12/2026:
// - equipe interna marcada aqui = responsável da obra: recebe os avisos dela (RDO, pedidos, aprovação);
// - arquiteto(a) e cliente marcados aqui veem o feed desta obra (e só dela).
export default function PessoasObra({ obraId, pessoas, membros, responsavel }: { obraId: string; pessoas: P[]; membros: string[]; responsavel: string }) {
  const sb = criarClienteNavegador();
  const [on, setOn] = useState(new Set(membros));
  const [erro, setErro] = useState("");
  const [ocupado, setOcupado] = useState("");

  async function trocar(p: P) {
    setErro(""); setOcupado(p.id);
    const tem = on.has(p.id);
    const r = tem ? await sb.from("obra_membros").delete().eq("obra_id", obraId).eq("user_id", p.id)
      : await sb.from("obra_membros").insert({ obra_id: obraId, user_id: p.id });
    setOcupado("");
    if (r.error) return setErro("Não salvou: " + r.error.message);
    const n = new Set(on); if (tem) n.delete(p.id); else n.add(p.id); setOn(n);
  }
  const primeiro = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().split(" ")[0];
  const ehResp = (p: P) => !!responsavel && primeiro(p.nome) === primeiro(responsavel);
  const linha = (p: P, dica: string) => (
    <label key={p.id} className="linha-link" style={{ display: "flex", gap: 12, alignItems: "center", marginBottom: 8, cursor: "pointer", opacity: ocupado === p.id ? 0.6 : 1 }}>
      <input type="checkbox" checked={on.has(p.id) || ehResp(p)} disabled={ehResp(p) || ocupado === p.id} onChange={() => trocar(p)} style={{ width: 26, minHeight: 26 }} />
      <span style={{ flex: 1 }}><b>{p.nome}</b><span className="meta" style={{ display: "block", fontSize: 13 }}>{ehResp(p) ? "Engenheiro responsável (já recebe)" : dica}</span></span>
    </label>
  );
  const internos = pessoas.filter((p) => !["arquiteta", "cliente", "motorista"].includes(p.perfil));
  const externos = pessoas.filter((p) => ["arquiteta", "cliente"].includes(p.perfil));
  return (
    <div className="card">
      <h3 style={{ marginTop: 0 }}>Responsáveis da obra</h3>
      <p className="meta" style={{ marginTop: 0 }}>Quem estiver marcado recebe os avisos desta obra: relatório começado, para revisar e aprovado, e o andamento dos pedidos. A diretoria recebe os relatórios de todas.</p>
      {internos.map((p) => linha(p, p.cargo || p.perfil))}
      <h3>Arquiteto(a) e cliente</h3>
      <p className="meta" style={{ marginTop: 0 }}>Marcados aqui veem só o feed desta obra, podem curtir e comentar. O cliente não vê pedidos, retiradas nem organização da obra; o arquiteto vê.</p>
      {externos.length ? externos.map((p) => linha(p, p.perfil === "cliente" ? "Cliente" : "Arquiteto(a)"))
        : <p className="meta">Nenhum arquiteto ou cliente cadastrado. Cadastre em Perfil › Usuários com o perfil Arquiteto(a) ou Cliente.</p>}
      {erro && <p className="ruim" role="alert">{erro}</p>}
    </div>
  );
}
