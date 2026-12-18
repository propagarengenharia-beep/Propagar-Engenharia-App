import Link from "next/link";
import { criarClienteServidor, usuarioAtual } from "@/lib/supabase/server";
import Lista from "./Lista";
import type { Sol } from "@/lib/solic";

export const dynamic = "force-dynamic";

export default async function Solicitacoes({ searchParams }: { searchParams: Promise<{ v?: string; d?: string }> }) {
  const { v, d } = await searchParams;
  const sb = await criarClienteServidor();
  const { data: { user } } = await usuarioAtual(sb);
  const { data: eu } = await sb.from("profiles").select("perfil,nome,logistica").eq("id", user?.id ?? "").single();
  const [{ data: sols }, { data: obras }, { data: itens }, { data: mats }, { data: evs }, { data: pessoas }] = await Promise.all([
    sb.from("solicitacoes").select("id,num,tipo,obra_id,status,precisa_ate,obs,criado_em,urgente_em,anexos,criado_por,subtipo").order("criado_em"),
    sb.from("obras").select("id,nome,apto,endereco,responsavel_nome"),
    sb.from("solicitacao_itens").select("solicitacao_id,material_id,qtd"),
    sb.from("materiais").select("id,nome,un,local"),
    sb.from("solicitacao_eventos").select("id,solicitacao_id,status,em,por,foto_path,lat,lng,extra").order("em"),
    sb.from("profiles").select("id,nome,tel,perfil"),
  ]);
  const anexoPaths = (sols ?? []).flatMap((s) => ((s.anexos ?? []) as { path: string }[]).map((a) => a.path));
  const paths = [...(evs ?? []).filter((e) => e.foto_path).map((e) => e.foto_path as string), ...anexoPaths];
  const signed = paths.length ? (await sb.storage.from("fotos").createSignedUrls(paths, 3600)).data ?? [] : [];
  const url = new Map(paths.map((p, k) => [p, signed[k]?.signedUrl ?? ""]));
  const pnome = new Map((pessoas ?? []).map((p) => [p.id, p.nome]));
  const lista = (sols ?? []).map((s: Sol & { anexos?: { path: string; tipo: string; nome?: string }[] }) => {
    const o = (obras ?? []).find((x) => x.id === s.obra_id);
    const norm = (x: string) => x.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
    const eng = o?.responsavel_nome ? (pessoas ?? []).find((p) => p.nome && norm(p.nome).split(" ")[0] === norm(o.responsavel_nome).split(" ")[0]) : undefined;
    return {
      ...s,
      anexos: (s.anexos ?? []).map((a) => ({ tipo: a.tipo, url: url.get(a.path) ?? "", nome: a.nome ?? "" })).filter((a) => a.url),
      obra: { nome: o?.nome ?? s.obra_id, apto: o?.apto ?? "", end: o?.endereco ?? "", resp: o?.responsavel_nome ?? "", tel: eng?.tel ?? "" },
      itens: (itens ?? []).filter((i) => i.solicitacao_id === s.id).map((i) => {
        const m = (mats ?? []).find((x) => x.id === i.material_id);
        return { nome: m?.nome ?? "?", un: m?.un ?? "", local: m?.local ?? "", qtd: Number(i.qtd) };
      }),
      eventos: (evs ?? []).filter((e) => e.solicitacao_id === s.id).map((e) => ({
        id: e.id, status: e.status, em: e.em, por: pnome.get(e.por) ?? "", foto: e.foto_path ? url.get(e.foto_path) ?? "" : "",
        mapa: e.lat != null ? `https://maps.google.com/?q=${e.lat},${e.lng}` : "",
        obs: (e.extra as { obs?: string } | null)?.obs ?? "",
        mudancas: ((e.extra as { mudancas?: string[] } | null)?.mudancas ?? []) as string[],
      })),
    };
  });
  return (
    <main className="wrap">
      <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
        <h2 style={{ flex: 1 }}>Pedidos e materiais</h2>
        <Link href="/estoque" className="card" style={{ margin: 0, padding: "0 16px", minHeight: 46, display: "flex", alignItems: "center", fontWeight: 700 }}>Estoque</Link>
      </div>
      <Lista lista={lista} eu={user?.id ?? ""} perfil={eu?.perfil ?? ""} logistica={!!eu?.logistica} ver={v === "feitos" ? "feitos" : "abertos"} destaque={d ?? ""} />
    </main>
  );
}
