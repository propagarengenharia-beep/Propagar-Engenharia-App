import Link from "next/link";
import { criarClienteServidor } from "@/lib/supabase/server";
import { urlsDeFoto } from "@/lib/avatar";
import MinhaFoto from "./MinhaFoto";
import Senha from "./Senha";

export const dynamic = "force-dynamic";

export default async function Perfil() {
  const sb = await criarClienteServidor();
  const { data: { user } } = await sb.auth.getUser();
  const { data: eu } = await sb.from("profiles").select("id,nome,perfil,foto").eq("id", user?.id ?? "").single();
  const url = eu ? (await urlsDeFoto(sb, [eu])).get(eu.id) : undefined;
  return (
    <main className="wrap">
      <Link href="/" className="meta">‹ Voltar</Link>
      <h2>Meu perfil</h2>
      <p className="meta" style={{ marginTop: -8 }}>Login: {(user?.email ?? "").replace(/@propagar\.app$/, "")}</p>
      <MinhaFoto id={eu?.id ?? ""} nome={eu?.nome ?? ""} url={url} />
      <Senha />
    </main>
  );
}
