"use client";
import { criarClienteNavegador } from "@/lib/supabase/client";

export default function Sair() {
  return (
    <button onClick={async () => { await criarClienteNavegador().auth.signOut(); location.replace("/login"); }}
      style={{ color: "var(--bad)", width: "100%" }}>Sair da conta</button>
  );
}
