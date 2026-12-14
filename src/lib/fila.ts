"use client";
// Fila de envio no celular (IndexedDB): fotos tiradas sem sinal ficam guardadas
// e sobem sozinhas quando a internet volta.
import type { SupabaseClient } from "@supabase/supabase-js";
import { avisar } from "@/lib/avisar";

export type ItemFila = {
  id: string;
  path: string;
  blob: Blob;
  criado: string;
  tentativas: number;
  acao:
    | { tipo: "rdo"; rdo_id: string }
    | { tipo: "etapa"; sid: string; st: string; lat: number | null; lng: number | null };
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
export async function enfileirar(item: Omit<ItemFila, "id" | "criado" | "tentativas">) {
  await op("readwrite", (s) => s.put({ ...item, id: crypto.randomUUID(), criado: new Date().toISOString(), tentativas: 0 }));
  avisaMudou();
}
async function tirar(id: string) { await op("readwrite", (s) => s.delete(id)); }
async function gravar(it: ItemFila) { await op("readwrite", (s) => s.put(it)); }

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
        const up = await sb.storage.from("fotos").upload(it.path, it.blob, { contentType: it.blob.type || "image/jpeg" });
        if (up.error && !/exist|duplicate/i.test(up.error.message)) throw new Error(up.error.message);
        if (it.acao.tipo === "rdo") {
          const r = await sb.from("rdo_fotos").insert({ rdo_id: it.acao.rdo_id, path: it.path });
          if (r.error) throw new Error(r.error.message);
        } else {
          const a = it.acao;
          const r = await sb.rpc("avancar_solicitacao", { sid: a.sid, novo: a.st, foto: it.path, plat: a.lat, plng: a.lng });
          if (r.error) throw new Error(r.error.message);
          avisar("solicitacao", a.sid);
        }
        await tirar(it.id);
        avisaMudou();
      } catch (e) {
        const m = (e as Error).message;
        if (semRede(m)) break; // sem sinal: tenta de novo depois
        it.tentativas += 1;
        if (it.tentativas >= 5) { await tirar(it.id); console.warn("Fila: descartado após 5 tentativas", it.path, m); }
        else await gravar(it);
        avisaMudou();
      }
    }
  } finally { rodando = false; }
  return (await listarFila()).length;
}
