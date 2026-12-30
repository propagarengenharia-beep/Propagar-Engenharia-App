// Conversa da skill da Alexa com o estoque: recebe o pedido da Amazon (já conferido na rota /api/alexa)
// e devolve o que o Echo fala. O banco entra por fora (Banco) para dar para testar sem Supabase.
import { conversar, qtdBR, reconfirmar, seguir, type Estado, type Mat, type Passo } from "./contagem.ts";

export type Banco = {
  materiais(): Promise<Mat[]>;
  // mudou = outra pessoa mexeu no saldo depois que a Alexa falou o valor; nada foi gravado
  gravar(cid: string, mat: Mat, q: number): Promise<{ mudou: boolean }>;
};
type Slot = { name: string; value?: string };
export type Pedido = {
  session?: { attributes?: Record<string, unknown> };
  request: { type: string; locale?: string; intent?: { name: string; slots?: Record<string, Slot> } };
};

const LIVRE: Estado = { fase: "livre" };
const AJUDA = "Diga a quantidade e o material, como: doze sacos de cimento. Eu repito e só gravo quando você disser sim. Para consultar, diga: quanto tem de cimento. Para sair, diga parar.";

// Unidades e sinais por extenso, para a Alexa ler direito
export const falado = (t: string) => t.replace(/(^|\s)-(?=\d)/g, "$1menos ").replace(/m³/g, "metros cúbicos").replace(/m²/g, "metros quadrados")
  .replace(/(\d) un\b/g, "$1 unidades").replace(/(\d) kg\b/g, "$1 quilos").replace(/(\d) mm\b/g, "$1 milímetros")
  .replace(/(\d+) (saco|barra|rolo|lata|balde|caixa|peça|pacote|folha|chapa)(?![a-zà-ú])/g, (x, n) => (n === "1" ? x : `${x}s`));

function resposta(diz: string, estado: Estado, cid: string, fim = false) {
  const texto = falado(diz);
  return {
    version: "1.0",
    sessionAttributes: fim ? {} : { estado, cid },
    response: {
      outputSpeech: { type: "PlainText", text: texto },
      ...(fim ? {} : {
        reprompt: { outputSpeech: { type: "PlainText", text: estado.fase === "livre" ? "Pode falar o próximo material, ou diga parar." : texto } },
        // Pede a próxima frase livre: a pessoa fala direto "doze sacos de cimento", sem palavra de comando antes
        directives: [{
          type: "Dialog.ElicitSlot", slotToElicit: "frase",
          updatedIntent: { name: "ContarIntent", confirmationStatus: "NONE", slots: { frase: { name: "frase", confirmationStatus: "NONE" } } },
        }],
      }),
      shouldEndSession: fim,
    },
  };
}

// Junta o que a Alexa entendeu numa frase só, do jeito que a pessoa falou
function frase(p: Pedido): string {
  const i = p.request.intent;
  const s = (n: string) => i?.slots?.[n]?.value?.trim() ?? "";
  switch (i?.name) {
    case "AMAZON.YesIntent": return "sim";
    case "AMAZON.NoIntent": return "não";
    case "AMAZON.CancelIntent": return "cancela";
    case "ContarIntent": return s("frase");
    case "ConsultarIntent": return s("frase") && "quanto tem de " + s("frase");
    case "ItemIntent": return s("quantidade") === "?" ? "" : [s("quantidade"), s("unidade"), s("unidade") && s("material") && "de", s("material")].filter(Boolean).join(" ");
    default: return "";
  }
}

export async function atender(p: Pedido, banco: Banco, novoId: () => string = () => crypto.randomUUID()) {
  const a = p.session?.attributes ?? {};
  const estado = (a.estado as Estado | undefined) ?? LIVRE;
  const cid = (a.cid as string | undefined) ?? novoId();
  const tipo = p.request.type, nome = p.request.intent?.name;

  if (tipo === "SessionEndedRequest") return { version: "1.0", response: {} };
  if (tipo === "LaunchRequest") return resposta("Estoque da Propagar. Diga a quantidade e o material.", LIVRE, novoId());
  if (tipo !== "IntentRequest") return { version: "1.0", response: {} };
  if (nome === "AMAZON.StopIntent" || nome === "AMAZON.NavigateHomeIntent" || (nome === "AMAZON.CancelIntent" && estado.fase === "livre"))
    return resposta(estado.fase === "confirmar" ? "Saindo. O último material não foi gravado." : "Até logo.", LIVRE, "", true);
  if (nome === "AMAZON.HelpIntent") return resposta(AJUDA, estado, cid);

  const dito = frase(p);
  // Na pergunta livre a Alexa às vezes entrega "parar" como frase comum
  if (estado.fase === "livre" && /^(parar|para|sair|tchau|obrigad[oa]|terminei|acabei|encerrar|só isso|não|cancela)$/i.test(dito)) return resposta("Até logo.", LIVRE, "", true);
  const mats = dito ? await banco.materiais() : [];
  const passo: Passo | null = dito ? conversar(estado, dito, mats) : null;
  if (!passo) return resposta(estado.fase === "livre" ? "Não entendi. Diga a quantidade e o material, como: doze sacos de cimento."
    : estado.fase === "confirmar" ? `Não entendi. ${estado.mat.nome}, ${qtdBR(estado.q)} ${estado.mat.un}. Diga sim, não, ou a quantidade certa.` : "Não entendi. Pode repetir?", estado, cid);
  if (!passo.gravar) return resposta(passo.diz || "Pode falar o próximo.", passo.estado, novoId());

  const { mat, q } = passo.gravar;
  let mudou: boolean;
  try {
    ({ mudou } = await banco.gravar(cid, mat, q));
  } catch (e) {
    console.error("alexa gravar", e);
    // Mantém o mesmo cid: repetir o "sim" não grava duas vezes
    return resposta("Não consegui gravar agora. Diga sim para tentar de novo, ou cancelar.", estado, cid);
  }
  const atual = mats.find((m) => m.id === mat.id);
  const de_novo = mudou && atual ? reconfirmar(estado, atual) : null;
  if (de_novo) return resposta(de_novo.diz, de_novo.estado, novoId());
  if (mudou) return resposta("Esse material saiu do cadastro. Não gravei.", LIVRE, novoId());
  const s = seguir(estado, mats, `Gravado: ${qtdBR(q)} ${mat.un} de ${mat.nome}.`);
  return resposta(s.estado.fase === "livre" ? s.diz + " Próximo?" : s.diz, s.estado, novoId());
}
