import { NextResponse, type NextRequest } from "next/server";
import { criarClienteServidor, usuarioAtual } from "@/lib/supabase/server";
import { enviarPush } from "@/lib/push";

// Cria o rascunho do RDO de hoje (equipe copiada do último RDO) e abre o formulário.
export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const sb = await criarClienteServidor();
  const hoje = new Date(Date.now() - 3 * 3600e3).toISOString().slice(0, 10); // horário de Brasília
  // Se eu já tenho um rascunho vazio desta obra hoje, abre ele em vez de criar outro
  // (evita RDOs em branco repetidos quando a página é recarregada ou o app volta do segundo plano).
  const uid = (await usuarioAtual(sb)).data.user?.id;
  const { data: meus } = await sb.from("rdos").select("id,rdo_fotos(id),rdo_atividades(atividade_id),rdo_notas(id)")
    .eq("obra_id", id).eq("data", hoje).eq("status", "rascunho").eq("criado_por", uid ?? "").order("criado_em", { ascending: false });
  const vazio = (meus ?? []).find((r) => !(r.rdo_notas ?? []).length && !(r.rdo_fotos ?? []).length && !(r.rdo_atividades ?? []).length);
  if (vazio) return NextResponse.redirect(new URL(`/rdo/${vazio.id}`, req.url));
  const { data: ult } = await sb.from("rdos").select("mao_de_obra").eq("obra_id", id).order("data", { ascending: false }).limit(1).maybeSingle();
  const { data, error } = await sb.from("rdos")
    .insert({ obra_id: id, data: hoje, mao_de_obra: ult?.mao_de_obra ?? [], clima: { manha: "Ensolarado", tarde: "Ensolarado", praticavel: true } })
    .select("id").single();
  if (error || !data) return NextResponse.redirect(new URL(`/obras/${id}?erro=rdo`, req.url));
  // Avisa a diretoria e os engenheiros que um relatório foi começado (sem atrasar a abertura mais que 3 s)
  await Promise.race([enviarPush(sb, "rdo_iniciado", data.id).catch(() => null), new Promise((r) => setTimeout(r, 3000))]);
  return NextResponse.redirect(new URL(`/rdo/${data.id}`, req.url));
}
