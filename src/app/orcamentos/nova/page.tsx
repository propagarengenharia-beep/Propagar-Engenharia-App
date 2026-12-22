import Link from "next/link";
import { criarClienteServidor } from "@/lib/supabase/server";
import NovoOrc from "./NovoOrc";

export const dynamic = "force-dynamic";

export default async function Nova() {
  const sb = await criarClienteServidor();
  const { data: equipe } = await sb.from("profiles").select("id,nome").in("perfil", ["diretor", "engenheiro", "encarregado", "logistica"]).eq("ativo", true).order("nome");
  return (
    <main className="wrap">
      <Link href="/orcamentos" className="voltar"><span aria-hidden>‹</span> Orçamentos</Link>
      <h2>Nova solicitação de orçamento</h2>
      <NovoOrc equipe={equipe ?? []} />
    </main>
  );
}
