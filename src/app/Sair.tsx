"use client";
import { criarClienteNavegador } from "@/lib/supabase/client";

export default function Sair() {
  return (
    <button onClick={async () => { await criarClienteNavegador().auth.signOut(); location.replace("/login"); }}>Sair</button>
  );
}
