import Link from "next/link";
import { redirect } from "next/navigation";
import { criarClienteServidor, usuarioAtual } from "@/lib/supabase/server";
import Usuarios from "./Usuarios";

export const dynamic = "force-dynamic";

export default async function Pagina() {
  const sb = await criarClienteServidor();
  const { data: { user } } = await usuarioAtual(sb);
  const { data: eu } = await sb.from("profiles").select("perfil").eq("id", user?.id ?? "").single();
  if (eu?.perfil !== "diretor") redirect("/");
  const { data: lista } = await sb.from("profiles").select("id,nome,email,perfil,todas_obras,ativo,cargo,logistica").order("nome");
  return (
    <main className="wrap">
      <Link href="/perfil" className="voltar"><span aria-hidden>‹</span> Perfil</Link>
      <h2>Usuários</h2>
      <Usuarios lista={lista ?? []} />
    </main>
  );
}
