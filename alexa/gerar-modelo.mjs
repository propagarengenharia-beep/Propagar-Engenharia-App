// Gera alexa/modelo-pt-BR.json, que se cola no JSON Editor da skill.
// Para trocar o nome de chamada, mude NOME (minúsculas, duas palavras ou mais) e rode: node alexa/gerar-modelo.mjs
import { writeFileSync } from "node:fs";
const NOME = "secretária propagar";

const v = (l) => l.map((value) => ({ name: { value } }));
const UN = "sacos,saco,barras,barra,rolos,rolo,latas,lata,baldes,balde,caixas,caixa,peças,peça,unidades,unidade,metros,metro,metros quadrados,metros cúbicos,quilos,quilo,litros,litro,galões,galão,pacotes,pacote,folhas,chapas".split(",");
const MAT = "cimento,areia,brita,argamassa,rejunte,gesso,drywall,tijolo,tijolos,bloco,blocos,vergalhão,tubo,cano,joelho,luva,registro,fio,cabo,eletroduto,disjuntor,tomada,interruptor,tinta,massa corrida,selador,lixa,prego,parafuso,bucha,porta,vaso sanitário,cuba,torneira,sifão,piso,porcelanato,rodapé,andaime,betoneira,escada,lona,manta asfáltica,silicone,espuma expansiva,cola,compensado,perfil,montante,guia".split(",");
const frase = [{ name: "frase", type: "AMAZON.SearchQuery" }];

const modelo = {
  interactionModel: {
    languageModel: {
      invocationName: NOME,
      intents: [
        ...["Yes", "No", "Cancel", "Stop", "Help", "Fallback", "NavigateHome"].map((n) => ({ name: `AMAZON.${n}Intent`, samples: [] })),
        { name: "ContarIntent", slots: [{ ...frase[0], samples: ["{frase}"] }], samples: ["contar {frase}", "conta {frase}", "contei {frase}", "anotar {frase}", "anota {frase}", "gravar {frase}", "tem {frase}", "temos {frase}", "são {frase}"] },
        { name: "ConsultarIntent", slots: frase, samples: ["quanto tem de {frase}", "quantos temos de {frase}", "quanto temos de {frase}", "qual o saldo de {frase}", "saldo de {frase}", "consultar {frase}"] },
        {
          name: "ItemIntent",
          slots: [{ name: "quantidade", type: "AMAZON.NUMBER" }, { name: "unidade", type: "UNIDADE" }, { name: "material", type: "MATERIAL" }],
          samples: ["{quantidade} {unidade} de {material}", "{quantidade} {material}", "{material} {quantidade} {unidade}", "{material} {quantidade}", "{quantidade} {unidade}", "{quantidade}"],
        },
      ],
      types: [{ name: "UNIDADE", values: v(UN) }, { name: "MATERIAL", values: v(MAT) }],
    },
    dialog: {
      delegationStrategy: "SKILL_RESPONSE",
      intents: [{
        name: "ContarIntent", confirmationRequired: false, prompts: {},
        slots: [{ name: "frase", type: "AMAZON.SearchQuery", elicitationRequired: true, confirmationRequired: false, prompts: { elicitation: "Elicit.Frase" } }],
      }],
    },
    prompts: [{ id: "Elicit.Frase", variations: [{ type: "PlainText", value: "Diga a quantidade e o material." }] }],
  },
};
writeFileSync(new URL("./modelo-pt-BR.json", import.meta.url), JSON.stringify(modelo, null, 2) + "\n");
