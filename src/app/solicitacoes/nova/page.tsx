import Link from "next/link";
import { criarClienteServidor } from "@/lib/supabase/server";
import Nova from "./Nova";

export const dynamic = "force-dynamic";

export default async function Pagina({ searchParams }: { searchParams: Promise<{ tipo?: string; obra?: string }> }) {
  const { tipo, obra } = await searchParams;
  const t = tipo === "retirada" || tipo === "organizacao" ? tipo : "material";
  const sb = await criarClienteServidor();
  const [{ data: obras }, { data: mats }] = await Promise.all([
    sb.from("obras").select("id,nome").eq("status", "andamento").order("numero", { ascending: false }),
    sb.from("materiais").select("id,nome,un,saldo").order("nome"),
  ]);
  return (
    <main className="wrap">
      <Link href="/solicitacoes" className="voltar"><span aria-hidden>‹</span> Solicitações</Link>
      <Nova tipo={t} obras={obras ?? []} mats={(mats ?? []).map((m) => ({ ...m, saldo: Number(m.saldo) }))} obraInicial={obra ?? ""} />
    </main>
  );
}
