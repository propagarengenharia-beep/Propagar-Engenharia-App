"use client";
// Rastreio da entrega: guarda no celular qual pedido está sendo levado.
// O componente <Rastreador /> (no layout) lê isso e manda a posição enquanto o app está aberto.
export type Rastreio = { sid: string; num: number | string };
const CHAVE = "propagar-rastreio";
export const EVENTO_RASTREIO = "rastreio-mudou";

export function rastreioAtual(): Rastreio | null {
  try { return JSON.parse(localStorage.getItem(CHAVE) || "null"); } catch { return null; }
}
export function iniciarRastreio(r: Rastreio) {
  localStorage.setItem(CHAVE, JSON.stringify(r));
  window.dispatchEvent(new Event(EVENTO_RASTREIO));
}
export function pararRastreio(sid?: string) {
  const r = rastreioAtual();
  if (sid && r && r.sid !== sid) return;
  localStorage.removeItem(CHAVE);
  window.dispatchEvent(new Event(EVENTO_RASTREIO));
}
