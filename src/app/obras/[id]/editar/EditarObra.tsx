"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { criarClienteNavegador } from "@/lib/supabase/client";

type Obra = {
  id: string; numero: number; nome: string; cliente: string | null; endereco: string | null; apto: string | null; status: string;
  responsavel_nome: string | null; dropbox_pasta: string | null; contrato_assinado: string | null; foto: string | null;
};

export default function EditarObra({ obra, engenheiros }: { obra: Obra; engenheiros: string[] }) {
  const sb = criarClienteNavegador();
  const router = useRouter();
  const [f, setF] = useState({
    nome: obra.nome ?? "", cliente: obra.cliente ?? "", endereco: obra.endereco ?? "", apto: obra.apto ?? "", status: obra.status ?? "andamento",
    responsavel_nome: obra.responsavel_nome ?? "", dropbox_pasta: obra.dropbox_pasta ?? "", contrato_assinado: obra.contrato_assinado ?? "",
  });
  const [erro, setErro] = useState("");
  const [ocupado, setOcupado] = useState(false);
  const muda = (k: keyof typeof f, v: string) => setF((x) => ({ ...x, [k]: v }));
  // Se o nome ainda segue o padrão "Obra N · Cliente", acompanha a troca do cliente
  function mudaCliente(v: string) {
    const padrao = `Obra ${obra.numero} · ${f.cliente}`;
    setF((x) => ({ ...x, cliente: v, nome: x.nome === padrao ? `Obra ${obra.numero} · ${v}` : x.nome }));
  }
  const engs = f.responsavel_nome && !engenheiros.includes(f.responsavel_nome) ? [f.responsavel_nome, ...engenheiros] : engenheiros;

  async function salvar() {
    setErro("");
    if (!f.nome.trim()) return setErro("Preencha o nome da obra.");
    setOcupado(true);
    const r = await sb.from("obras").update({
      nome: f.nome.trim(), cliente: f.cliente.trim(), endereco: f.endereco.trim(), apto: f.apto.trim(), status: f.status,
      responsavel_nome: f.responsavel_nome, dropbox_pasta: f.dropbox_pasta.trim(), contrato_assinado: f.contrato_assinado.trim() || null,
    }).eq("id", obra.id).select("id");
    setOcupado(false);
    if (r.error || !r.data?.length) return setErro("Não deu para salvar: " + (r.error?.message ?? "sem permissão"));
    router.push(`/obras/${obra.id}`);
    router.refresh();
  }
  async function tirarFoto() {
    setOcupado(true);
    const r = await sb.rpc("definir_foto_obra", { o: obra.id, caminho: null });
    setOcupado(false);
    if (r.error) return setErro("Erro: " + r.error.message);
    router.push(`/obras/${obra.id}`);
    router.refresh();
  }

  return (
    <div className="card">
      <label htmlFor="nm">Nome da obra</label>
      <input id="nm" value={f.nome} onChange={(e) => muda("nome", e.target.value)} />
      <label htmlFor="c">Cliente</label>
      <input id="c" value={f.cliente} onChange={(e) => mudaCliente(e.target.value)} />
      <label htmlFor="e">Endereço</label>
      <input id="e" value={f.endereco} onChange={(e) => muda("endereco", e.target.value)} />
      <label htmlFor="a">Apartamento / unidade</label>
      <input id="a" value={f.apto} onChange={(e) => muda("apto", e.target.value)} />
      <label htmlFor="r">Engenheiro responsável (recebe os avisos)</label>
      <select id="r" value={f.responsavel_nome} onChange={(e) => muda("responsavel_nome", e.target.value)}>
        <option value="">Nenhum</option>
        {engs.map((n) => <option key={n} value={n}>{n}</option>)}
      </select>
      <label htmlFor="s">Situação</label>
      <select id="s" value={f.status} onChange={(e) => muda("status", e.target.value)}>
        <option value="andamento">Em andamento</option>
        <option value="pausada">Pausada</option>
        <option value="concluida">Concluída</option>
      </select>
      {f.status !== "andamento" && <p className="meta">Obra pausada ou concluída sai da lista de obras em andamento. Os relatórios continuam guardados.</p>}
      <label htmlFor="p">Pasta do contrato no Dropbox</label>
      <input id="p" value={f.dropbox_pasta} onChange={(e) => muda("dropbox_pasta", e.target.value)} placeholder="Ex.: 02-OBRAS/251 CLIENTE/CONTRATO" />
      <label htmlFor="ca">Contrato assinado (nome do PDF na pasta)</label>
      <input id="ca" value={f.contrato_assinado} onChange={(e) => muda("contrato_assinado", e.target.value)} placeholder="Deixe vazio se ainda não foi assinado" />
      {erro && <p className="ruim" role="alert">{erro}</p>}
      <button style={{ width: "100%", minHeight: 56, marginTop: 14, background: "#2e9e5b", borderColor: "#2e9e5b", color: "#000", fontWeight: 700 }} disabled={ocupado} onClick={salvar}>{ocupado ? "Salvando…" : "Salvar alterações"}</button>
      {obra.foto && <button className="meta" style={{ border: 0, background: "none", marginTop: 12, width: "100%" }} disabled={ocupado} onClick={tirarFoto}>Remover a foto da obra</button>}
      <p className="meta" style={{ marginTop: 12 }}>O número da obra e o valor do contrato não mudam por aqui.</p>
    </div>
  );
}
