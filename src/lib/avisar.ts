// Chave pública das notificações (a privada fica só na Netlify, em VAPID_PRIVATE_KEY).
export const VAPID_PUBLICA = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY || "BApZNzX_7H2ET8BIYssBZ_8fCj93ruBvN82DsgoZUgUJ9e61Lort3c5m8nV37XlGKlEpmQsUN4NOPSVxe5TI7x0";

// Pede ao servidor para mandar a notificação para quem precisa saber. Não trava a tela se falhar.
export function avisar(evento: "solicitacao" | "urgente" | "rdo_enviado" | "rdo_aprovado" | "comentario", ref: string) {
  try {
    fetch("/api/push", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ evento, ref }), keepalive: true }).catch(() => {});
  } catch {}
}
