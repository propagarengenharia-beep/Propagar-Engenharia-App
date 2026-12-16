import { redirect } from "next/navigation";
import { criarClienteServidor, usuarioAtual } from "@/lib/supabase/server";

// Entregadores (motorista) não veem nada das obras: só Pedidos (logística) e Feed. Pedido da diretoria 15/12/2026.
export async function LayoutSemMotorista({ children }: { children: React.ReactNode }) {
  const sb = await criarClienteServidor();
  const uid = (await usuarioAtual(sb)).data.user?.id ?? "";
  const { data: eu } = await sb.from("profiles").select("perfil").eq("id", uid).maybeSingle();
  if (eu?.perfil === "motorista") redirect("/solicitacoes");
  return <>{children}</>;
}
