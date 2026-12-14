"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { criarClienteNavegador } from "@/lib/supabase/client";
import { loginParaEmail } from "@/lib/tipos";

// Cria a conta do diretor. Só funciona enquanto nenhum diretor existir.
export default function PrimeiroAcesso() {
  const [pode, setPode] = useState<boolean | null>(null);
  const [nome, setNome] = useState("");
  const [login, setLogin] = useState("");
  const [senha, setSenha] = useState("");
  const [erro, setErro] = useState("");
  const [ok, setOk] = useState(false);
  const sb = criarClienteNavegador();

  useEffect(() => { sb.rpc("precisa_primeiro_diretor").then(({ data }) => setPode(!!data)); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  async function criar(e: React.FormEvent) {
    e.preventDefault();
    setErro("");
    const r = await sb.rpc("criar_primeiro_diretor", { login, senha, nome });
    if (r.error) return setErro(r.error.message);
    const s = await sb.auth.signInWithPassword({ email: loginParaEmail(login), password: senha });
    if (s.error) return setErro("Conta criada, mas não consegui entrar: " + s.error.message);
    setOk(true);
    location.replace("/usuarios");
  }

  return (
    <main className="wrap">
      <form className="card" onSubmit={criar} style={{ maxWidth: 420, margin: "40px auto" }}>
        <h2>Primeiro acesso do diretor</h2>
        {pode === null && <p className="meta">Verificando…</p>}
        {pode === false && <p>O diretor já foi cadastrado. <Link href="/login">Ir para a entrada</Link></p>}
        {pode && (
          <>
            <p className="meta">Crie a sua conta de diretor. Depois você cadastra o login e a senha de cada pessoa.</p>
            <label htmlFor="nome">Seu nome</label>
            <input id="nome" required value={nome} onChange={(e) => setNome(e.target.value)} />
            <label htmlFor="login">Login (e-mail ou um nome, ex.: robson)</label>
            <input id="login" required autoCapitalize="none" autoCorrect="off" value={login} onChange={(e) => setLogin(e.target.value)} />
            <label htmlFor="senha">Senha (mínimo 6 caracteres)</label>
            <input id="senha" type="password" required minLength={6} autoComplete="new-password" value={senha} onChange={(e) => setSenha(e.target.value)} />
            {erro && <p className="erro" role="alert">{erro}</p>}
            <button className="pri" type="submit" disabled={ok} style={{ width: "100%", marginTop: 14 }}>Criar conta de diretor</button>
          </>
        )}
      </form>
    </main>
  );
}
