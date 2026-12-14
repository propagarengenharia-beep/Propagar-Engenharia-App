"use client";
import { useEffect, useState } from "react";
import { criarClienteNavegador } from "@/lib/supabase/client";

export type Eu = { id: string; nome: string; perfil: string; foto: string | null; logistica?: boolean; url?: string };

// Pessoa logada (para o menu e o botão +). Atualiza ao entrar/sair.
export function useEu() {
  const [eu, setEu] = useState<Eu | null>(null);
  useEffect(() => {
    const sb = criarClienteNavegador();
    async function carregar() {
      const { data: { user } } = await sb.auth.getUser();
      if (!user) return setEu(null);
      const { data } = await sb.from("profiles").select("id,nome,perfil,foto,logistica").eq("id", user.id).single();
      if (!data) return setEu(null);
      const url = data.foto ? (await sb.storage.from("fotos").createSignedUrl(data.foto, 3600)).data?.signedUrl : undefined;
      setEu({ ...data, url });
    }
    carregar();
    const { data: sub } = sb.auth.onAuthStateChange((ev) => { if (ev !== "TOKEN_REFRESHED") carregar(); });
    return () => sub.subscription.unsubscribe();
  }, []);
  return eu;
}
