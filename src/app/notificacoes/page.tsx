import { criarClienteServidor, usuarioAtual } from "@/lib/supabase/server";
import ListaNotif from "./ListaNotif";

export const dynamic = "force-dynamic";

// Tela de notificações (pedido do usuário 22/12/2026): tudo que a pessoa foi avisada, mesmo sem o push ligado no celular.
export default async function Pagina() {
  const sb = await criarClienteServidor();
  const { data: { user } } = await usuarioAtual(sb);
  const [{ data: lista }, { data: pessoas }] = await Promise.all([
    sb.from("notificacoes").select("id,evento,titulo,corpo,url,por,em,lida_em").eq("user_id", user?.id ?? "").order("em", { ascending: false }).limit(80),
    sb.from("perfis_pub").select("id,nome"),
  ]);
  const nome = new Map((pessoas ?? []).map((p) => [p.id, p.nome]));
  return (
    <main className="wrap" style={{ maxWidth: 560 }}>
      <h2 style={{ marginTop: 0 }}>Notificações</h2>
      <ListaNotif itens={(lista ?? []).map((n) => ({ ...n, porNome: n.por ? nome.get(n.por) ?? "" : "" }))} />
    </main>
  );
}
