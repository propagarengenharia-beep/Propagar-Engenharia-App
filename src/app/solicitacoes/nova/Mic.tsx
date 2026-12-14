"use client";
import { useEffect, useRef, useState } from "react";

// Ditado pelo microfone do celular (Web Speech API, em português).
// Some se o navegador não tiver suporte; aí o teclado do celular continua com o microfone dele.
type SR = { lang: string; interimResults: boolean; continuous: boolean; start(): void; stop(): void;
  onresult: ((e: { results: ArrayLike<{ isFinal: boolean; 0: { transcript: string } }> }) => void) | null;
  onerror: (() => void) | null; onend: (() => void) | null };

export default function Mic({ valor, mudar, rotulo, ao_terminar, grande, icone }: {
  valor: string; mudar: (v: string) => void; rotulo: string; ao_terminar?: (v: string) => void; grande?: boolean; icone?: boolean }) {
  const [tem, setTem] = useState(false);
  const [ouvindo, setOuvindo] = useState(false);
  const rec = useRef<SR | null>(null);
  const ult = useRef(valor);
  useEffect(() => { ult.current = valor; }, [valor]);
  useEffect(() => {
    const w = window as unknown as { SpeechRecognition?: new () => SR; webkitSpeechRecognition?: new () => SR };
    setTem(!!(w.SpeechRecognition || w.webkitSpeechRecognition));
  }, []);
  if (!tem) return null;

  function tocar() {
    if (rec.current) { rec.current.stop(); return; }
    const w = window as unknown as { SpeechRecognition?: new () => SR; webkitSpeechRecognition?: new () => SR };
    const C = (w.SpeechRecognition || w.webkitSpeechRecognition)!;
    const r = new C();
    r.lang = "pt-BR"; r.interimResults = true; r.continuous = true;
    const ini = ult.current && !/\s$/.test(ult.current) ? ult.current + " " : ult.current;
    r.onresult = (e) => {
      let t = "";
      for (let i = 0; i < e.results.length; i++) t += e.results[i][0].transcript + (e.results[i].isFinal ? " " : "");
      ult.current = ini + t; mudar(ult.current);
    };
    r.onerror = () => {};
    r.onend = () => { rec.current = null; setOuvindo(false); ao_terminar?.(ult.current); };
    rec.current = r; setOuvindo(true);
    try { r.start(); } catch { rec.current = null; setOuvindo(false); }
  }

  const tam = grande ? 30 : 24;
  const desenho = (
    <svg width={tam} height={tam} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="9" y="2" width="6" height="12" rx="3" /><path d="M5 10a7 7 0 0 0 14 0" /><path d="M12 17v5" /><path d="M8 22h8" />
    </svg>
  );
  // Só o ícone, para caber ao lado de um campo de uma linha (ex.: comentário do feed)
  if (icone) return (
    <button type="button" onClick={tocar} aria-pressed={ouvindo} aria-label={ouvindo ? "Parar de ouvir" : rotulo} title={rotulo}
      style={{ minHeight: 42, minWidth: 44, padding: "0 10px", color: "#000", background: ouvindo ? "#d64545" : "#EBBE12", borderColor: ouvindo ? "#d64545" : "#EBBE12", display: "flex", alignItems: "center", justifyContent: "center" }}>
      {desenho}
    </button>
  );
  return (
    <button type="button" onClick={tocar} aria-pressed={ouvindo}
      style={{ width: "100%", minHeight: grande ? 64 : 52, fontSize: grande ? 17 : 15, fontWeight: 700, color: "#000",
        background: ouvindo ? "#d64545" : "#EBBE12", borderColor: ouvindo ? "#d64545" : "#EBBE12",
        display: "flex", gap: 10, alignItems: "center", justifyContent: "center", margin: "4px 0 8px" }}>
      <svg width={tam} height={tam} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <rect x="9" y="2" width="6" height="12" rx="3" /><path d="M5 10a7 7 0 0 0 14 0" /><path d="M12 17v5" /><path d="M8 22h8" />
      </svg>
      <span>{ouvindo ? "Ouvindo… toque para parar" : rotulo}</span>
    </button>
  );
}
