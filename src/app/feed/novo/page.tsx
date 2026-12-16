import Link from "next/link";
import { redirect } from "next/navigation";
import { criarClienteServidor, usuarioAtual } from "@/lib/supabase/server";
import NovoPost from "./NovoPost";

export const dynamic = "force-dynamic";

export default async function Pagina({ searchParams }: { searchParams: Promise<{ obra?: string }> }) {
  const { obra } = await searchParams;
  const sb = await criarClienteServidor();
  const { data: { user } } = await usuarioAtual(sb);
  const { data: eu } = await sb.from("profiles").select("perfil").eq("id", user?.id ?? "").single();
  if (!eu || eu.perfil === "cliente" || eu.perfil === "arquiteta") redirect("/");
  const { data: obras } = await sb.from("obras").select("id,nome").eq("status", "andamento").order("numero", { ascending: false });
  return (
    <main className="wrap" style={{ maxWidth: 560 }}>
      <Link href="/feed" className="voltar"><span aria-hidden>‹</span> Feed</Link>
      <h2>Postar no feed</h2>
      <NovoPost obras={obras ?? []} obraInicial={obra ?? ""} />
    </main>
  );
}
