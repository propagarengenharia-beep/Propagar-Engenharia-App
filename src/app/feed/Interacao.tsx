"use client";
import { useState } from "react";
import { criarClienteNavegador } from "@/lib/supabase/client";
import { avisar } from "@/lib/avisar";
import Avatar from "../Avatar";
import Mic from "../solicitacoes/nova/Mic";

type Com = { id: string; texto: string; autor: string; foto?: string; meu: boolean; em: string };

// Curtir e comentar um post do feed
export default function Interacao({ post, obra, autorPost, curtidas, curti, quem, comentarios, eu, meuFoto }: {
  post: string; obra: string; autorPost: string | null; curtidas: number; curti: boolean; quem: string[]; comentarios: Com[]; eu: string; meuFoto?: string;
}) {
  const sb = criarClienteNavegador();
  const [n, setN] = useState(curtidas);
  const [on, setOn] = useState(curti);
  const [coms, setComs] = useState(comentarios);
  const [todos, setTodos] = useState(false);
  const [txt, setTxt] = useState("");
  const [abrir, setAbrir] = useState(false);
  const [erro, setErro] = useState("");

  async function curtir() {
    const novo = !on; setOn(novo); setN(n + (novo ? 1 : -1));
    const r = novo ? await sb.from("feed_curtidas").insert({ post }) : await sb.from("feed_curtidas").delete().eq("post", post).eq("user_id", (await sb.auth.getUser()).data.user?.id ?? "");
    if (r.error) { setOn(!novo); setN(n); }
  }
  async function comentar() {
    const t = txt.trim(); if (!t) return;
    setErro("");
    const r = await sb.from("feed_comentarios").insert({ post, obra_id: obra || null, autor_post: autorPost, texto: t }).select("id,em").single();
    if (r.error) return setErro("Não enviou: " + r.error.message);
    setComs([...coms, { id: r.data.id, texto: t, autor: eu.split(" ")[0], foto: meuFoto, meu: true, em: r.data.em }]); setTxt(""); setTodos(true);
    avisar("comentario", r.data.id);
  }
  async function apagar(c: Com) {
    const r = await sb.from("feed_comentarios").delete().eq("id", c.id);
    if (!r.error) setComs(coms.filter((x) => x.id !== c.id));
  }
  const vis = todos ? coms : coms.slice(-2);
  const hora = (iso: string) => new Date(iso).toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });

  return (
    <div style={{ borderTop: "1px solid var(--line)", marginTop: 10, paddingTop: 6 }}>
      <div style={{ display: "flex", gap: 6, alignItems: "center" }}>
        <button type="button" onClick={curtir} aria-pressed={on} aria-label={on ? "Descurtir" : "Curtir"} style={{ border: 0, background: "none", padding: "0 8px", display: "flex", gap: 6, alignItems: "center" }}>
          <svg width="26" height="26" viewBox="0 0 24 24" fill={on ? "#d64933" : "none"} stroke={on ? "#d64933" : "currentColor"} strokeWidth="2" aria-hidden="true"><path d="M12 21s-7.5-4.6-9.5-9.2C1 8.3 3.2 5 6.6 5c2 0 3.4 1.1 4.1 2.3h2.6C14 6.1 15.4 5 17.4 5 20.8 5 23 8.3 21.5 11.8 19.5 16.4 12 21 12 21z" /></svg>
          <span>{n || ""}</span>
        </button>
        <button type="button" onClick={() => setAbrir(!abrir)} aria-label="Comentar" style={{ border: 0, background: "none", padding: "0 8px", display: "flex", gap: 6, alignItems: "center" }}>
          <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" aria-hidden="true"><path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z" /></svg>
          <span>{coms.length || ""}</span>
        </button>
      </div>
      {n > 0 && quem.length > 0 && <div className="meta" style={{ fontSize: 13 }}>Curtido por {quem.slice(0, 3).join(", ")}{n > 3 ? ` e mais ${n - 3}` : ""}</div>}
      {coms.length > 2 && !todos && <button type="button" className="meta" onClick={() => setTodos(true)} style={{ border: 0, background: "none", padding: 0, minHeight: 32 }}>Ver os {coms.length} comentários</button>}
      {vis.map((c) => (
        <div key={c.id} style={{ fontSize: 15, marginTop: 6, display: "flex", gap: 8, alignItems: "flex-start" }}>
          <Avatar nome={c.autor} url={c.foto} tam={26} />
          <div style={{ flex: 1 }}>
          <b>{c.autor}</b> <span style={{ whiteSpace: "pre-wrap" }}>{c.texto}</span>
          <span className="meta" style={{ fontSize: 12 }}> · {hora(c.em)}</span>
          {c.meu && <button type="button" onClick={() => apagar(c)} className="meta" style={{ border: 0, background: "none", padding: "0 6px", minHeight: 28, fontSize: 12 }}>apagar</button>}
          </div>
        </div>
      ))}
      {(abrir || coms.length > 0) && (
        <div style={{ display: "flex", gap: 6, marginTop: 6 }}>
          <input aria-label="Escreva um comentário" value={txt} onChange={(e) => setTxt(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") comentar(); }} placeholder="Comentar… (ex.: atenção ao prumo da parede)" style={{ flex: 1, minHeight: 42 }} />
          <Mic valor={txt} mudar={setTxt} rotulo="Falar o comentário" icone />
          <button type="button" className="acc" onClick={comentar} disabled={!txt.trim()} style={{ minHeight: 42 }}>Enviar</button>
        </div>
      )}
      {erro && <p className="erro">{erro}</p>}
    </div>
  );
}
