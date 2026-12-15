import Link from "next/link";
import { criarClienteServidor } from "@/lib/supabase/server";
import { RDO_ST, rdoSt, numObra } from "@/lib/rdoStatus";

export const dynamic = "force-dynamic";

type Linha = { id: string; obra_id: string; data: string; status: string; num: number; fotos: number };
const PASSO = 50;

// Lista geral de relatórios, como a aba "Relatórios" do Diário de Obra:
// total no topo, totais por status (toque para filtrar), uma linha por RDO com data, nº na obra, obra, cliente, status e fotos.
export default async function Relatorios({ searchParams }: { searchParams: Promise<{ st?: string; o?: string; n?: string }> }) {
  const q = await searchParams;
  const st = q.st && RDO_ST[q.st] ? q.st : "";
  const obraF = q.o ?? "";
  const lim = Math.min(Math.max(Number(q.n) || PASSO, PASSO), 1000);
  const sb = await criarClienteServidor();
  const { data: obras } = await sb.from("obras").select("id,numero,nome,cliente,status").order("numero", { ascending: false });
  const obraDe = new Map((obras ?? []).map((o) => [o.id, o]));

  const base = () => { let x = sb.from("rdos_lista").select("id", { count: "exact", head: true }); if (obraF) x = x.eq("obra_id", obraF); return x; };
  const contagens = await Promise.all(Object.keys(RDO_ST).map((s) => base().eq("status", s)));
  const cont: Record<string, number> = {};
  Object.keys(RDO_ST).forEach((s, k) => (cont[s] = contagens[k].count ?? 0));
  const total = Object.values(cont).reduce((a, b) => a + b, 0);

  let lq = sb.from("rdos_lista").select("id,obra_id,data,status,num,fotos").order("data", { ascending: false }).order("criado_em", { ascending: false }).limit(lim);
  if (obraF) lq = lq.eq("obra_id", obraF);
  if (st) lq = lq.eq("status", st);
  const { data: lista } = await lq.returns<Linha[]>();
  const qtdFiltro = st ? cont[st] : total;

  const url = (m: { st?: string; o?: string; n?: number }) => {
    const p = new URLSearchParams();
    const s2 = m.st ?? st, o2 = m.o ?? obraF;
    if (s2) p.set("st", s2);
    if (o2) p.set("o", o2);
    if (m.n) p.set("n", String(m.n));
    const t = p.toString();
    return "/relatorios" + (t ? "?" + t : "");
  };
  const dBR = (d: string) => d.split("-").reverse().join("/");
  const chip = (s: string, rot: string, n: number, cor?: string) => (
    <Link href={url({ st: s })} replace style={{ display: "inline-flex", alignItems: "center", gap: 6, padding: "6px 12px", borderRadius: 999, textDecoration: "none", fontSize: 14, whiteSpace: "nowrap",
      border: "1px solid " + (st === s ? "var(--ink)" : "var(--line)"), fontWeight: st === s ? 700 : 500, color: "inherit", background: st === s ? "var(--card)" : "transparent" }}>
      {cor && <span style={{ width: 12, height: 12, borderRadius: 999, background: cor }} />}{rot} ({n.toLocaleString("pt-BR")})
    </Link>
  );

  return (
    <main className="wrap">
      <nav className="abas">
        <Link href="/obras">Obras</Link>
        <Link href="/relatorios" className="on">Relatórios</Link>
      </nav>
      <h2 style={{ marginBottom: 8 }}>Relatórios ({total.toLocaleString("pt-BR")})</h2>
      <div style={{ display: "flex", gap: 8, overflowX: "auto", paddingBottom: 6 }}>
        {chip("", "Todos", total)}
        {Object.entries(RDO_ST).map(([s, v]) => <span key={s}>{chip(s, v.nome, cont[s], v.cor)}</span>)}
      </div>
      <form action="/relatorios" style={{ display: "flex", gap: 8, margin: "8px 0 12px" }}>
        {st && <input type="hidden" name="st" value={st} />}
        <select name="o" defaultValue={obraF} aria-label="Filtrar por obra" style={{ flex: 1 }}>
          <option value="">Todas as obras</option>
          {(obras ?? []).map((o) => <option key={o.id} value={o.id}>{o.nome}{o.status !== "andamento" ? " (encerrada)" : ""}</option>)}
        </select>
        <button type="submit">Filtrar</button>
      </form>
      {(lista ?? []).length === 0 && <p className="meta">Nenhum relatório {st ? `"${rdoSt(st).nome}"` : ""} {obraF ? "nesta obra" : ""}.</p>}
      <div className="card" style={{ padding: 0, overflow: "hidden" }}>
        {(lista ?? []).map((r, k) => {
          const o = obraDe.get(r.obra_id);
          const s = rdoSt(r.status);
          return (
            <Link key={r.id} href={`/rdo/${r.id}`} prefetch={false}
              style={{ display: "flex", gap: 10, padding: "12px 14px", textDecoration: "none", color: "inherit", borderTop: k ? "1px solid var(--line)" : 0 }}>
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true" style={{ flex: "0 0 auto", marginTop: 2, color: "var(--mute)" }}>
                <rect x="5" y="4" width="14" height="17" rx="2" /><path d="M9 4V3h6v1" /><path d="M9 10h6M9 14h6" />
              </svg>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ fontWeight: 700, fontSize: 16 }}>{dBR(r.data)} <span style={{ marginLeft: 14 }}>nº {r.num}</span></div>
                <div style={{ fontWeight: 600, textTransform: "uppercase", fontSize: 14, marginTop: 2, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                  {o ? numObra(o.numero) : r.obra_id}
                </div>
                <div className="meta" style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{o?.cliente ?? ""}</div>
              </div>
              <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-end", gap: 8, flex: "0 0 auto" }}>
                <span style={{ background: s.cor, color: "#fff", fontWeight: 700, fontSize: 13, borderRadius: 6, padding: "3px 9px" }}>{s.nome}</span>
                <span className="meta" style={{ display: "flex", alignItems: "center", gap: 4 }}>
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="M4 8h3l2-3h6l2 3h3v11H4z" /><circle cx="12" cy="13" r="3.5" /></svg>
                  {r.fotos}
                </span>
              </div>
            </Link>
          );
        })}
      </div>
      {qtdFiltro > lim && <Link href={url({ n: lim + PASSO })} replace scroll={false} className="card" style={{ display: "block", textAlign: "center", fontWeight: 700 }}>Ver mais ({(qtdFiltro - lim).toLocaleString("pt-BR")} restantes)</Link>}
    </main>
  );
}
