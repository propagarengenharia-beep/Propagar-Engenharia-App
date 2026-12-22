import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { criarClienteServidor, usuarioAtual } from "@/lib/supabase/server";
import EditarObra from "./EditarObra";
import PessoasObra from "./PessoasObra";

export const dynamic = "force-dynamic";

export default async function Pagina({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const sb = await criarClienteServidor();
  const { data: { user } } = await usuarioAtual(sb);
  const [{ data: eu }, { data: o }, { data: engs }, { data: pessoas }, { data: membros }] = await Promise.all([
    sb.from("profiles").select("perfil").eq("id", user?.id ?? "").single(),
    sb.from("obras").select("id,numero,nome,cliente,endereco,apto,status,responsavel_nome,dropbox_pasta,contrato_assinado,foto").eq("id", id).single(),
    sb.from("profiles").select("nome").in("perfil", ["engenheiro", "diretor"]).eq("ativo", true).order("nome"),
    sb.from("profiles").select("id,nome,perfil,cargo").eq("ativo", true).order("nome"),
    sb.from("obra_membros").select("user_id").eq("obra_id", id),
  ]);
  if (eu?.perfil !== "diretor") redirect(`/obras/${id}`);
  if (!o) notFound();
  return (
    <main className="wrap">
      <Link href={`/obras/${id}`} className="voltar"><span aria-hidden>‹</span> Voltar para a obra</Link>
      <h2>Editar obra {String(o.numero).padStart(2, "0")}</h2>
      <EditarObra obra={o} engenheiros={(engs ?? []).map((e) => e.nome).filter(Boolean)} />
      <PessoasObra obraId={o.id} pessoas={pessoas ?? []} membros={(membros ?? []).map((m) => m.user_id)} responsavel={o.responsavel_nome ?? ""} />
    </main>
  );
}
