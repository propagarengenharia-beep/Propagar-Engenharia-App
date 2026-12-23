import Link from "next/link";
import Senha from "./Senha";

export const dynamic = "force-dynamic";

// Troca da própria senha, fora da tela do Perfil para não ficar sempre aberta.
export default function MudarSenha() {
  return (
    <main className="wrap">
      <Link href="/perfil" className="voltar"><span aria-hidden>‹</span> Perfil</Link>
      <h2>Mudar senha</h2>
      <Senha />
    </main>
  );
}
