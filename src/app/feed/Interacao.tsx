"use client";
import { useRef, useState } from "react";
import { criarClienteNavegador } from "@/lib/supabase/client";
import { avisar } from "@/lib/avisar";
import Avatar from "../Avatar";
import Mic from "../solicitacoes/nova/Mic";

type Com = { id: string; texto: string; autor: string; foto?: string; meu: boolean; em: string; resposta_a?: string | null };

// Curtir e comentar um post do feed
export default function Interacao({ post, obra, autorPost, curtidas, curti, quem, comentarios, eu, meuFoto, diretoria = false }: {
  post: string; obra: string; autorPost: string | null; curtidas: number; curti: boolean; quem: string[]; comentarios: Com[]; eu: string; meuFoto?: string; diretoria?: boolean;
}) {
  const sb = criarClienteNavegador();
  const [n, setN] = useState(curtidas);
  const [on, setOn] = useState(curti);
  const [coms, setComs] = useState(comentarios);
  const [todos, setTodos] = useState(false);
  const [txt, setTxt] = useState("");
  const [abrir, setAbrir] = useState(false);
  const [erro, setErro] = useState("");
  // Responder um comentário (pedido do usuário 22/12/2026): avisa só quem escreveu o comentário
  const [resp, setResp] = useState<Com | null>(null);
  const campo = useRef<HTMLInputElement>(null);

  async function curtir() {
    const novo = !on; setOn(novo); setN(n + (novo ? 1 : -1));
    const r = novo ? await sb.from("feed_curtidas").insert({ post }) : await sb.from("feed_curtidas").delete().eq("post", post).eq("user_id", (await sb.auth.getUser()).data.user?.id ?? "");
    if (r.error) { setOn(!novo); setN(n); }
  }
  async function comentar() {
    const t = txt.trim(); if (!t) return;
    setErro("");
    const r = await sb.from("feed_comentarios").insert({ post, obra_id: obra || null, autor_post: autorPost, texto: t, resposta_a: resp?.id ?? null }).select("id,em").single();
    if (r.error) return setErro("Não enviou: " + r.error.message);
    setComs([...coms, { id: r.data.id, texto: t, autor: eu.split(" ")[0], foto: meuFoto, meu: true, em: r.data.em, resposta_a: resp?.id ?? null }]); setTxt(""); setTodos(true); setResp(null);
    avisar("comentario", r.data.id);
  }
  async function apagar(c: Com) {
    const r = await sb.from("feed_comentarios").delete().eq("id", c.id);
    if (!r.error) setComs(coms.filter((x) => x.id !== c.id && x.resposta_a !== c.id));
  }
  function responder(c: Com) {
    setResp(c); setAbrir(true); setTodos(true);
    setTimeout(() => campo.current?.focus(), 50);
  }
  // Respostas ficam logo abaixo do comentário respondido
  const ids = new Set(coms.map((c) => c.id));
  const ordem = coms.filter((c) => !c.resposta_a || !ids.has(c.resposta_a)).flatMap((c) => [c, ...coms.filter((x) => x.resposta_a === c.id)]);
  // Fechado: os 2 últimos (se o primeiro for resposta, mostra junto o comentário respondido)
  let vis = todos ? ordem : ordem.slice(-2);
  if (!todos && vis[0]?.resposta_a && !vis.some((c) => c.id === vis[0].resposta_a)) {
    const pai = ordem.find((c) => c.id === vis[0].resposta_a);
    if (pai) vis = [pai, ...vis];
  }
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
      {coms.length > vis.length && !todos && <button type="button" className="btn-mini" onClick={() => setTodos(true)} style={{ marginTop: 6 }}>Ver os {coms.length} comentários</button>}
      {vis.map((c) => (
        <div key={c.id} style={{ fontSize: 15, marginTop: 6, display: "flex", gap: 8, alignItems: "flex-start", marginLeft: c.resposta_a && ids.has(c.resposta_a) ? 30 : 0 }}>
          <Avatar nome={c.autor} url={c.foto} tam={26} />
          <div style={{ flex: 1 }}>
          <b>{c.autor}</b> <span style={{ whiteSpace: "pre-wrap" }}>{c.texto}</span>
          <span className="meta" style={{ fontSize: 12 }}> · {hora(c.em)}</span>
          <div style={{ display: "flex", gap: 6, marginTop: 4 }}>
            {!c.meu && !(c.resposta_a && ids.has(c.resposta_a)) && <button type="button" onClick={() => responder(c)} className="btn-mini" style={{ minHeight: 40, fontSize: 14, padding: "0 12px" }}>↩ Responder</button>}
            {(c.meu || diretoria) && <button type="button" onClick={() => apagar(c)} className="btn-mini" style={{ minHeight: 40, fontSize: 14, padding: "0 12px" }}>apagar</button>}
          </div>
          </div>
        </div>
      ))}
      {resp && (
        <div className="meta" style={{ display: "flex", alignItems: "center", gap: 8, marginTop: 8, fontSize: 14 }}>
          <span style={{ flex: 1 }}>Respondendo a <b>{resp.autor}</b> (só {resp.autor} recebe o aviso)</span>
          <button type="button" className="btn-mini" onClick={() => setResp(null)} aria-label="Cancelar resposta" style={{ minHeight: 40 }}>✕</button>
        </div>
      )}
      {(abrir || coms.length > 0) && (
        <div style={{ display: "flex", gap: 6, marginTop: 6 }}>
          <input ref={campo} aria-label="Escreva um comentário" value={txt} onChange={(e) => setTxt(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") comentar(); }} placeholder={resp ? `Responder a ${resp.autor}…` : "Comentar… (ex.: atenção ao prumo da parede)"} style={{ flex: 1, minHeight: 42 }} />
          <Mic valor={txt} mudar={setTxt} rotulo="Falar o comentário" icone />
          <button type="button" className="acc" onClick={comentar} disabled={!txt.trim()} style={{ minHeight: 42 }}>Enviar</button>
        </div>
      )}
      {erro && <p className="erro">{erro}</p>}
    </div>
  );
}
