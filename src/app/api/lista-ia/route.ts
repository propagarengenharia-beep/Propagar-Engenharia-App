import Anthropic from "@anthropic-ai/sdk";
import { NextResponse, type NextRequest } from "next/server";
import { criarClienteServidor, usuarioAtual } from "@/lib/supabase/server";

// Converte o pedido escrito/falado pelo encarregado numa lista de materiais,
// casando com o catálogo do estoque. A chave da API fica só no servidor
// (variável ANTHROPIC_API_KEY na Netlify). Sem chave, o app usa a busca simples.
export const maxDuration = 26;

const ESQUEMA = {
  type: "object",
  properties: {
    itens: {
      type: "array",
      items: {
        type: "object",
        properties: {
          id: { type: ["string", "null"], description: "id do catálogo, ou null se o material não estiver no catálogo" },
          nome: { type: "string" },
          un: { type: "string" },
          q: { type: "number" },
        },
        required: ["id", "nome", "un", "q"],
        additionalProperties: false,
      },
    },
  },
  required: ["itens"],
  additionalProperties: false,
};

type Item = { id: string | null; nome: string; un: string; q: number };

export async function POST(req: NextRequest) {
  const sb = await criarClienteServidor();
  const { data: u } = await usuarioAtual(sb);
  if (!u.user) return NextResponse.json({ erro: "login" }, { status: 401 });
  const { texto } = (await req.json().catch(() => ({}))) as { texto?: string };
  const pedido = String(texto ?? "").trim().slice(0, 2000);
  if (!pedido) return NextResponse.json({ itens: [] });
  if (!process.env.ANTHROPIC_API_KEY) return NextResponse.json({ itens: null, motivo: "sem_chave" });

  const { data: mats } = await sb.from("materiais").select("id,nome,un").order("nome");
  const catalogo = (mats ?? []).map((m) => ({ id: m.id, nome: m.nome, un: m.un }));
  const client = new Anthropic();
  try {
    const r = await client.beta.messages.create({
      model: "claude-opus-5-5",
      max_tokens: 4000,
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
      output_config: { effort: "low", format: { type: "json_schema", schema: ESQUEMA } },
      system:
        "Você monta listas de materiais de obra para uma construtora brasileira (reformas de apartamentos). " +
        "Converta o pedido escrito ou falado pelo encarregado numa lista. " +
        "Use o catálogo do estoque sempre que o material for o mesmo: devolva o id do catálogo e a unidade do catálogo, convertendo a quantidade se preciso. " +
        "Se o material não existir no catálogo, devolva id null, com nome curto e padronizado (ex.: 'Cimento CP II 50 kg') e unidade comum (un, saco, m², m³, barra, rolo, lata, kg, m). " +
        "Se a quantidade não estiver clara, estime uma quantidade razoável. Ignore palavras que não sejam materiais.",
      messages: [{ role: "user", content: "Catálogo: " + JSON.stringify(catalogo) + "\n\nPedido: " + pedido }],
    });
    if (r.stop_reason === "refusal") return NextResponse.json({ itens: null, motivo: "recusa" });
    const txt = r.content.find((b) => b.type === "text");
    const j = txt && txt.type === "text" ? (JSON.parse(txt.text) as { itens?: Item[] }) : null;
    const ids = new Set(catalogo.map((m) => m.id));
    const itens = (j?.itens ?? [])
      .filter((x) => x && String(x.nome ?? "").trim())
      .map((x) => ({
        id: x.id && ids.has(x.id) ? x.id : null,
        nome: String(x.nome).trim().slice(0, 80),
        un: String(x.un || "un").slice(0, 12),
        q: Math.max(1, Math.round(Number(x.q) || 1)),
      }));
    return NextResponse.json({ itens });
  } catch (e) {
    const motivo = e instanceof Anthropic.RateLimitError ? "limite" : e instanceof Anthropic.AuthenticationError ? "chave_invalida" : "erro";
    return NextResponse.json({ itens: null, motivo });
  }
}
