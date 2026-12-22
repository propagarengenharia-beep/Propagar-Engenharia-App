import { redirect } from "next/navigation";
import { criarClienteServidor, usuarioAtual } from "@/lib/supabase/server";

async function meuPerfil() {
  const sb = await criarClienteServidor();
  const uid = (await usuarioAtual(sb)).data.user?.id ?? "";
  const { data: eu } = await sb.from("profiles").select("perfil").eq("id", uid).maybeSingle();
  return eu?.perfil as string | undefined;
}
const externo = (p?: string) => p === "arquiteta" || p === "cliente";

// Entregadores (motorista) não veem nada das obras: só Pedidos (logística) e Feed. Pedido da diretoria 15/12/2026.
// Arquiteto(a) e cliente só usam o Feed da obra deles (pedido do usuário 22/12/2026).
export async function LayoutSemMotorista({ children }: { children: React.ReactNode }) {
  const p = await meuPerfil();
  if (externo(p)) redirect("/feed");
  if (p === "motorista") redirect("/solicitacoes");
  return <>{children}</>;
}

// Telas só da equipe interna (pedidos, estoque, reunião...): arquiteto(a) e cliente voltam para o Feed
export async function LayoutInterno({ children }: { children: React.ReactNode }) {
  if (externo(await meuPerfil())) redirect("/feed");
  return <>{children}</>;
}
