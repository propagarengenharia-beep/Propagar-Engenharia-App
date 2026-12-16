import Anthropic from "@anthropic-ai/sdk";
import { NextResponse, type NextRequest } from "next/server";
import { criarClienteServidor, usuarioAtual } from "@/lib/supabase/server";

// Converte o que a pessoa escreveu ou falou num checklist de tarefas da obra
// (pedido do usuário 16/12/2026, muito usado na finalização). A chave fica só no servidor.
// Sem chave ou com erro, o app separa o texto por linhas, vírgulas e ponto e vírgula.
export const maxDuration = 26;

const ESQUEMA = {
  type: "object",
  properties: { itens: { type: "array", items: { type: "string" } } },
  required: ["itens"],
  additionalProperties: false,
};

export async function POST(req: NextRequest) {
  const sb = await criarClienteServidor();
  const { data: u } = await usuarioAtual(sb);
  if (!u.user) return NextResponse.json({ erro: "login" }, { status: 401 });
  const { texto } = (await req.json().catch(() => ({}))) as { texto?: string };
  const pedido = String(texto ?? "").trim().slice(0, 4000);
  if (!pedido) return NextResponse.json({ itens: [] });
  if (!process.env.ANTHROPIC_API_KEY) return NextResponse.json({ itens: null, motivo: "sem_chave" });

  const client = new Anthropic();
  try {
    const r = await client.beta.messages.create({
      model: "claude-opus-5-5",
      max_tokens: 4000,
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
      output_config: { effort: "low", format: { type: "json_schema", schema: ESQUEMA } },
      system:
        "Você organiza checklists de obra para uma construtora brasileira (reformas de apartamentos). " +
        "Transforme o texto escrito ou falado pela equipe numa lista de tarefas a fazer. " +
        "Cada item é uma tarefa só, curta e clara, começando com verbo no infinitivo e dizendo o ambiente quando houver " +
        "(ex.: 'Trocar tomada quebrada da sala', 'Retocar pintura do teto do banheiro social'). " +
        "Separe tarefas que vieram juntas na mesma frase. Não repita tarefas. Mantenha a ordem em que foram ditas. " +
        "Ignore palavras que não sejam tarefas (cumprimentos, hesitações, comentários).",
      messages: [{ role: "user", content: pedido }],
    });
    if (r.stop_reason === "refusal") return NextResponse.json({ itens: null, motivo: "recusa" });
    const txt = r.content.find((b) => b.type === "text");
    const j = txt && txt.type === "text" ? (JSON.parse(txt.text) as { itens?: string[] }) : null;
    const itens = [...new Set((j?.itens ?? []).map((x) => String(x ?? "").trim().slice(0, 200)).filter(Boolean))].slice(0, 80);
    return NextResponse.json({ itens });
  } catch (e) {
    const motivo = e instanceof Anthropic.RateLimitError ? "limite" : e instanceof Anthropic.AuthenticationError ? "chave_invalida" : "erro";
    return NextResponse.json({ itens: null, motivo });
  }
}
