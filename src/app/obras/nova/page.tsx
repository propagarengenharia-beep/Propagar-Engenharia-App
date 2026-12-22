import Link from "next/link";
import { redirect } from "next/navigation";
import { criarClienteServidor, usuarioAtual } from "@/lib/supabase/server";
import NovaObra from "./NovaObra";

export const dynamic = "force-dynamic";

export default async function Pagina({ searchParams }: { searchParams: Promise<{ orc?: string }> }) {
  const { orc } = await searchParams;
  const sb = await criarClienteServidor();
  const { data: { user } } = await usuarioAtual(sb);
  const { data: eu } = await sb.from("profiles").select("perfil").eq("id", user?.id ?? "").single();
  if (eu?.perfil !== "diretor") redirect("/");
  const [{ data: ult }, { data: engs }, { data: o }] = await Promise.all([
    sb.from("obras").select("numero").order("numero", { ascending: false }).limit(1).maybeSingle(),
    sb.from("profiles").select("nome").in("perfil", ["engenheiro", "diretor"]).eq("ativo", true).order("nome"),
    orc ? sb.from("orcamentos").select("id,num,cliente,endereco,obra_id").eq("id", orc).maybeSingle() : Promise.resolve({ data: null }),
  ]);
  return (
    <main className="wrap">
      <Link href="/obras" className="voltar"><span aria-hidden>‹</span> Obras</Link>
      <h2>Nova obra</h2>
      {o && !o.obra_id && <p className="meta">Vindo do orçamento nº {o.num}: as fotos e arquivos da visita ficam ligados à obra.</p>}
      <NovaObra proximo={(ult?.numero ?? 0) + 1} engenheiros={(engs ?? []).map((e) => e.nome).filter(Boolean)}
        orc={o && !o.obra_id ? { id: o.id, cliente: o.cliente, endereco: o.endereco } : undefined} />
    </main>
  );
}
