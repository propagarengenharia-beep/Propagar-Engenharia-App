// Nova obra › "Ler contrato e orçamento com IA".
// Função de FUNDO da Netlify (até 15 min): a tela grava uma linha em obra_ia_leituras, sobe os arquivos
// para o storage e chama esta função; aqui lemos os arquivos, pedimos ao Claude as etapas, pesos e
// atividades e gravamos o resultado na mesma linha. Tudo com o login de quem pediu (RLS vale).
import Anthropic from "@anthropic-ai/sdk";
import { createClient } from "@supabase/supabase-js";
import ExcelJS from "exceljs";

const URL_SB = process.env.NEXT_PUBLIC_SUPABASE_URL || "https://eswywqfcmdsfkrmsdhqe.supabase.co";
const KEY_SB = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || "sb_publishable_gENwN4LOMwkYYlmlxOMo-g_yWhpOEO2";

const PADRAO = [
  ["Serviços técnicos", 9.3, "ART, laudo e aprovação no condomínio, placa, projetos impressos, acompanhamento técnico mensal"],
  ["Proteção, mobilização e limpeza", 5.5, "isolamento e proteção, ferramentas e EPIs, limpeza durante a obra"],
  ["Demolições", 8.8, "demolições por ambiente, retirada de entulho e caçambas"],
  ["Construção civil", 24.7, "alvenaria, regularização, impermeabilização, revestimentos e porcelanato, bancadas, vinílico, rodapés e soleiras"],
  ["Drywall e gesso", 8.8, "forros, sancas, cortineiros, fechamentos"],
  ["Elétrica e iluminação", 17.7, "infraestrutura, fiação, tomadas, quadro, rede, câmeras, luminárias e LED"],
  ["Hidráulica e metais", 5.5, "pontos de água e esgoto, drenos do ar, louças e metais"],
  ["Pintura", 15.5, "preparação, massa, demãos, retoques"],
  ["Serviços finais", 2.8, "rejunte, limpeza grossa de entrega"],
  ["Diversos", 1.4, "boiserie, molduras, acessórios"],
  ["Obra comercial", 0, "itens específicos de obra comercial"],
];

const ESQUEMA = {
  type: "object",
  properties: {
    cliente: { type: ["string", "null"] },
    endereco: { type: ["string", "null"] },
    apto: { type: ["string", "null"] },
    valor_contrato: { type: ["number", "null"], description: "valor total do contrato em reais" },
    etapas: {
      type: "array",
      items: {
        type: "object",
        properties: {
          desc: { type: "string" },
          peso: { type: "number", description: "% da etapa na obra; a soma de todas = 100" },
          ativs: { type: "array", items: { type: "string" } },
        },
        required: ["desc", "peso", "ativs"],
        additionalProperties: false,
      },
    },
    observacao: { type: "string", description: "1 a 3 frases em português: de onde vieram os pesos e o que conferir" },
  },
  required: ["cliente", "endereco", "apto", "valor_contrato", "etapas", "observacao"],
  additionalProperties: false,
};

const SISTEMA =
  "Você prepara o cadastro de uma obra de reforma (apartamentos e salas comerciais em Brasília) para o app de diário de obra de uma construtora. " +
  "Recebe o contrato e/ou a planilha de orçamento (ORC) e devolve as etapas da obra, o peso de cada etapa e as atividades de cada etapa.\n\n" +
  "Etapas padrão da empresa (use estes nomes e esta ordem; omita as que a obra não tem; só crie etapa nova se o orçamento tiver algo que não caiba em nenhuma):\n" +
  PADRAO.map(([d, p, s], i) => `${i + 1}. ${d} (peso médio ${p}%): ${s}`).join("\n") +
  "\n\nPESOS: se houver planilha de orçamento, o peso de cada etapa é o total da etapa na planilha dividido pela soma das etapas (use a coluna de total ou de %, sem contar BDI, impostos ou desconto como etapa). " +
  "O contrato costuma ter preço global sem valor por item: aí use as etapas e o escopo do contrato, com os pesos médios acima ajustados ao tamanho de cada etapa no escopo. " +
  "Os pesos têm uma casa decimal e somam exatamente 100.\n" +
  "ATIVIDADES: de 2 a 10 por etapa, frases curtas (até 60 caracteres) que o engenheiro marca como feitas no diário. Separe por ambiente quando o escopo separa (ex.: 'Revestimento: banheiro suíte'). " +
  "Use o escopo do contrato e as linhas da planilha; não invente serviço que não está nos documentos. Em Serviços técnicos inclua 'Acompanhamento técnico' quando houver.\n" +
  "CLIENTE, ENDEREÇO, APTO E VALOR: copie do contrato quando houver (valor = preço total do contrato; se só houver orçamento, o total do orçamento). Se não achar, null.";

async function textoDaPlanilha(buf: ArrayBuffer): Promise<string> {
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.load(buf);
  const abas = [...wb.worksheets].sort((a, b) => Number(/orc|resumo|or[çc]amento/i.test(b.name)) - Number(/orc|resumo|or[çc]amento/i.test(a.name)));
  let out = "";
  for (const ws of abas) {
    if (ws.state && ws.state !== "visible") continue;
    let aba = `\n### Aba: ${ws.name}\n`;
    ws.eachRow({ includeEmpty: false }, (row) => {
      const cels: string[] = [];
      row.eachCell({ includeEmpty: false }, (c) => {
        let t = "";
        try { t = (c.text ?? "").toString(); } catch { t = String(c.value ?? ""); }
        t = t.replace(/\s+/g, " ").trim();
        if (t) cels.push(t);
      });
      if (cels.length) aba += cels.join(" | ") + "\n";
    });
    out += aba.slice(0, 60000);
    if (out.length > 150000) break;
  }
  return out.slice(0, 150000);
}

export default async (req: Request) => {
  const token = (req.headers.get("authorization") || "").replace(/^Bearer\s+/i, "");
  const { id } = (await req.json().catch(() => ({}))) as { id?: string };
  if (!token || !id) return;
  const sb = createClient(URL_SB, KEY_SB, { global: { headers: { Authorization: "Bearer " + token } }, auth: { persistSession: false } });
  const falha = async (erro: string) => { await sb.from("obra_ia_leituras").update({ status: "erro", erro, fim_em: new Date().toISOString() }).eq("id", id); };
  const { data: lei } = await sb.from("obra_ia_leituras").select("id,status,arquivos").eq("id", id).maybeSingle();
  if (!lei || lei.status !== "lendo") return;
  if (!process.env.ANTHROPIC_API_KEY) return falha("sem_chave");
  try {
    const conteudo: Anthropic.Beta.BetaContentBlockParam[] = [];
    for (const a of (lei.arquivos ?? []) as { path: string; nome: string; tipo: string }[]) {
      const d = await sb.storage.from("fotos").download(a.path);
      if (d.error || !d.data) return falha("Não consegui abrir o arquivo " + a.nome);
      const buf = await d.data.arrayBuffer();
      const rotulo = a.tipo === "contrato" ? "CONTRATO" : "PLANILHA DO ORÇAMENTO";
      if (/\.pdf$/i.test(a.nome)) {
        conteudo.push({ type: "document", title: `${rotulo}: ${a.nome}`, source: { type: "base64", media_type: "application/pdf", data: Buffer.from(buf).toString("base64") } });
      } else if (/\.xlsx$/i.test(a.nome)) {
        conteudo.push({ type: "text", text: `${rotulo} (${a.nome}), células por linha separadas por |:\n` + (await textoDaPlanilha(buf)) });
      } else {
        return falha("Formato não aceito: " + a.nome + ". Use PDF ou Excel (.xlsx).");
      }
    }
    if (!conteudo.length) return falha("Nenhum arquivo enviado.");
    conteudo.push({ type: "text", text: "Monte o cadastro desta obra." });
    const client = new Anthropic();
    const r = await client.beta.messages
      .stream({
        model: "claude-opus-5-5",
        max_tokens: 16000,
        betas: ["server-side-fallback-2026-07-01"],
        fallbacks: "default",
        output_config: { effort: "medium", format: { type: "json_schema", schema: ESQUEMA } },
        system: SISTEMA,
        messages: [{ role: "user", content: conteudo }],
      })
      .finalMessage();
    if (r.stop_reason === "refusal") return falha("A IA não conseguiu ler estes arquivos.");
    const txt = r.content.find((b) => b.type === "text");
    if (!txt || txt.type !== "text") return falha("A IA não devolveu resposta.");
    const j = JSON.parse(txt.text);
    await sb.from("obra_ia_leituras").update({ status: "pronto", resultado: j, fim_em: new Date().toISOString() }).eq("id", id);
  } catch (e) {
    const m = e instanceof Anthropic.AuthenticationError ? "chave_invalida" : e instanceof Anthropic.RateLimitError ? "limite" : "Erro: " + (e instanceof Error ? e.message : String(e)).slice(0, 200);
    await falha(m);
  }
};

// Função de fundo: quem chama recebe 202 na hora e a leitura segue por até 15 min.
export const config = { background: true, path: "/fundo/obra-ia" };
