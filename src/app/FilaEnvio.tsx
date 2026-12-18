"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { criarClienteNavegador } from "@/lib/supabase/client";
import { EVENTO, RECUSADO, listarFila, processarFila, recusados } from "@/lib/fila";

// Faixa que mostra as fotos guardadas no celular e envia sozinha quando a internet volta.
export default function FilaEnvio() {
  const router = useRouter();
  const [n, setN] = useState(0);
  const [online, setOnline] = useState(true);
  const [enviando, setEnviando] = useState(false);
  const [aviso, setAviso] = useState("");

  useEffect(() => {
    const sb = criarClienteNavegador();
    let vivo = true;
    const contar = async () => { const l = await listarFila().catch(() => []); if (vivo) setN(l.length); return l.length; };
    const tentar = async () => {
      setOnline(navigator.onLine);
      if (!navigator.onLine || !(await contar())) return;
      setEnviando(true);
      const antes = await contar();
      const resta = await processarFila(sb).catch(() => antes);
      if (!vivo) return;
      setEnviando(false); setN(resta);
      if (resta < antes) router.refresh();
    };
    tentar();
    const t = setInterval(tentar, 30000);
    const on = () => tentar();
    const off = () => setOnline(false);
    const mudou = () => { contar(); };
    // Foto recusada pelo servidor enquanto subia em segundo plano: avisa em vez de sumir calada.
    // (Na tela de pedidos a própria tela mostra o motivo; aqui é para o RDO e envios atrasados.)
    const recusou = (e: Event) => {
      const d = (e as CustomEvent<{ path: string; msg: string; tipo: string }>).detail;
      setTimeout(() => {
        if (!recusados.has(d.path)) return; // a tela de pedidos já mostrou
        recusados.delete(d.path);
        if (vivo) { setAviso(d.tipo === "rdo" ? "Uma foto não entrou no relatório (o servidor não aceitou: " + d.msg + ")." : "Uma foto de pedido não foi registrada: o pedido já tinha mudado de etapa."); router.refresh(); }
      }, 300);
    };
    window.addEventListener(RECUSADO, recusou);
    window.addEventListener("online", on);
    window.addEventListener("offline", off);
    window.addEventListener(EVENTO, mudou);
    document.addEventListener("visibilitychange", on);
    return () => { vivo = false; clearInterval(t); window.removeEventListener("online", on); window.removeEventListener("offline", off); window.removeEventListener(EVENTO, mudou); window.removeEventListener(RECUSADO, recusou); document.removeEventListener("visibilitychange", on); };
  }, [router]);

  if (aviso) return (
    <div role="alert" style={{ background: "#d64933", color: "#fff", padding: "10px 14px", fontSize: 14, fontWeight: 600, textAlign: "center" }}>
      {aviso}{" "}
      <button onClick={() => setAviso("")} style={{ marginLeft: 8, background: "#fff", color: "#d64933", border: 0, borderRadius: 8, padding: "6px 12px", fontWeight: 700 }}>OK</button>
    </div>
  );
  if (!n && online) return null;
  return (
    <div role="status" style={{ background: online ? "#EBBE12" : "#333", color: online ? "#000" : "#fff", padding: "8px 14px", fontSize: 14, fontWeight: 600, textAlign: "center" }}>
      {!online && !n && "Sem internet. Pode tirar as fotos normalmente: elas ficam guardadas no celular."}
      {n > 0 && (online
        ? `${enviando ? "Enviando" : "Aguardando envio de"} ${n} foto${n > 1 ? "s" : ""}/vídeo${n > 1 ? "s" : ""}… pode continuar usando o app.`
        : `Sem internet · ${n} foto${n > 1 ? "s" : ""}/vídeo${n > 1 ? "s" : ""} guardado${n > 1 ? "s" : ""} no celular. Envia sozinho quando o sinal voltar.`)}
    </div>
  );
}
