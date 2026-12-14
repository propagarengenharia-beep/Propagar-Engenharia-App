"use client";
import { useState } from "react";

const b64url = (b: ArrayBuffer | Uint8Array) => btoa(String.fromCharCode(...new Uint8Array(b as ArrayBuffer))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");

// Gera o par de chaves VAPID (P-256) no próprio navegador.
export default function GerarChaves() {
  const [k, setK] = useState<{ pub: string; priv: string } | null>(null);
  const [copiado, setCopiado] = useState("");
  async function gerar() {
    const par = await crypto.subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, true, ["sign", "verify"]);
    const pub = b64url(await crypto.subtle.exportKey("raw", par.publicKey));
    const jwk = await crypto.subtle.exportKey("jwk", par.privateKey);
    setK({ pub, priv: jwk.d! });
  }
  async function copiar(t: string, nome: string) { await navigator.clipboard.writeText(t); setCopiado(nome); }
  if (!k) return <button className="acc" onClick={gerar} style={{ width: "100%", fontWeight: 700 }}>Gerar chaves de notificação</button>;
  const linha = (nome: string, valor: string) => (
    <div style={{ marginTop: 10 }}>
      <label style={{ margin: "0 0 4px" }}>Nome: <code>{nome}</code></label>
      <div style={{ display: "flex", gap: 6 }}>
        <input readOnly value={valor} aria-label={"Valor de " + nome} style={{ flex: 1, fontFamily: "monospace", fontSize: 13 }} onFocus={(e) => e.target.select()} />
        <button onClick={() => copiar(valor, nome)}>{copiado === nome ? "Copiado" : "Copiar"}</button>
      </div>
    </div>
  );
  return (
    <div>
      {linha("NEXT_PUBLIC_VAPID_PUBLIC_KEY", k.pub)}
      {linha("VAPID_PRIVATE_KEY", k.priv)}
      <p className="meta">Cole as duas agora, antes de sair desta tela. Se perder, é só gerar de novo e trocar as duas na Netlify; aí cada pessoa toca em &quot;Ativar notificações&quot; outra vez.</p>
    </div>
  );
}
