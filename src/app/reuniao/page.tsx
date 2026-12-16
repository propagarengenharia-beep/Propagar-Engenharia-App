import Link from "next/link";
import { redirect } from "next/navigation";
import { criarClienteServidor, usuarioAtual } from "@/lib/supabase/server";
import Reuniao from "./Reuniao";

export const dynamic = "force-dynamic";

export default async function Pagina() {
  const sb = await criarClienteServidor();
  const { data: { user } } = await usuarioAtual(sb);
  const { data: eu } = await sb.from("profiles").select("perfil").eq("id", user?.id ?? "").single();
  if (eu?.perfil !== "diretor") redirect("/");
  const [{ data: notas }, { data: obras }, { data: pessoas }] = await Promise.all([
    sb.from("reuniao_notas").select("id,texto,obra_id,urgente,criado_por,criado_em,tratado_em,reuniao_data,decisao").order("criado_em"),
    sb.from("obras").select("id,nome").eq("status", "andamento").order("numero", { ascending: false }),
    sb.from("profiles").select("id,nome"),
  ]);
  const pn = new Map((pessoas ?? []).map((p) => [p.id, p.nome]));
  return (
    <main className="wrap">
      <Link href="/perfil" className="voltar"><span aria-hidden>‹</span> Perfil</Link>
      <h2 style={{ marginBottom: 0 }}>Reunião de quinta</h2>
      <p className="meta" style={{ marginTop: 4 }}>Só a diretoria vê esta aba.</p>
      <Reuniao notas={(notas ?? []).map((n) => ({ ...n, autor: pn.get(n.criado_por) ?? "" }))} obras={obras ?? []} />
    </main>
  );
}
