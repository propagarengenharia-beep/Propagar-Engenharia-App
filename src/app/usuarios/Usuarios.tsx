"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { criarClienteNavegador } from "@/lib/supabase/client";
import { PERFIL_NOME, type Perfil, emailParaLogin } from "@/lib/tipos";

type U = { id: string; nome: string; email: string; perfil: Perfil; todas_obras: boolean; ativo: boolean; cargo: string | null; logistica: boolean };
const PERFIS = Object.keys(PERFIL_NOME) as Perfil[];
// Perfis "de cargo": usam o acesso de um perfil existente e só mudam o nome que aparece.
// Financeiro = acesso da diretoria. Eletricista = acesso de mestre/encarregado (faz RDO e pede material, sem valores).
const ESPECIAIS = {
  financeiro: { base: "diretor" as Perfil, cargo: "Financeiro", rotulo: "Financeiro (vê tudo, igual à diretoria)", todas: true },
  eletricista: { base: "encarregado" as Perfil, cargo: "Eletricista", rotulo: "Eletricista (RDO e pedidos, sem valores)", todas: true },
};
type Especial = keyof typeof ESPECIAIS;
type Escolha = Perfil | Especial;
const OPCOES = (
  <>
    {PERFIS.map((p) => <option key={p} value={p}>{PERFIL_NOME[p]}</option>)}
    {(Object.keys(ESPECIAIS) as Especial[]).map((k) => <option key={k} value={k}>{ESPECIAIS[k].rotulo}</option>)}
  </>
);
const especial = (e: Escolha) => (e in ESPECIAIS ? ESPECIAIS[e as Especial] : null);
const escolhaDe = (u: U): Escolha => (Object.keys(ESPECIAIS) as Especial[]).find((k) => ESPECIAIS[k].base === u.perfil && ESPECIAIS[k].cargo === u.cargo) ?? u.perfil;
const cargosEspeciais = Object.values(ESPECIAIS).map((x) => x.cargo);

const EXTERNOS = ["arquiteta", "cliente"];
type Ob = { id: string; nome: string };

// Obras que o arquiteto/cliente vê (só o feed delas). Pedido do usuário 22/12/2026.
function ObrasDe({ uid, obras, marcadas, sb, mudou }: { uid: string; obras: Ob[]; marcadas: string[]; sb: ReturnType<typeof criarClienteNavegador>; mudou: () => void }) {
  const [on, setOn] = useState(new Set(marcadas));
  const [erro, setErro] = useState("");
  async function trocar(o: string) {
    setErro("");
    const tem = on.has(o);
    const r = tem ? await sb.from("obra_membros").delete().eq("obra_id", o).eq("user_id", uid) : await sb.from("obra_membros").insert({ obra_id: o, user_id: uid });
    if (r.error) return setErro(r.error.message);
    const n = new Set(on); if (tem) n.delete(o); else n.add(o); setOn(n); mudou();
  }
  return (
    <details style={{ marginTop: 8 }}>
      <summary className="btn-caixa" style={{ listStyle: "none" }}>Obras que vê ({on.size}) ›</summary>
      <div style={{ marginTop: 8 }}>
        {obras.map((o) => (
          <label key={o.id} className="linha-link" style={{ display: "flex", gap: 12, alignItems: "center", marginBottom: 6, cursor: "pointer" }}>
            <input type="checkbox" checked={on.has(o.id)} onChange={() => trocar(o.id)} style={{ width: 26, minHeight: 26 }} /> {o.nome}
          </label>
        ))}
        {erro && <p className="erro">{erro}</p>}
      </div>
    </details>
  );
}

export default function Usuarios({ lista, obras, membros }: { lista: U[]; obras: Ob[]; membros: { obra_id: string; user_id: string }[] }) {
  const sb = criarClienteNavegador();
  const router = useRouter();
  const [f, setF] = useState({ nome: "", login: "", senha: "", perfil: "engenheiro" as Escolha, todas: true, tel: "", obras: [] as string[] });
  const fExterno = EXTERNOS.includes(f.perfil);
  const [msg, setMsg] = useState("");
  const [erro, setErro] = useState("");
  const [nova, setNova] = useState<Record<string, string>>({});

  async function criar(e: React.FormEvent) {
    e.preventDefault();
    setErro(""); setMsg("");
    const esp = especial(f.perfil);
    if (fExterno && !f.obras.length) return setErro("Escolha a obra que esta pessoa vai acompanhar.");
    const r = await sb.rpc("criar_usuario", { login: f.login, senha: f.senha, nome: f.nome, perfil: esp ? esp.base : f.perfil, todas_obras: !fExterno && ((esp?.todas ?? false) || f.todas), tel: f.tel });
    if (r.error) return setErro(r.error.message);
    if (fExterno) {
      const m = await sb.from("obra_membros").insert(f.obras.map((o) => ({ obra_id: o, user_id: r.data })));
      if (m.error) setErro("Cadastrado, mas a obra não foi ligada: " + m.error.message);
    }
    if (esp) await sb.rpc("definir_cargo", { usuario: r.data, cargo: esp.cargo });
    setMsg(`${f.nome} cadastrado. Login: ${f.login.trim().toLowerCase()}`);
    setF({ ...f, nome: "", login: "", senha: "", tel: "", obras: [] });
    router.refresh();
  }
  async function atualizar(u: U, mud: Partial<U>) {
    const v = { ...u, ...mud };
    const r = await sb.rpc("atualizar_usuario", { usuario: u.id, perfil: v.perfil, todas_obras: v.todas_obras, ativo: v.ativo });
    if (r.error) setErro(r.error.message); else router.refresh();
  }
  async function mudarPerfil(u: U, e: Escolha) {
    setErro("");
    const esp = especial(e);
    const r = await sb.rpc("atualizar_usuario", { usuario: u.id, perfil: esp ? esp.base : e, todas_obras: !EXTERNOS.includes(e) && ((esp?.todas ?? false) || u.todas_obras), ativo: u.ativo });
    if (r.error) return setErro(r.error.message);
    if (esp) await sb.rpc("definir_cargo", { usuario: u.id, cargo: esp.cargo });
    else if (cargosEspeciais.includes(u.cargo ?? "")) await sb.rpc("definir_cargo", { usuario: u.id, cargo: "" });
    router.refresh();
  }
  async function cargo(u: U, c: string) {
    if ((u.cargo ?? "") === c.trim()) return;
    const r = await sb.rpc("definir_cargo", { usuario: u.id, cargo: c });
    if (r.error) setErro(r.error.message); else router.refresh();
  }
  async function logistica(u: U) {
    const r = await sb.rpc("definir_logistica", { usuario: u.id, ligado: !u.logistica });
    if (r.error) setErro(r.error.message); else router.refresh();
  }
  async function senha(u: U) {
    const r = await sb.rpc("trocar_senha", { usuario: u.id, senha: nova[u.id] ?? "" });
    if (r.error) return setErro(r.error.message);
    setNova({ ...nova, [u.id]: "" });
    setMsg(`Senha de ${u.nome} trocada.`);
  }

  return (
    <>
      <form className="card" onSubmit={criar}>
        <h3 style={{ marginTop: 0 }}>Cadastrar pessoa</h3>
        <label htmlFor="n">Nome</label>
        <input id="n" required value={f.nome} onChange={(e) => setF({ ...f, nome: e.target.value })} />
        <label htmlFor="l">Login (e-mail ou um nome, ex.: thaiane)</label>
        <input id="l" required autoCapitalize="none" autoCorrect="off" value={f.login} onChange={(e) => setF({ ...f, login: e.target.value })} />
        <label htmlFor="s">Senha (mínimo 6 caracteres)</label>
        <input id="s" required minLength={6} autoComplete="new-password" value={f.senha} onChange={(e) => setF({ ...f, senha: e.target.value })} />
        <label htmlFor="p">Perfil</label>
        <select id="p" value={f.perfil} onChange={(e) => setF({ ...f, perfil: e.target.value as Escolha })}>
          {OPCOES}
        </select>
        <label htmlFor="t">Telefone (WhatsApp, opcional)</label>
        <input id="t" inputMode="tel" value={f.tel} onChange={(e) => setF({ ...f, tel: e.target.value })} />
        {fExterno ? (
          <>
            <label>Obra que vai acompanhar (só o feed dela)</label>
            {obras.map((o) => (
              <label key={o.id} className="linha-link" style={{ display: "flex", gap: 12, alignItems: "center", marginBottom: 6, fontWeight: 500, cursor: "pointer" }}>
                <input type="checkbox" style={{ width: 26, minHeight: 26 }} checked={f.obras.includes(o.id)}
                  onChange={(e) => setF({ ...f, obras: e.target.checked ? [...f.obras, o.id] : f.obras.filter((x) => x !== o.id) })} /> {o.nome}
              </label>
            ))}
          </>
        ) : (
          <label style={{ display: "flex", gap: 8, alignItems: "center", fontWeight: 500 }}>
            <input type="checkbox" style={{ width: 22, minHeight: 22 }} checked={f.todas} onChange={(e) => setF({ ...f, todas: e.target.checked })} /> Vê todas as obras
          </label>
        )}
        {erro && <p className="erro" role="alert">{erro}</p>}
        {msg && <p className="meta" role="status">{msg}</p>}
        <button className="pri" type="submit" style={{ width: "100%", marginTop: 10 }}>Cadastrar</button>
      </form>

      {lista.map((u) => (
        <div key={u.id} className="card">
          <b>{u.nome}</b>{!u.ativo && <span className="ruim"> · desativado</span>}
          <div className="meta">Login: {emailParaLogin(u.email)} · {u.cargo || PERFIL_NOME[u.perfil]}{u.todas_obras && !EXTERNOS.includes(u.perfil) ? " · todas as obras" : ""}{EXTERNOS.includes(u.perfil) ? ` · ${membros.filter((m) => m.user_id === u.id).map((m) => obras.find((o) => o.id === m.obra_id)?.nome.split(" · ")[0]).filter(Boolean).join(", ") || "nenhuma obra"}` : ""}{u.logistica && u.perfil !== "logistica" ? " · também logística" : ""}</div>
          <div style={{ display: "flex", gap: 8, marginTop: 8, flexWrap: "wrap" }}>
            <select aria-label={`Perfil de ${u.nome}`} value={escolhaDe(u)} onChange={(e) => mudarPerfil(u, e.target.value as Escolha)} style={{ flex: "1 1 160px" }}>
              {OPCOES}
            </select>
            {!EXTERNOS.includes(u.perfil) && <button onClick={() => atualizar(u, { todas_obras: !u.todas_obras })}>{u.todas_obras ? "Só obras dele" : "Todas as obras"}</button>}
            {u.perfil !== "logistica" && u.perfil !== "diretor" && <button onClick={() => logistica(u)}>{u.logistica ? "Tirar logística" : "Também logística"}</button>}
            <button onClick={() => atualizar(u, { ativo: !u.ativo })}>{u.ativo ? "Desativar" : "Ativar"}</button>
          </div>
          {EXTERNOS.includes(u.perfil) && <ObrasDe uid={u.id} obras={obras} marcadas={membros.filter((m) => m.user_id === u.id).map((m) => m.obra_id)} sb={sb} mudou={() => router.refresh()} />}
          <input aria-label={`Cargo de ${u.nome}`} placeholder="Cargo que aparece (opcional, ex.: Engenheira)" defaultValue={u.cargo ?? ""} onBlur={(e) => cargo(u, e.target.value)} style={{ marginTop: 8 }} />
          <div style={{ display: "flex", gap: 8, marginTop: 8 }}>
            <input aria-label={`Nova senha de ${u.nome}`} placeholder="Nova senha" value={nova[u.id] ?? ""} onChange={(e) => setNova({ ...nova, [u.id]: e.target.value })} />
            <button onClick={() => senha(u)}>Trocar</button>
          </div>
        </div>
      ))}
    </>
  );
}
