"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { criarClienteNavegador } from "@/lib/supabase/client";

// Recebe o link do convite ou do "entrar sem senha" e cria a sessão.
export default function Callback() {
  const [msg, setMsg] = useState("Entrando…");
  useEffect(() => {
    (async () => {
      const sb = criarClienteNavegador();
      const url = new URL(location.href);
      const code = url.searchParams.get("code");
      const hash = new URLSearchParams(location.hash.slice(1));
      let erro = null;
      if (code) erro = (await sb.auth.exchangeCodeForSession(code)).error;
      else if (hash.get("access_token") && hash.get("refresh_token"))
        erro = (await sb.auth.setSession({ access_token: hash.get("access_token")!, refresh_token: hash.get("refresh_token")! })).error;
      else if (hash.get("error_description")) erro = { message: hash.get("error_description") };
      if (erro) return setMsg("Esse link expirou ou já foi usado. Volte para a tela de entrada e peça um novo.");
      const convite = hash.get("type") === "invite" || hash.get("type") === "recovery";
      location.replace(convite ? "/conta?nova=1" : "/");
    })();
  }, []);
  return (
    <main className="wrap">
      <div className="card" style={{ maxWidth: 420, margin: "40px auto" }}>
        <p>{msg}</p>
        <Link href="/login">Ir para a tela de entrada</Link>
      </div>
    </main>
  );
}
