"use client";
import { useState } from "react";
import Link from "next/link";
import { criarClienteNavegador } from "@/lib/supabase/client";

// Criar ou trocar a senha (usado logo depois do convite).
export default function Conta() {
  const [senha, setSenha] = useState("");
  const [msg, setMsg] = useState("");
  const [ok, setOk] = useState(false);
  async function salvar(e: React.FormEvent) {
    e.preventDefault();
    if (senha.length < 8) return setMsg("Use pelo menos 8 caracteres.");
    const { error } = await criarClienteNavegador().auth.updateUser({ password: senha });
    if (error) return setMsg("Não foi possível salvar: " + error.message);
    setOk(true);
    setMsg("Senha criada. Nas próximas vezes entre com e-mail e senha.");
  }
  return (
    <main className="wrap">
      <form className="card" onSubmit={salvar} style={{ maxWidth: 420, margin: "40px auto" }}>
        <h2>Criar sua senha</h2>
        <p className="meta">Bem-vindo ao PROPAGAR APP. Crie uma senha para entrar nas próximas vezes.</p>
        <label htmlFor="senha">Nova senha</label>
        <input id="senha" type="password" autoComplete="new-password" value={senha} onChange={(e) => setSenha(e.target.value)} />
        {msg && <p className={ok ? "meta" : "erro"} role="status">{msg}</p>}
        {ok ? (
          <Link className="pri" href="/feed" style={{ display: "block", textAlign: "center", padding: 12, borderRadius: 10, marginTop: 14, textDecoration: "none" }}>Ir para as obras</Link>
        ) : (
          <button className="pri" type="submit" style={{ width: "100%", marginTop: 14 }}>Salvar senha</button>
        )}
      </form>
    </main>
  );
}
