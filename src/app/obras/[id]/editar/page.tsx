import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { criarClienteServidor, usuarioAtual } from "@/lib/supabase/server";
import EditarObra from "./EditarObra";

export const dynamic = "force-dynamic";

export default async function Pagina({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const sb = await criarClienteServidor();
  const { data: { user } } = await usuarioAtual(sb);
  const [{ data: eu }, { data: o }, { data: engs }] = await Promise.all([
    sb.from("profiles").select("perfil").eq("id", user?.id ?? "").single(),
    sb.from("obras").select("id,numero,nome,cliente,endereco,apto,status,responsavel_nome,dropbox_pasta,contrato_assinado,foto").eq("id", id).single(),
    sb.from("profiles").select("nome").in("perfil", ["engenheiro", "diretor"]).eq("ativo", true).order("nome"),
  ]);
  if (eu?.perfil !== "diretor") redirect(`/obras/${id}`);
  if (!o) notFound();
  return (
    <main className="wrap">
      <Link href={`/obras/${id}`} className="voltar"><span aria-hidden>‹</span> Voltar para a obra</Link>
      <h2>Editar obra {String(o.numero).padStart(2, "0")}</h2>
      <EditarObra obra={o} engenheiros={(engs ?? []).map((e) => e.nome).filter(Boolean)} />
    </main>
  );
}
