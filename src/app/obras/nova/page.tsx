import Link from "next/link";
import { redirect } from "next/navigation";
import { criarClienteServidor, usuarioAtual } from "@/lib/supabase/server";
import NovaObra from "./NovaObra";

export const dynamic = "force-dynamic";

export default async function Pagina() {
  const sb = await criarClienteServidor();
  const { data: { user } } = await usuarioAtual(sb);
  const { data: eu } = await sb.from("profiles").select("perfil").eq("id", user?.id ?? "").single();
  if (eu?.perfil !== "diretor") redirect("/");
  const [{ data: ult }, { data: engs }] = await Promise.all([
    sb.from("obras").select("numero").order("numero", { ascending: false }).limit(1).maybeSingle(),
    sb.from("profiles").select("nome").in("perfil", ["engenheiro", "diretor"]).eq("ativo", true).order("nome"),
  ]);
  return (
    <main className="wrap">
      <Link href="/obras" className="voltar"><span aria-hidden>‹</span> Obras</Link>
      <h2>Nova obra</h2>
      <NovaObra proximo={(ult?.numero ?? 0) + 1} engenheiros={(engs ?? []).map((e) => e.nome).filter(Boolean)} />
    </main>
  );
}
