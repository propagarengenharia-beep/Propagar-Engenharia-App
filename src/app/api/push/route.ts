import { NextResponse, type NextRequest } from "next/server";
import { criarClienteServidor, usuarioAtual } from "@/lib/supabase/server";
import { enviarPush } from "@/lib/push";

// Manda as notificações de um acontecimento. Quem recebe é decidido no banco (função push_alvos).
export async function POST(req: NextRequest) {
  const sb = await criarClienteServidor();
  const { data: u } = await usuarioAtual(sb);
  if (!u.user) return NextResponse.json({ erro: "login" }, { status: 401 });
  const { evento, ref } = (await req.json().catch(() => ({}))) as { evento?: string; ref?: string };
  if (!evento || !ref) return NextResponse.json({ enviadas: 0 });
  return NextResponse.json(await enviarPush(sb, evento, ref));
}
