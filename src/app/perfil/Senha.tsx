"use client";
import { useState } from "react";
import { criarClienteNavegador } from "@/lib/supabase/client";

// Cada pessoa troca a própria senha (o diretor também pode trocar a de qualquer um em Usuários)
export default function Senha() {
  const [s1, setS1] = useState("");
  const [s2, setS2] = useState("");
  const [msg, setMsg] = useState("");
  const [ok, setOk] = useState(false);
  const [ocupado, setOcupado] = useState(false);
  async function salvar(e: React.FormEvent) {
    e.preventDefault(); setOk(false);
    if (s1.length < 6) return setMsg("Use pelo menos 6 caracteres.");
    if (s1 !== s2) return setMsg("As duas senhas estão diferentes.");
    setOcupado(true);
    const { error } = await criarClienteNavegador().auth.updateUser({ password: s1 });
    setOcupado(false);
    if (error) return setMsg(/same|different from the old/i.test(error.message) ? "A nova senha precisa ser diferente da atual." : "Não foi possível trocar: " + error.message);
    setOk(true); setMsg("Senha trocada. Use a nova senha na próxima vez que entrar."); setS1(""); setS2("");
  }
  return (
    <form id="senha" className="card" onSubmit={salvar} style={{ scrollMarginTop: 140 }}>
      <h3 style={{ marginTop: 0 }}>Mudar senha</h3>
      <label htmlFor="s1">Nova senha</label>
      <input id="s1" type="password" autoComplete="new-password" value={s1} onChange={(e) => setS1(e.target.value)} />
      <label htmlFor="s2">Repita a nova senha</label>
      <input id="s2" type="password" autoComplete="new-password" value={s2} onChange={(e) => setS2(e.target.value)} />
      {msg && <p className={ok ? "meta" : "erro"} role="status">{msg}</p>}
      <button className="pri" disabled={ocupado} style={{ width: "100%", marginTop: 12 }}>{ocupado ? "Salvando…" : "Salvar nova senha"}</button>
    </form>
  );
}
