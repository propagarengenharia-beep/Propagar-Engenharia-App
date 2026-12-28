import Link from "next/link";
import { criarClienteServidor, usuarioAtual } from "@/lib/supabase/server";
import Estoque from "./Estoque";

export const dynamic = "force-dynamic";

export default async function Pagina() {
  const sb = await criarClienteServidor();
  const { data: { user } } = await usuarioAtual(sb);
  const { data: eu } = await sb.from("profiles").select("perfil,logistica").eq("id", user?.id ?? "").single();
  const { data: mats } = await sb.from("materiais").select("id,nome,un,saldo,local,foto_path").order("nome");
  // Última contagem de cada material (tabela da migration 0028; sem ela, a tela segue igual)
  const { data: conts } = await sb.from("contagens").select("material_id,em,origem").order("em", { ascending: false }).limit(1000);
  const ultima = new Map<string, string>();
  for (const c of conts ?? []) if (!ultima.has(c.material_id)) ultima.set(c.material_id,
    `Contado em ${new Date(c.em).toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" })}${c.origem === "alexa" ? " pela Alexa" : ""}`);
  const paths = (mats ?? []).filter((m) => m.foto_path).map((m) => m.foto_path as string);
  const signed = paths.length ? (await sb.storage.from("fotos").createSignedUrls(paths, 3600)).data ?? [] : [];
  const url = new Map(paths.map((p, k) => [p, signed[k]?.signedUrl ?? ""]));
  return (
    <main className="wrap">
      <h2>Estoque do galpão</h2>
      <Estoque mats={(mats ?? []).map((m) => ({ id: m.id, nome: m.nome, un: m.un, saldo: Number(m.saldo), local: m.local ?? "", contado: ultima.get(m.id) ?? "", foto: m.foto_path ? url.get(m.foto_path) ?? "" : "" }))}
        edita={["diretor", "logistica"].includes(eu?.perfil ?? "") || !!eu?.logistica} />
    </main>
  );
}
