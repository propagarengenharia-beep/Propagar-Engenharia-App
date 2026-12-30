// Contagem do estoque por voz: entende a frase falada, acha o material no cadastro e conduz a conversa
// (perguntar, confirmar, corrigir). Só texto entra e só texto sai, sem tela nem banco: usado pela skill da Alexa
// (src/lib/alexa.ts) e pronto para outro aparelho de voz. Não usa IA paga.

export type Mat = { id: string; nome: string; un: string; saldo: number };
export type Lido = { q: number | null; un: string; nome: string };
export type Estado =
  | { fase: "livre" }
  | { fase: "confirmar"; mat: Mat; q: number; un: string; fila: Lido[] }
  | { fase: "escolher"; opcoes: Mat[]; lido: Lido; fila: Lido[] }
  | { fase: "quantidade"; mat: Mat; un: string; fila: Lido[] };
export type Passo = { estado: Estado; diz: string; gravar?: { mat: Mat; q: number } };

const UNID: Record<string, string> = {
  un: "un", und: "un", unidade: "un", peca: "un", pc: "un", saco: "saco", barra: "barra", vara: "barra", rolo: "rolo",
  lata: "lata", balde: "balde", caixa: "caixa", cx: "caixa", galao: "galao", pacote: "pacote", par: "par", folha: "folha", chapa: "chapa",
  kg: "kg", quilo: "kg", kilo: "kg", quilograma: "kg", g: "g", grama: "g", l: "l", litro: "l",
  m: "m", metro: "m", m2: "m2", m3: "m3", cubico: "m3", quadrado: "m2",
};
// Medidas que costumam fazer parte do nome do material (tubo de 100 mm, argamassa 20 kg)
const MEDIDA = new Set(["mm", "milimetro", "cm", "centimetro", "kg", "quilo", "l", "litro", "pol", "polegada", "w", "watt", "a", "ampere", "v", "volt"]);
const ANTES_DE_MEDIDA = new Set(["de", "cp", "ac", "ca", "numero", "tipo", "bitola"]);
const SOLTAS = new Set(("de do da dos das o a os as e com no na em tem temos ha contar conta contei contamos anotar anota anote sao mais " +
  "la aqui galpao estoque agora por favor so ja foi foram ficou ficaram resta restam sobrou sobraram deu ai ok entao").split(" "));
const N: Record<string, number> = {
  zero: 0, nenhum: 0, nenhuma: 0, um: 1, uma: 1, dois: 2, duas: 2, tres: 3, quatro: 4, cinco: 5, seis: 6, sete: 7, oito: 8, nove: 9,
  dez: 10, onze: 11, doze: 12, treze: 13, quatorze: 14, catorze: 14, quinze: 15, dezesseis: 16, dezessete: 17, dezoito: 18, dezenove: 19,
  vinte: 20, trinta: 30, quarenta: 40, cinquenta: 50, sessenta: 60, setenta: 70, oitenta: 80, noventa: 90,
  cem: 100, cento: 100, duzentos: 200, duzentas: 200, trezentos: 300, trezentas: 300, quatrocentos: 400, quatrocentas: 400,
  quinhentos: 500, quinhentas: 500, seiscentos: 600, seiscentas: 600, setecentos: 700, setecentas: 700,
  oitocentos: 800, oitocentas: 800, novecentos: 900, novecentas: 900,
};

function singular(p: string) {
  if (p.length < 4 || /\d/.test(p)) return p;
  if (p.endsWith("oes")) return p.slice(0, -3) + "ao";
  if (p.endsWith("res") && !p.endsWith("tres")) return p.slice(0, -2);
  if (p.endsWith("eis")) return p.slice(0, -3) + "el";
  if (p.endsWith("ais")) return p.slice(0, -3) + "al";
  if (p.endsWith("ns")) return p.slice(0, -2) + "m";
  return p.endsWith("s") && !p.endsWith("ss") ? p.slice(0, -1) : p;
}

export function normal(t: string) {
  return t.toLowerCase().replace(/m²/g, "m2").replace(/m³/g, "m3").normalize("NFD").replace(/[\u0300-\u036f]/g, "")
    .replace(/metros? cubicos?/g, "m3").replace(/metros? quadrados?/g, "m2")
    .replace(/(\d)\.(?=\d{3}(?!\d))/g, "$1").replace(/(\d),(?=\d)/g, "$1.")
    .replace(/(\d)\s*(?:x|por)\s*(?=\d)/g, "$1x")
    .replace(/\biii\b/g, "3").replace(/\bii\b/g, "2").replace(/\biv\b/g, "4")
    .replace(/(\d)(mm|cm|kg|m2|m3|l|m|w|v|a)\b/g, "$1 $2");
}

type Tok = number | string; // número, palavra ou "|" (vírgula, ponto e vírgula, fim de frase)

function tokens(t: string): Tok[] {
  const p = normal(t).replace(/[,;\n]+|\.(?!\d)|[?!]/g, " | ").replace(/[^a-z0-9.|\s]/g, " ").split(/\s+/).filter(Boolean);
  const out: Tok[] = [];
  for (let i = 0; i < p.length; i++) {
    if (/^\d+(\.\d+)?$/.test(p[i])) {
      let v = Number(p[i]);
      if (p[i + 1] === "mil") { v *= 1000; i++; }
      if (p[i + 1] === "e" && /^mei[oa]$/.test(p[i + 2] ?? "")) { v += 0.5; i += 2; }
      out.push(v); continue;
    }
    if (/^mei[oa]$/.test(p[i])) {
      if (p[i + 1] === "duzia") { out.push(6); i++; } else out.push(0.5);
      continue;
    }
    if (p[i] in N || p[i] === "mil") {
      // "cento e vinte e cinco", "dois mil e trezentos", "vinte cinco"
      let total = 0, parte = p[i] === "mil" ? 1 : N[p[i]], menor = parte;
      if (p[i] === "mil") { total = 1000; parte = 0; menor = 1000; }
      for (;;) {
        const pulo = p[i + 1] === "e" ? 2 : 1, w = p[i + pulo];
        if (w === "mil" && pulo === 1 && !total) { total = parte * 1000; parte = 0; menor = 1000; i++; continue; }
        if (w && w in N && N[w] > 0 && ((menor >= 100 && N[w] < 100) || (menor === 1000 && N[w] < 1000) || (menor >= 20 && menor < 100 && N[w] < 10))) {
          parte += N[w]; menor = N[w]; i += pulo; continue;
        }
        if (pulo === 2 && /^mei[oa]$/.test(w ?? "")) { parte += 0.5; i += 2; }
        break;
      }
      let v = total + parte;
      if (/^duzias?$/.test(p[i + 1] ?? "")) { v *= 12; i++; }
      out.push(v); continue;
    }
    if (p[i] === "acabou" || p[i] === "acabaram" || (p[i] === "nao" && /^(tem|ha|sobrou|restou)$/.test(p[i + 1] ?? ""))) {
      out.push(0); if (p[i] === "nao") i++; continue;
    }
    out.push(singular(p[i]));
  }
  return out;
}

const num = (t: Tok | undefined): t is number => typeof t === "number";
const palavra = (t: Tok | undefined): t is string => typeof t === "string" && t !== "|";

// O número faz parte do nome (tubo de 100 mm) ou é a quantidade?
function ehMedida(ts: Tok[], i: number) {
  const a = ts[i - 1], d = ts[i + 1];
  if (palavra(d) && MEDIDA.has(d)) return ts[i + 2] !== "de"; // "cinco quilos de prego" é quantidade
  return palavra(a) && ANTES_DE_MEDIDA.has(a);
}

function montar(q: number | null, resto: Tok[]): Lido | null {
  let un = "";
  const r = [...resto];
  if (q !== null) {
    while (palavra(r[0]) && r[0] === "de") r.shift();
    if (palavra(r[0]) && UNID[r[0]]) un = UNID[r.shift() as string];
  }
  const nome = r.filter((t) => t !== "|" && !(palavra(t) && SOLTAS.has(t))).join(" ").trim();
  return nome || q !== null ? { q, un, nome } : null;
}

// "doze sacos de cimento e três barras de ferro" ou "cimento doze sacos, areia três metros"
export function entender(frase: string): Lido[] {
  const ts = tokens(frase);
  while (ts.length && !num(ts[0]) && (ts[0] === "|" || SOLTAS.has(ts[0]))) ts.shift();
  const out: Lido[] = [];
  const por = (x: Lido | null) => { if (x) out.push(x); };
  if (num(ts[0])) {
    let ini = 0;
    for (let i = 1; i <= ts.length; i++) {
      const corta = i === ts.length || (num(ts[i]) && (ts[i - 1] === "|" || ts[i - 1] === "e" || !ehMedida(ts, i)));
      if (corta) { por(montar(ts[ini] as number, ts.slice(ini + 1, i))); ini = i; }
    }
  } else {
    let nome: Tok[] = [];
    for (let i = 0; i < ts.length; i++) {
      if (ts[i] === "|") continue;
      if (num(ts[i]) && !ehMedida(ts, i)) {
        const temUn = palavra(ts[i + 1]) && !!UNID[ts[i + 1] as string];
        const x = montar(ts[i] as number, [...(temUn ? [ts[i + 1]] : []), ...nome]);
        por(x); nome = []; if (temUn) i++;
      } else nome.push(ts[i]);
    }
    if (nome.length) por(montar(null, nome));
  }
  return out;
}

const partes = (nome: string) => tokens(nome).filter((t) => t !== "|" && !(palavra(t) && SOLTAS.has(t))).map(String);
const parecida = (a: string, b: string) => a === b || (/^[a-z]+$/.test(a) && /^[a-z]+$/.test(b) && Math.min(a.length, b.length) >= 4 && (a.startsWith(b) || b.startsWith(a)));

// Materiais do cadastro que combinam com o que foi dito, do mais parecido para o menos. Um só = achou.
export function procurar(nome: string, mats: Mat[]): Mat[] {
  const dito = [...new Set(partes(nome))];
  if (!dito.length) return [];
  const notas = mats.map((m) => {
    const cad = partes(m.nome);
    const achou = dito.filter((d) => cad.some((c) => parecida(d, c)));
    return { m, igual: cad.join(" ") === dito.join(" "), letra: achou.some((d) => /^[a-z]{3,}$/.test(d) && !MEDIDA.has(d)), nota: achou.length / dito.length };
  }).filter((x) => x.letra && x.nota >= 0.5);
  const exato = notas.filter((x) => x.igual);
  if (exato.length) return exato.map((x) => x.m);
  const topo = Math.max(0, ...notas.map((x) => x.nota));
  return notas.filter((x) => x.nota === topo).map((x) => x.m);
}

export const qtdBR = (n: number) => n.toLocaleString("pt-BR", { maximumFractionDigits: 2, useGrouping: false });
const unidadeDe = (un: string) => UNID[singular(normal(un).trim())] ?? normal(un).trim();

function perguntaConfirmar(mat: Mat, q: number, un: string) {
  const difere = un && un !== unidadeDe(mat.un) ? ` Atenção: no cadastro a unidade é ${mat.un}.` : "";
  return `${mat.nome}: ${qtdBR(q)} ${mat.un}. No sistema tem ${qtdBR(mat.saldo)}.${difere} Confirma?`;
}

function proximo(fila: Lido[], mats: Mat[], antes = ""): Passo {
  const junta = (d: string) => (antes ? antes + " " : "") + d;
  const [x, ...resto] = fila;
  if (!x) return { estado: { fase: "livre" }, diz: antes };
  if (!x.nome) return proximo(resto, mats, junta(`Ouvi ${qtdBR(x.q ?? 0)}, mas não o material. Diga a quantidade e o nome.`));
  const achados = procurar(x.nome, mats);
  if (!achados.length) return proximo(resto, mats, junta(`Não achei "${x.nome}" no cadastro do estoque.`));
  if (achados.length > 1) return { estado: { fase: "escolher", opcoes: achados.slice(0, 6), lido: x, fila: resto }, diz: junta(`Tenho ${achados.length} parecidos. Qual deles? ${achados.slice(0, 3).map((m) => m.nome).join("; ")}.`) };
  return comMaterial(achados[0], x, resto, antes);
}

function comMaterial(mat: Mat, x: Lido, fila: Lido[], antes = ""): Passo {
  const a = antes ? antes + " " : "";
  if (x.q === null) return { estado: { fase: "quantidade", mat, un: x.un, fila }, diz: `${a}${mat.nome}: quantos?` };
  return { estado: { fase: "confirmar", mat, q: x.q, un: x.un, fila }, diz: a + perguntaConfirmar(mat, x.q, x.un) };
}

const SIM = /^(sim|isso|confirm\w*|certo|correto|pode( gravar)?|grava\w*|exato|positivo|ok)\b/;
const NAO = /^(nao|errado|negativo)\b/;
const SAIR = /^(cancela\w*|para|parar|pula\w*|deixa|esquece|proximo)\b/;
const limpa = (t: string) => normal(t).replace(/[^a-z0-9.\s]/g, " ").replace(/\s+/g, " ").trim();

// Um passo da conversa. null = a frase não é resposta para o que foi perguntado (barulho, outra conversa).
export function conversar(e: Estado, fala: string, mats: Mat[]): Passo | null {
  const t = limpa(fala);
  if (!t) return null;
  if (e.fase !== "livre") {
    if (SAIR.test(t)) return proximo(e.fila, mats, "Deixei sem gravar.");
    if (e.fase === "confirmar") {
      if (SIM.test(t)) return { estado: e, diz: "", gravar: { mat: e.mat, q: e.q } };
      const nega = NAO.test(t);
      const lidos = entender(fala.replace(/^\s*(não|nao|errado|negativo)[\s,.]*/i, ""));
      if (lidos.length && lidos[0].q !== null) {
        // "não, são quinze" corrige a quantidade; "não, quinze de areia" troca o material
        if (!lidos[0].nome) return comMaterial(e.mat, { ...lidos[0], un: lidos[0].un || e.un }, e.fila);
        return proximo([...lidos, ...e.fila], mats);
      }
      return nega ? { estado: { fase: "quantidade", mat: e.mat, un: e.un, fila: e.fila }, diz: `Certo. Quantos de ${e.mat.nome}?` } : null;
    }
    if (e.fase === "quantidade") {
      const [x] = entender(fala);
      if (!x || x.q === null) return null;
      if (x.nome) return proximo([...entender(fala), ...e.fila], mats);
      return comMaterial(e.mat, { ...x, un: x.un || e.un }, e.fila);
    }
    const ordem = t.match(/^(?:o |a )?(primeir|segund|terceir)/);
    const k = ordem ? ["primeir", "segund", "terceir"].indexOf(ordem[1]) : -1;
    const achados = k >= 0 && e.opcoes[k] ? [e.opcoes[k]] : procurar(fala, e.opcoes);
    if (achados.length === 1) return comMaterial(achados[0], e.lido, e.fila);
    return achados.length ? { estado: { ...e, opcoes: achados }, diz: `Ainda tenho ${achados.length} parecidos. Diga o nome completo, ou primeiro, segundo ou terceiro.` } : null;
  }
  const consulta = t.match(/^(?:quant[oa]s?|qual o saldo|saldo)\s+(.*)$/);
  if (consulta) {
    const achados = procurar(consulta[1], mats);
    return { estado: e, diz: achados.length ? achados.slice(0, 4).map((m) => `${m.nome}: ${qtdBR(m.saldo)} ${m.un}`).join(". ") + "." : "Não achei esse material no cadastro do estoque." };
  }
  const lidos = entender(fala);
  return lidos.length ? proximo(lidos, mats) : null;
}

// Depois de gravar (ou de desistir), segue para o próximo item que veio na mesma frase.
export const seguir = (e: Estado, mats: Mat[], antes: string) => proximo(e.fase === "livre" ? [] : e.fila, mats, antes);
export const reconfirmar = (e: Estado, mat: Mat): Passo | null =>
  e.fase === "confirmar" ? comMaterial(mat, { q: e.q, un: e.un, nome: mat.nome }, e.fila, "O saldo mudou enquanto você contava.") : null;
