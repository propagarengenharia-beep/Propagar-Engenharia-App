import * as webpush from "web-push";
import type { SupabaseClient } from "@supabase/supabase-js";
import { VAPID_PUBLICA } from "@/lib/avisar";

// Manda as notificações de um acontecimento (só no servidor). Quem recebe é decidido no banco (função notificar).
export async function enviarPush(sb: SupabaseClient, evento: string, ref: string): Promise<{ enviadas: number; motivo?: string }> {
  // notificar grava o aviso na tela de notificações de cada pessoa e devolve os celulares inscritos
  const { data: alvos, error } = await sb.rpc("notificar", { evento, ref });
  const privada = process.env.VAPID_PRIVATE_KEY;
  if (!privada || !VAPID_PUBLICA) return { enviadas: 0, motivo: "sem_chave" };
  if (error || !alvos?.length) return { enviadas: 0 };
  webpush.setVapidDetails("https://propagar-engenharia-app.netlify.app", VAPID_PUBLICA, privada);
  type Alvo = { endpoint: string; p256dh: string; auth: string; titulo: string; corpo: string; url: string };
  const res = await Promise.allSettled((alvos as Alvo[]).map((a) =>
    webpush.sendNotification({ endpoint: a.endpoint, keys: { p256dh: a.p256dh, auth: a.auth } },
      JSON.stringify({ titulo: a.titulo, corpo: a.corpo, url: a.url }), { TTL: 86400, urgency: evento === "urgente" ? "high" : "normal" })
      .catch(async (e: { statusCode?: number }) => {
        if (e?.statusCode === 404 || e?.statusCode === 410) await sb.rpc("push_remover", { ep: a.endpoint });
        throw e;
      })));
  return { enviadas: res.filter((r) => r.status === "fulfilled").length };
}
