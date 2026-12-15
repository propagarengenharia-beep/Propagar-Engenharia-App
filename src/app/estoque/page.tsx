import Link from "next/link";
import { criarClienteServidor, usuarioAtual } from "@/lib/supabase/server";
import Estoque from "./Estoque";

export const dynamic = "force-dynamic";

export default async function Pagina() {
  const sb = await criarClienteServidor();
  const { data: { user } } = await usuarioAtual(sb);
  const { data: eu } = await sb.from("profiles").select("perfil,logistica").eq("id", user?.id ?? "").single();
  const { data: mats } = await sb.from("materiais").select("id,nome,un,saldo,local,foto_path").order("nome");
  const paths = (mats ?? []).filter((m) => m.foto_path).map((m) => m.foto_path as string);
  const signed = paths.length ? (await sb.storage.from("fotos").createSignedUrls(paths, 3600)).data ?? [] : [];
  const url = new Map(paths.map((p, k) => [p, signed[k]?.signedUrl ?? ""]));
  return (
    <main className="wrap">
      <h2>Estoque do galpão</h2>
      <Estoque mats={(mats ?? []).map((m) => ({ id: m.id, nome: m.nome, un: m.un, saldo: Number(m.saldo), local: m.local ?? "", foto: m.foto_path ? url.get(m.foto_path) ?? "" : "" }))}
        edita={["diretor", "logistica"].includes(eu?.perfil ?? "") || !!eu?.logistica} />
    </main>
  );
}
