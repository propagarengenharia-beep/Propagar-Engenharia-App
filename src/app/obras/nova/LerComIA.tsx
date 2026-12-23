"use client";
import { useRef, useState } from "react";
import { criarClienteNavegador } from "@/lib/supabase/client";

export type ResultadoIA = {
  cliente: string | null; endereco: string | null; apto: string | null; valor_contrato: number | null;
  etapas: { desc: string; peso: number; ativs: string[] }[]; observacao: string;
};

const MOTIVO: Record<string, string> = {
  sem_chave: "A IA está desligada. Ligue em Perfil › Configurações (chave ANTHROPIC_API_KEY na Netlify).",
  chave_invalida: "A chave da IA na Netlify não funciona. Confira em Perfil › Configurações.",
  limite: "A IA está ocupada agora. Tente de novo em 1 minuto.",
};

// Anexa o contrato e a planilha do orçamento; a IA devolve etapas, pesos e atividades para conferir.
export default function LerComIA({ aoLer }: { aoLer: (r: ResultadoIA) => void }) {
  const sb = criarClienteNavegador();
  const [contrato, setContrato] = useState<File | null>(null);
  const [planilha, setPlanilha] = useState<File | null>(null);
  const [estado, setEstado] = useState<"" | "enviando" | "lendo" | "pronto">("");
  const [msg, setMsg] = useState("");
  const [erro, setErro] = useState("");
  const inC = useRef<HTMLInputElement>(null);
  const inP = useRef<HTMLInputElement>(null);

  async function ler() {
    setErro(""); setMsg("");
    const arqs = [contrato && { f: contrato, tipo: "contrato" }, planilha && { f: planilha, tipo: "orcamento" }].filter(Boolean) as { f: File; tipo: string }[];
    if (!arqs.length) return setErro("Anexe o contrato, a planilha ou os dois.");
    for (const a of arqs) {
      if (!/\.(pdf|xlsx)$/i.test(a.f.name)) return setErro(`"${a.f.name}": use PDF ou Excel (.xlsx). Se for Word, salve como PDF.`);
      if (a.f.size > 30 * 1024 * 1024) return setErro(`"${a.f.name}" passa de 30 MB.`);
    }
    setEstado("enviando");
    const pasta = "obra-ia/" + crypto.randomUUID();
    const arquivos = [];
    for (const a of arqs) {
      const ext = a.f.name.split(".").pop()!.toLowerCase();
      const path = `${pasta}/${a.tipo}.${ext}`;
      const up = await sb.storage.from("fotos").upload(path, a.f, { contentType: a.f.type || "application/octet-stream" });
      if (up.error) { setEstado(""); return setErro("Não consegui enviar " + a.f.name + ". Confira a internet e tente de novo."); }
      arquivos.push({ path, nome: a.f.name, tipo: a.tipo });
    }
    const ins = await sb.from("obra_ia_leituras").insert({ arquivos }).select("id").single();
    if (ins.error) { setEstado(""); return setErro("Erro: " + ins.error.message); }
    const { data: s } = await sb.auth.getSession();
    setEstado("lendo");
    await fetch("/.netlify/functions/obra-ia-background", {
      method: "POST", headers: { "Content-Type": "application/json", Authorization: "Bearer " + (s.session?.access_token ?? "") },
      body: JSON.stringify({ id: ins.data.id }),
    }).catch(() => null);
    // Fica consultando até a leitura terminar (até 8 min)
    const fim = Date.now() + 8 * 60 * 1000;
    while (Date.now() < fim) {
      await new Promise((r) => setTimeout(r, 4000));
      const { data: l } = await sb.from("obra_ia_leituras").select("status,resultado,erro").eq("id", ins.data.id).maybeSingle();
      if (l?.status === "pronto" && l.resultado) {
        aoLer(l.resultado as ResultadoIA);
        setEstado("pronto");
        setMsg((l.resultado as ResultadoIA).observacao || "Pronto.");
        return;
      }
      if (l?.status === "erro") { setEstado(""); return setErro(MOTIVO[l.erro ?? ""] ?? l.erro ?? "A IA não conseguiu ler."); }
    }
    setEstado(""); setErro("A leitura demorou demais. Tente de novo.");
  }

  const ocupado = estado === "enviando" || estado === "lendo";
  const botaoArq = (rotulo: string, f: File | null, ref: React.RefObject<HTMLInputElement | null>) => (
    <button type="button" className="btn-caixa" disabled={ocupado} onClick={() => ref.current?.click()} style={{ width: "100%", marginTop: 8, textAlign: "left" }}>
      📎 {f ? <b>{f.name}</b> : rotulo}
    </button>
  );
  return (
    <div className="card">
      <h3 style={{ marginTop: 0 }}>Preencher com IA</h3>
      <p className="meta" style={{ marginTop: 0 }}>
        Anexe o contrato e a planilha do orçamento. A IA monta as etapas, o peso de cada uma (que define o valor) e as atividades. Você confere tudo abaixo antes de cadastrar.
      </p>
      <input ref={inC} type="file" accept=".pdf,application/pdf" hidden onChange={(e) => setContrato(e.target.files?.[0] ?? null)} />
      <input ref={inP} type="file" accept=".xlsx,.pdf,application/pdf,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" hidden onChange={(e) => setPlanilha(e.target.files?.[0] ?? null)} />
      {botaoArq("Anexar contrato (PDF)", contrato, inC)}
      {botaoArq("Anexar planilha do orçamento (Excel ou PDF)", planilha, inP)}
      {erro && <p className="erro" role="alert">{erro}</p>}
      {estado === "pronto" && <p className="meta" role="status" style={{ color: "var(--ok)" }}>✓ Preenchido pela IA. {msg}</p>}
      <button type="button" className="pri" disabled={ocupado || (!contrato && !planilha)} onClick={ler} style={{ width: "100%", marginTop: 12, minHeight: 52, fontWeight: 700 }}>
        {estado === "enviando" ? "Enviando arquivos…" : estado === "lendo" ? "A IA está lendo… (1 a 3 min)" : estado === "pronto" ? "Ler de novo" : "Ler com IA"}
      </button>
    </div>
  );
}
