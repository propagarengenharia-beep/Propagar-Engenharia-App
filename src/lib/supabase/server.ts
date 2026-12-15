import { SUPABASE_URL, SUPABASE_KEY } from "@/lib/supabase/config";
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";

export async function criarClienteServidor() {
  const store = await cookies();
  return createServerClient(
    SUPABASE_URL,
    SUPABASE_KEY,
    {
      cookies: {
        getAll: () => store.getAll(),
        setAll: (lista) => {
          try {
            lista.forEach(({ name, value, options }) => store.set(name, value, options));
          } catch {
            // chamado em Server Component: o middleware renova a sessão
          }
        },
      },
    },
  );
}

// Quem está logado, conferido pela assinatura do token no próprio servidor (getClaims),
// sem ir ao servidor de login a cada tela. Mesmo formato do getUser para trocar sem mexer no resto.
export async function usuarioAtual(sb: Awaited<ReturnType<typeof criarClienteServidor>>) {
  const { data } = await sb.auth.getClaims();
  const c = data?.claims;
  return { data: { user: c?.sub ? { id: c.sub as string, email: (c.email as string | undefined) ?? "" } : null } };
}
