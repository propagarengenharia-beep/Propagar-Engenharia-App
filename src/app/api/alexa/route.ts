import { NextResponse, type NextRequest } from "next/server";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { SkillRequestSignatureVerifier, TimestampVerifier } from "ask-sdk-express-adapter";
import { SUPABASE_KEY, SUPABASE_URL } from "@/lib/supabase/config";
import { atender, type Banco, type Pedido } from "@/lib/alexa";
import type { Mat } from "@/lib/contagem";

// Endereço que a skill da Alexa chama. Sem login do app: quem prova que o pedido é da Amazon é a assinatura
// (certificado + hora) e o número da skill. No banco, entra com um usuário próprio, só de logística,
// e valem as mesmas regras de acesso (RLS) de qualquer pessoa.
// Variáveis na Netlify: ALEXA_SKILL_ID, ALEXA_LOGIN e ALEXA_SENHA (secreta).
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 10;

const assinatura = new SkillRequestSignatureVerifier();
const hora = new TimestampVerifier();
const PRAZO = 6500; // a Alexa desiste em cerca de 8 segundos

let sessao: { sb: SupabaseClient; ate: number } | null = null;
async function entrar() {
  if (sessao && sessao.ate > Date.now()) return sessao.sb;
  const login = process.env.ALEXA_LOGIN ?? "";
  const sb = createClient(SUPABASE_URL, SUPABASE_KEY, { auth: { persistSession: false, autoRefreshToken: false } });
  const r = await sb.auth.signInWithPassword({ email: login.includes("@") ? login : `${login}@propagar.app`, password: process.env.ALEXA_SENHA ?? "" });
  if (r.error) throw new Error("login da Alexa: " + r.error.message);
  sessao = { sb, ate: Date.now() + 30 * 60_000 };
  return sb;
}

const banco: Banco = {
  async materiais() {
    const r = await (await entrar()).from("materiais").select("id,nome,un,saldo").order("nome");
    if (r.error) throw new Error(r.error.message);
    return r.data.map((m) => ({ ...m, saldo: Number(m.saldo) })) as Mat[];
  },
  async gravar(cid, mat, q) {
    const r = await (await entrar()).rpc("gravar_contagem", { p_id: cid, p_material: mat.id, p_contado: q, p_visto: mat.saldo, p_origem: "alexa" });
    if (r.error) throw new Error(r.error.message);
    return { mudou: r.data === "mudou" };
  },
};

const falar = (text: string) => NextResponse.json({ version: "1.0", response: { outputSpeech: { type: "PlainText", text }, shouldEndSession: true } });

export async function POST(req: NextRequest) {
  const corpo = await req.text();
  let p: Pedido & { context?: { System?: { application?: { applicationId?: string } } } };
  try {
    await assinatura.verify(corpo, Object.fromEntries(req.headers));
    await hora.verify(corpo);
    p = JSON.parse(corpo);
    const skill = process.env.ALEXA_SKILL_ID;
    if (!skill || p.context?.System?.application?.applicationId !== skill) throw new Error("skill desconhecida");
  } catch (e) {
    console.warn("alexa recusado:", e instanceof Error ? e.message : e);
    return NextResponse.json({ erro: "pedido recusado" }, { status: 400 });
  }
  let relogio: ReturnType<typeof setTimeout> | undefined;
  try {
    const limite = new Promise<never>((_, nao) => { relogio = setTimeout(() => nao(new Error("demorou")), PRAZO); });
    return NextResponse.json(await Promise.race([atender(p, banco), limite]));
  } catch (e) {
    console.error("alexa", e);
    return falar("O estoque não respondeu agora. Confira no aplicativo se a última contagem entrou e tente de novo.");
  } finally {
    clearTimeout(relogio);
  }
}
