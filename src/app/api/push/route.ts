import * as webpush from "web-push";
import { NextResponse, type NextRequest } from "next/server";
import { criarClienteServidor } from "@/lib/supabase/server";
import { VAPID_PUBLICA } from "@/lib/avisar";

// Manda as notificações de um acontecimento. Quem recebe é decidido no banco (função push_alvos).
export async function POST(req: NextRequest) {
  const privada = process.env.VAPID_PRIVATE_KEY;
  if (!privada || !VAPID_PUBLICA) return NextResponse.json({ enviadas: 0, motivo: "sem_chave" });
  const sb = await criarClienteServidor();
  const { data: u } = await sb.auth.getUser();
  if (!u.user) return NextResponse.json({ erro: "login" }, { status: 401 });
  const { evento, ref } = (await req.json().catch(() => ({}))) as { evento?: string; ref?: string };
  if (!evento || !ref) return NextResponse.json({ enviadas: 0 });
  const { data: alvos, error } = await sb.rpc("push_alvos", { evento, ref });
  if (error || !alvos?.length) return NextResponse.json({ enviadas: 0 });
  webpush.setVapidDetails("https://propagar-engenharia-app.netlify.app", VAPID_PUBLICA, privada);
  type Alvo = { endpoint: string; p256dh: string; auth: string; titulo: string; corpo: string; url: string };
  const res = await Promise.allSettled((alvos as Alvo[]).map((a) =>
    webpush.sendNotification({ endpoint: a.endpoint, keys: { p256dh: a.p256dh, auth: a.auth } },
      JSON.stringify({ titulo: a.titulo, corpo: a.corpo, url: a.url }), { TTL: 86400, urgency: evento === "urgente" ? "high" : "normal" })
      .catch(async (e: { statusCode?: number }) => {
        if (e?.statusCode === 404 || e?.statusCode === 410) await sb.rpc("push_remover", { ep: a.endpoint });
        throw e;
      })));
  return NextResponse.json({ enviadas: res.filter((r) => r.status === "fulfilled").length });
}
