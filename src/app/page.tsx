import { redirect } from "next/navigation";
import { criarClienteServidor, usuarioAtual } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

// Ao abrir o app: equipe interna cai no Feed (estilo Instagram); cliente e arquiteta, nas obras.
export default async function Inicio() {
  const sb = await criarClienteServidor();
  const { data: { user } } = await usuarioAtual(sb);
  const { data: eu } = await sb.from("profiles").select("perfil").eq("id", user?.id ?? "").single();
  redirect(eu && (eu.perfil === "cliente" || eu.perfil === "arquiteta") ? "/obras" : "/feed");
}
