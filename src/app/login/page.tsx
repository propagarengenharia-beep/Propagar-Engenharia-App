"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { criarClienteNavegador } from "@/lib/supabase/client";

export default function Login() {
  const [email, setEmail] = useState("");
  const [senha, setSenha] = useState("");
  const [erro, setErro] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [linkEnviado, setLinkEnviado] = useState(false);
  const router = useRouter();

  async function entrar(e: React.FormEvent) {
    e.preventDefault();
    setEnviando(true);
    setErro("");
    const { error } = await criarClienteNavegador().auth.signInWithPassword({ email, password: senha });
    setEnviando(false);
    if (error) return setErro("E-mail ou senha incorretos.");
    router.replace("/");
    router.refresh();
  }

  // Entrar sem senha: o app manda um link de acesso para o e-mail (só para quem já foi cadastrado).
  async function enviarLink() {
    if (!email) return setErro("Digite o seu e-mail.");
    setEnviando(true);
    setErro("");
    const { error } = await criarClienteNavegador().auth.signInWithOtp({
      email,
      options: { shouldCreateUser: false, emailRedirectTo: `${location.origin}/auth/callback` },
    });
    setEnviando(false);
    if (error) return setErro("Não foi possível enviar o link. Confira o e-mail ou tente de novo em alguns minutos.");
    setLinkEnviado(true);
  }

  return (
    <main className="wrap">
      <form className="card" onSubmit={entrar} style={{ maxWidth: 420, margin: "40px auto" }}>
        <h2>Entrar no PROPAGAR APP</h2>
        <label htmlFor="email">E-mail</label>
        <input id="email" type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
        <label htmlFor="senha">Senha</label>
        <input id="senha" type="password" autoComplete="current-password" value={senha} onChange={(e) => setSenha(e.target.value)} />
        {erro && <p className="erro" role="alert">{erro}</p>}
        <button className="pri" type="submit" disabled={enviando} style={{ width: "100%", marginTop: 14 }}>
          {enviando ? "Entrando…" : "Entrar"}
        </button>
        <button type="button" onClick={enviarLink} disabled={enviando} style={{ width: "100%", marginTop: 10 }}>
          Entrar sem senha (receber link no e-mail)
        </button>
        {linkEnviado && <p className="meta" role="status">Link enviado. Abra o seu e-mail neste celular e toque no link.</p>}
        <p className="meta">O acesso é criado pela diretoria. Você recebe um convite por e-mail.</p>
      </form>
    </main>
  );
}
