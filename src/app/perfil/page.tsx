import Link from "next/link";
import { criarClienteServidor, usuarioAtual } from "@/lib/supabase/server";
import { urlsDeFoto } from "@/lib/avatar";
import MinhaFoto from "./MinhaFoto";
import Sair from "../Sair";
import Notificacoes from "../Notificacoes";

export const dynamic = "force-dynamic";

export default async function Perfil() {
  const sb = await criarClienteServidor();
  const { data: { user } } = await usuarioAtual(sb);
  const { data: eu } = await sb.from("profiles").select("id,nome,perfil,foto,logistica").eq("id", user?.id ?? "").single();
  const url = eu ? (await urlsDeFoto(sb, [eu])).get(eu.id) : undefined;
  return (
    <main className="wrap">
      <h2>Meu perfil</h2>
      <p className="meta" style={{ marginTop: -8 }}>Login: {(user?.email ?? "").replace(/@propagar\.app$/, "")}</p>
      <MinhaFoto id={eu?.id ?? ""} nome={eu?.nome ?? ""} url={url} />
      <Notificacoes />
      {(() => {
        // Lista de atalhos em caixa; "Mudar senha" fica aqui para todos, em vez do formulário sempre aberto.
        const gestao = eu?.perfil === "diretor";
        const logistica = !gestao && (eu?.perfil === "logistica" || eu?.logistica);
        const itens = gestao
          ? [["/reuniao", "Reunião de quinta"], ["/obras/nova", "Nova obra"], ["/usuarios", "Usuários (logins e senhas)"], ["/estoque", "Estoque"], ["/config", "Configurações (IA e notificações)"], ["/perfil/senha", "Mudar minha senha"]]
          : logistica ? [["/estoque", "Estoque"], ["/perfil/senha", "Mudar minha senha"]] : [["/perfil/senha", "Mudar minha senha"]];
        const titulo = gestao ? "Gestão" : logistica ? "Logística" : "Conta";
        return (
          <div className="card" style={{ padding: 0, overflow: "hidden" }}>
            <h3 style={{ margin: 0, padding: "14px 16px 6px" }}>{titulo}</h3>
            {itens.map(([h, r]) => (
              <Link key={h} href={h} style={{ display: "flex", alignItems: "center", minHeight: 52, padding: "14px 16px", borderTop: "1px solid var(--line)", textDecoration: "none", fontWeight: 600 }}><span style={{ flex: 1 }}>{r}</span><span aria-hidden="true">›</span></Link>
            ))}
          </div>
        );
      })()}
      <div style={{ textAlign: "center", marginTop: 8 }}><Sair /></div>
    </main>
  );
}
