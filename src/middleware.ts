import { SUPABASE_URL, SUPABASE_KEY } from "@/lib/supabase/config";
import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

// Renova a sessão e manda para /login quem não está logado.
export async function middleware(req: NextRequest) {
  let res = NextResponse.next({ request: req });
  const supabase = createServerClient(
    SUPABASE_URL,
    SUPABASE_KEY,
    {
      cookies: {
        getAll: () => req.cookies.getAll(),
        setAll: (lista) => {
          lista.forEach(({ name, value }) => req.cookies.set(name, value));
          res = NextResponse.next({ request: req });
          lista.forEach(({ name, value, options }) => res.cookies.set(name, value, options));
        },
      },
    },
  );
  // getClaims confere o token localmente (chave pública do Supabase) e só renova a sessão quando vence
  const { data } = await supabase.auth.getClaims();
  if (!data?.claims?.sub && !/^\/(login|auth|primeiro-acesso)/.test(req.nextUrl.pathname)) {
    const url = req.nextUrl.clone();
    url.pathname = "/login";
    return NextResponse.redirect(url);
  }
  return res;
}

// api/alexa é chamada pela Amazon, sem login: a própria rota confere a assinatura.
// sw.js, ícones e manifesto ficam de fora: o navegador busca o service worker sem login e não aceita redirecionamento
export const config = { matcher: ["/((?!_next/static|_next/image|favicon.ico|icons|manifest.webmanifest|sw.js|api/alexa$|icone-|apple-touch-icon).*)"] };
