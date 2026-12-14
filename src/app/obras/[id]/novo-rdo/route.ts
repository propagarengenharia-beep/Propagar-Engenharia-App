import { NextResponse, type NextRequest } from "next/server";
import { criarClienteServidor } from "@/lib/supabase/server";

// Cria o rascunho do RDO de hoje (equipe copiada do último RDO) e abre o formulário.
export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const sb = await criarClienteServidor();
  const hoje = new Date(Date.now() - 3 * 3600e3).toISOString().slice(0, 10); // horário de Brasília
  const { data: ult } = await sb.from("rdos").select("mao_de_obra").eq("obra_id", id).order("data", { ascending: false }).limit(1).maybeSingle();
  const { data, error } = await sb.from("rdos")
    .insert({ obra_id: id, data: hoje, mao_de_obra: ult?.mao_de_obra ?? [], clima: { manha: "Ensolarado", tarde: "Ensolarado", praticavel: true } })
    .select("id").single();
  if (error || !data) return NextResponse.redirect(new URL(`/obras/${id}?erro=rdo`, req.url));
  return NextResponse.redirect(new URL(`/rdo/${data.id}`, req.url));
}
