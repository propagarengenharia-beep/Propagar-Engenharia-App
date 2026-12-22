import { redirect } from "next/navigation";
import { criarClienteServidor, usuarioAtual } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

// Ao abrir o app todo mundo cai no Feed (arquiteto/cliente veem só o da obra deles).
export default async function Inicio() {
  const sb = await criarClienteServidor();
  const { data: { user } } = await usuarioAtual(sb);
  if (!user) redirect("/login");
  redirect("/feed");
}
