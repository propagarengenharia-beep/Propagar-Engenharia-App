import Link from "next/link";
import { criarClienteServidor } from "@/lib/supabase/server";
import ListaAssist, { type ResumoAssist } from "./ListaAssist";

export const dynamic = "force-dynamic";

// Assistência técnica: diário separado das obras, depois da entrega (pedido do usuário 16/12/2026).
export default async function Assistencias() {
  const sb = await criarClienteServidor();
  const [{ data: as }, { data: regs }, { data: chk }] = await Promise.all([
    sb.from("assistencias").select("id,num,obra,cliente,descricao,status,criado_em,concluida_em").order("num", { ascending: false }),
    sb.from("assist_registros").select("assist_id,em,midias"),
    sb.from("obra_checklist").select("assist_id,feito_em").not("assist_id", "is", null),
  ]);
  const lista: ResumoAssist[] = (as ?? []).map((a) => {
    const rs = (regs ?? []).filter((r) => r.assist_id === a.id);
    const cs = (chk ?? []).filter((c) => c.assist_id === a.id);
    const ult = rs.reduce((m, r) => (r.em > m ? r.em : m), a.criado_em as string);
    return {
      id: a.id, num: a.num, obra: a.obra, cliente: a.cliente ?? "", descricao: a.descricao ?? "", status: a.status,
      ultimo: ult, registros: rs.length, fotos: rs.reduce((n, r) => n + ((r.midias as unknown[]) ?? []).length, 0),
      chkTotal: cs.length, chkFeitos: cs.filter((c) => c.feito_em).length,
    };
  });

  return (
    <main className="wrap">
      <h2 style={{ marginTop: 0 }}>Assistência técnica</h2>
      <Link href="/assistencia/nova" className="btn-caixa acc" style={{ minHeight: 56, fontSize: 17, color: "#000", marginBottom: 12 }}>+ Nova assistência</Link>
      <ListaAssist lista={lista} />
    </main>
  );
}
