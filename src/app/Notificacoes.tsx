"use client";
import { useEffect, useState } from "react";
import { criarClienteNavegador } from "@/lib/supabase/client";
import { VAPID_PUBLICA } from "@/lib/avisar";

const b64 = (s: string) => {
  const p = (s + "=".repeat((4 - (s.length % 4)) % 4)).replace(/-/g, "+").replace(/_/g, "/");
  return Uint8Array.from(atob(p), (c) => c.charCodeAt(0));
};

// Faixa na tela inicial para ligar as notificações neste celular.
export default function Notificacoes() {
  const [estado, setEstado] = useState<"carregando" | "sem_suporte" | "ios_instalar" | "pedir" | "ligado" | "bloqueado">("carregando");
  const [msg, setMsg] = useState("");
  useEffect(() => {
    const ios = /iphone|ipad|ipod/i.test(navigator.userAgent);
    const instalado = window.matchMedia("(display-mode: standalone)").matches || (navigator as unknown as { standalone?: boolean }).standalone === true;
    if (!VAPID_PUBLICA) { setEstado("sem_suporte"); return; }
    if (!("serviceWorker" in navigator) || !("PushManager" in window) || !("Notification" in window)) {
      setEstado(ios && !instalado ? "ios_instalar" : "sem_suporte"); return;
    }
    navigator.serviceWorker.register("/sw.js").then(async (reg) => {
      const sub = await reg.pushManager.getSubscription();
      if (Notification.permission === "denied") setEstado("bloqueado");
      else if (sub && Notification.permission === "granted") { setEstado("ligado"); salvar(sub); }
      else setEstado("pedir");
    }).catch(() => setEstado("sem_suporte"));
  }, []);

  async function salvar(sub: PushSubscription) {
    const j = sub.toJSON();
    const sb = criarClienteNavegador();
    await sb.from("push_inscricoes").upsert({ endpoint: j.endpoint!, p256dh: j.keys!.p256dh, auth: j.keys!.auth }, { onConflict: "endpoint" });
  }
  async function ligar() {
    setMsg("");
    try {
      const perm = await Notification.requestPermission();
      if (perm !== "granted") { setEstado(perm === "denied" ? "bloqueado" : "pedir"); return; }
      const reg = await navigator.serviceWorker.ready;
      const sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64(VAPID_PUBLICA) });
      await salvar(sub);
      setEstado("ligado");
    } catch (e) { setMsg("Não consegui ligar: " + (e as Error).message); }
  }

  if (estado === "carregando" || estado === "ligado" || estado === "sem_suporte") return null;
  return (
    <div className="card" style={{ borderLeft: "5px solid var(--acc)" }}>
      {estado === "pedir" && (
        <>
          <b>Receber avisos neste celular</b>
          <p className="meta" style={{ margin: "4px 0 8px" }}>Pedido novo, entrega, RDO para aprovar e urgências chegam como notificação.</p>
          <button className="acc" onClick={ligar} style={{ width: "100%", fontWeight: 700 }}>Ativar notificações</button>
        </>
      )}
      {estado === "ios_instalar" && (
        <p style={{ margin: 0 }}><b>Para receber notificações no iPhone:</b> no Safari, toque em Compartilhar e depois em &quot;Adicionar à Tela de Início&quot;. Abra o app pelo ícone e toque em Ativar notificações.</p>
      )}
      {estado === "bloqueado" && (
        <p style={{ margin: 0 }}>As notificações estão bloqueadas neste celular. Libere nas configurações do navegador para o site do app.</p>
      )}
      {msg && <p className="erro">{msg}</p>}
    </div>
  );
}
