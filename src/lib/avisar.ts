// Chave pública das notificações. As duas chaves ficam na Netlify (geradas na tela Configurações).
export const VAPID_PUBLICA = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY || "";

// Pede ao servidor para mandar a notificação para quem precisa saber. Não trava a tela se falhar.
export function avisar(evento: "solicitacao" | "urgente" | "rdo_enviado" | "rdo_aprovado" | "comentario" | "nota", ref: string) {
  try {
    fetch("/api/push", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ evento, ref }), keepalive: true }).catch(() => {});
  } catch {}
}
