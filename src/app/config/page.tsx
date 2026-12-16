import Link from "next/link";
import { redirect } from "next/navigation";
import { criarClienteServidor, usuarioAtual } from "@/lib/supabase/server";
import GerarChaves from "./GerarChaves";

export const dynamic = "force-dynamic";

// Tela da diretoria para ligar a IA e as notificações (chaves ficam só na Netlify).
export default async function Config() {
  const sb = await criarClienteServidor();
  const { data: { user } } = await usuarioAtual(sb);
  const { data: eu } = await sb.from("profiles").select("perfil").eq("id", user?.id ?? "").single();
  if (eu?.perfil !== "diretor") redirect("/");
  const ia = !!process.env.ANTHROPIC_API_KEY;
  const push = !!process.env.VAPID_PRIVATE_KEY && !!process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
  const st = (ok: boolean) => <b style={{ color: ok ? "var(--ok)" : "var(--bad)" }}>{ok ? "Ligado" : "Desligado"}</b>;
  return (
    <main className="wrap">
      <Link href="/perfil" className="voltar"><span aria-hidden>‹</span> Perfil</Link>
      <h2>Configurações</h2>
      <div className="card">
        <div>Lista de material com IA: {st(ia)}</div>
        <div>Notificações no celular: {st(push)}</div>
      </div>
      <div className="card">
        <h3 style={{ marginTop: 0 }}>Como ligar</h3>
        <p style={{ marginTop: 0 }}>As chaves são coladas na Netlify (site propagar-engenharia-app → Site configuration → Environment variables → Add a variable). Depois de salvar, vá em Deploys → Trigger deploy → Deploy site.</p>
        <p><b>Notificações:</b> toque em &quot;Gerar chaves&quot; abaixo. Elas são criadas aqui no seu aparelho e não são salvas em lugar nenhum. Cole as duas na Netlify com os nomes indicados.</p>
        <GerarChaves />
        <p style={{ marginTop: 16 }}><b>IA:</b> crie uma chave em console.anthropic.com → API Keys → Create Key (precisa ter crédito na conta) e cole na Netlify com o nome <code>ANTHROPIC_API_KEY</code>. Cada pedido gerado pela IA custa poucos centavos.</p>
      </div>
    </main>
  );
}
