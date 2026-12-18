"use client";
// Fila de envio no celular (IndexedDB): fotos tiradas sem sinal ficam guardadas
// e sobem sozinhas quando a internet volta.
import type { SupabaseClient } from "@supabase/supabase-js";
import { avisar } from "@/lib/avisar";

export type ItemFila = {
  id: string;
  path: string;
  // Os bytes ficam guardados como ArrayBuffer: no iPhone, um vídeo da galeria guardado como arquivo (File)
  // voltava vazio do IndexedDB e o envio falhava com "No content provided". blob = itens antigos.
  dados?: ArrayBuffer;
  tipo?: string;
  blob?: Blob;
  criado: string;
  tentativas: number;
  acao:
    | { tipo: "rdo"; rdo_id: string }
    | { tipo: "etapa"; sid: string; st: string; lat: number | null; lng: number | null; nota?: string };
};

const DB = "propagar-fila", LOJA = "itens";
export const EVENTO = "fila-mudou";

function abrir(): Promise<IDBDatabase> {
  return new Promise((ok, falha) => {
    const r = indexedDB.open(DB, 1);
    r.onupgradeneeded = () => r.result.createObjectStore(LOJA, { keyPath: "id" });
    r.onsuccess = () => ok(r.result);
    r.onerror = () => falha(r.error);
  });
}
async function op<T>(modo: IDBTransactionMode, f: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await abrir();
  return new Promise((ok, falha) => {
    const t = db.transaction(LOJA, modo);
    const req = f(t.objectStore(LOJA));
    t.oncomplete = () => { ok(req.result); db.close(); };
    t.onerror = () => { falha(t.error); db.close(); };
  });
}
const avisaMudou = () => window.dispatchEvent(new Event(EVENTO));

export async function listarFila(): Promise<ItemFila[]> {
  if (typeof indexedDB === "undefined") return [];
  const itens = await op("readonly", (s) => s.getAll() as IDBRequest<ItemFila[]>);
  return itens.sort((a, b) => a.criado.localeCompare(b.criado));
}
const tipoPeloNome = (p: string) => /\.mov$/i.test(p) ? "video/quicktime" : /\.webm$/i.test(p) ? "video/webm" : /\.(mp4|m4v)$/i.test(p) ? "video/mp4" : /\.3gp$/i.test(p) ? "video/3gpp" : "image/jpeg";
export const tipoDoItem = (it: Pick<ItemFila, "tipo" | "blob" | "path">) => it.tipo || it.blob?.type || tipoPeloNome(it.path);
export function blobDoItem(it: ItemFila): Blob {
  return it.dados ? new Blob([it.dados], { type: tipoDoItem(it) }) : (it.blob ?? new Blob());
}
export async function enfileirar(item: { path: string; blob: Blob; acao: ItemFila["acao"] }) {
  // Lê o arquivo inteiro agora, enquanto o celular ainda dá acesso a ele
  const dados = await item.blob.arrayBuffer();
  if (!dados.byteLength) throw new Error("o arquivo veio vazio do celular. Escolha de novo.");
  await op("readwrite", (s) => s.put({
    path: item.path, acao: item.acao, dados, tipo: item.blob.type || tipoPeloNome(item.path),
    id: crypto.randomUUID(), criado: new Date().toISOString(), tentativas: 0,
  }));
  avisaMudou();
}
async function tirar(id: string) { await op("readwrite", (s) => s.delete(id)); }
async function gravar(it: ItemFila) { await op("readwrite", (s) => s.put(it)); }

// Fotos que o servidor RECUSOU (ex.: o pedido já tinha sido concluído por outra pessoa).
// Não é falta de sinal: não adianta tentar de novo, e a tela precisa avisar o motivo.
export const RECUSADO = "fila-recusado";
export const recusados = new Map<string, string>();
class Recusa extends Error {}
function recusar(it: ItemFila, m: string) {
  recusados.set(it.path, m);
  window.dispatchEvent(new CustomEvent(RECUSADO, { detail: { path: it.path, msg: m, tipo: it.acao.tipo } }));
}

const semRede = (m?: string) => !navigator.onLine || /fetch|network|load failed|timed? ?out|offline/i.test(m ?? "");

let rodando = false;
// Tenta enviar tudo. Devolve quantos itens ficaram na fila.
export async function processarFila(sb: SupabaseClient): Promise<number> {
  if (rodando) return (await listarFila()).length;
  rodando = true;
  try {
    for (const it of await listarFila()) {
      if (!navigator.onLine) break;
      try {
        const corpo = it.dados ?? (it.blob ? await it.blob.arrayBuffer().catch(() => new ArrayBuffer(0)) : new ArrayBuffer(0));
        if (!corpo.byteLength) { // arquivo perdido no celular: não adianta tentar de novo
          await tirar(it.id); avisaMudou();
          window.dispatchEvent(new CustomEvent("fila-perdido", { detail: it.path }));
          continue;
        }
        const up = await sb.storage.from("fotos").upload(it.path, corpo, { contentType: tipoDoItem(it) });
        if (up.error && !/exist|duplicate/i.test(up.error.message)) throw new Error(up.error.message);
        if (it.acao.tipo === "rdo") {
          const r = await sb.from("rdo_fotos").insert({ rdo_id: it.acao.rdo_id, path: it.path });
          if (r.error) throw r.error.code && !semRede(r.error.message) ? new Recusa(r.error.message) : new Error(r.error.message);
        } else {
          const a = it.acao;
          const r = await sb.rpc("avancar_solicitacao", { sid: a.sid, novo: a.st, foto: it.path, plat: a.lat, plng: a.lng, ...(a.nota?.trim() ? { nota: a.nota.trim() } : {}) });
          if (r.error) throw r.error.code && !semRede(r.error.message) ? new Recusa(r.error.message) : new Error(r.error.message);
          avisar("solicitacao", a.sid);
        }
        await tirar(it.id);
        avisaMudou();
      } catch (e) {
        const m = (e as Error).message;
        if (e instanceof Recusa) { await tirar(it.id); recusar(it, m); avisaMudou(); continue; }
        if (semRede(m)) break; // sem sinal: tenta de novo depois
        it.tentativas += 1;
        if (it.tentativas >= 5) { await tirar(it.id); recusar(it, m); console.warn("Fila: descartado após 5 tentativas", it.path, m); }
        else await gravar(it);
        avisaMudou();
      }
    }
  } finally { rodando = false; }
  return (await listarFila()).length;
}
