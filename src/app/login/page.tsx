"use client";
import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { criarClienteNavegador } from "@/lib/supabase/client";
import { loginParaEmail } from "@/lib/tipos";

export default function Login() {
  const [email, setEmail] = useState("");
  const [senha, setSenha] = useState("");
  const [erro, setErro] = useState("");
  const [enviando, setEnviando] = useState(false);
  const router = useRouter();

  async function entrar(e: React.FormEvent) {
    e.preventDefault();
    setEnviando(true);
    setErro("");
    const { error } = await criarClienteNavegador().auth.signInWithPassword({ email: loginParaEmail(email), password: senha });
    setEnviando(false);
    if (error) return setErro("Login ou senha incorretos.");
    router.replace("/");
    router.refresh();
  }

  return (
    <main className="wrap">
      <form className="card" onSubmit={entrar} style={{ maxWidth: 420, margin: "40px auto" }}>
        <h2>Entrar no PROPAGAR APP</h2>
        <label htmlFor="email">Login</label>
        <input id="email" type="text" autoCapitalize="none" autoCorrect="off" autoComplete="username" required value={email} onChange={(e) => setEmail(e.target.value)} />
        <label htmlFor="senha">Senha</label>
        <input id="senha" type="password" autoComplete="current-password" required value={senha} onChange={(e) => setSenha(e.target.value)} />
        {erro && <p className="erro" role="alert">{erro}</p>}
        <button className="pri" type="submit" disabled={enviando} style={{ width: "100%", marginTop: 14 }}>
          {enviando ? "Entrando…" : "Entrar"}
        </button>
        <p className="meta">O login e a senha são criados pela diretoria. <Link href="/primeiro-acesso">Primeiro acesso do diretor</Link></p>
      </form>
    </main>
  );
}
