"use client";
import { avisar } from "@/lib/avisar";
import { enfileirar, listarFila, processarFila, recusados } from "@/lib/fila";
import { iniciarRastreio, pararRastreio } from "@/lib/rastreio";
import MapaEntrega from "./MapaEntrega";
import Mic from "./nova/Mic";
import { useRef, useState, useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { criarClienteNavegador } from "@/lib/supabase/client";
import Visualizador, { type MidiaVis } from "@/lib/Visualizador";
import { TIPO_NOME, ST_NOME, stNome, fim, cor, dataBR, horaBR, type Sol } from "@/lib/solic";

type Item = Sol & {
  obra: { nome: string; apto: string; end: string; resp: string; tel: string };
  itens: { nome: string; un: string; local: string; qtd: number }[];
  anexos: { tipo: string; url: string; nome?: string }[];
  eventos: { id: string; status: string; em: string; por: string; foto: string; mapa: string; obs: string; mudancas: string[] }[];
};

const Cam = () => (
  <svg width="30" height="30" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M4 7h3l2-3h6l2 3h3a1 1 0 0 1 1 1v11a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V8a1 1 0 0 1 1-1z" /><circle cx="12" cy="13" r="4" />
  </svg>
);
async function comprimir(f: File): Promise<Blob> {
  const img = await createImageBitmap(f);
  const k = Math.min(1, 1600 / Math.max(img.width, img.height));
  const c = document.createElement("canvas");
  c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
  c.getContext("2d")!.drawImage(img, 0, 0, c.width, c.height);
  return await new Promise((ok) => c.toBlob((b) => ok(b!), "image/jpeg", 0.75));
}
const gps = () => new Promise<{ lat: number; lng: number } | null>((ok) => {
  if (!navigator.geolocation) return ok(null);
  navigator.geolocation.getCurrentPosition((p) => ok({ lat: p.coords.latitude, lng: p.coords.longitude }), () => ok(null), { timeout: 8000 });
});
const endCurto = (e: string) => e.replace(/,?\s*CEP\s*[\d-]+/i, "").replace(/,?\s*Brasília\/DF/i, "");

// Motivo em português simples quando o servidor recusa a etapa (ex.: pedido já concluído por outra pessoa)
function textoRecusa(m: string) {
  if (/de (\w+) para \w+ não permitida/i.test(m)) return "Essa etapa já foi registrada antes (o pedido já mudou de etapa). A foto não foi usada. Veja abaixo como o pedido está agora.";
  return "Não deu para registrar: " + m + ". Veja abaixo como o pedido está agora.";
}

export default function Lista({ lista, eu = "", perfil, ver, destaque, logistica = false }: { lista: Item[]; eu?: string; perfil: string; ver: "abertos" | "feitos"; destaque: string; logistica?: boolean }) {
  const sb = criarClienteNavegador();
  const router = useRouter();
  // Mesma tela: só atualiza. Chamar push e refresh juntos às vezes deixa a tela parada (corrida do Next).
  const ir = (url: string) => (url === location.pathname + location.search ? router.refresh() : router.push(url));
  const arq = useRef<HTMLInputElement>(null);
  const [vis, setVis] = useState<{ m: MidiaVis[]; k: number } | null>(null);
  // Todas as fotos do pedido (anexos + fotos das etapas) para ver em tela cheia, arrastando para o lado
  const galeria = (s: Item) => [...s.anexos.filter((a) => a.tipo !== "pdf").map((a) => ({ tipo: a.tipo, url: a.url })), ...s.eventos.filter((e) => e.foto).map((e) => ({ tipo: "foto", url: e.foto as string }))];
  const abrir = (s: Item, url: string) => { const m = galeria(s); setVis({ m, k: Math.max(0, m.findIndex((x) => x.url === url)) }); };
  const [alvo, setAlvo] = useState<{ id: string; st: string } | null>(null);
  const [nota, setNota] = useState(""); // observação opcional ao finalizar com foto
  const [msg, setMsg] = useState("");
  const [ocupado, setOcupado] = useState(false);
  const logis = ["diretor", "logistica"].includes(perfil) || logistica;
  const rua = ["diretor", "logistica", "motorista"].includes(perfil) || logistica;
  const urg = ["diretor", "engenheiro"].includes(perfil);
  const obraP = ["diretor", "engenheiro", "encarregado"].includes(perfil);

  useEffect(() => { if (destaque) { const el = document.getElementById("sol-" + destaque); el?.scrollIntoView(); window.scrollBy(0, -80); } }, [destaque]);

  async function mudar(id: string, st: string, foto?: string, loc?: { lat: number; lng: number } | null) {
    setOcupado(true); setMsg("");
    const r = await sb.rpc("avancar_solicitacao", { sid: id, novo: st, foto: foto ?? null, plat: loc?.lat ?? null, plng: loc?.lng ?? null });
    setOcupado(false);
    if (r.error) return setMsg("Erro: " + r.error.message);
    avisar("solicitacao", id);
    if (st === "transito") iniciarRastreio({ sid: id, num: lista.find((x) => x.id === id)?.num ?? "" });
    if (fim({ status: st })) pararRastreio(id);
    ir(fim({ status: st }) ? `/solicitacoes?v=feitos&d=${id}` : `/solicitacoes?d=${id}`);
  }
  async function comFoto(files: FileList | null) {
    if (!files?.length || !alvo) return;
    setOcupado(true); setMsg("Guardando foto…");
    const loc = await gps();
    const path = `solicitacoes/${alvo.id}/${crypto.randomUUID()}.jpg`;
    try {
      await enfileirar({ path, blob: await comprimir(files[0]), acao: { tipo: "etapa", sid: alvo.id, st: alvo.st, lat: loc?.lat ?? null, lng: loc?.lng ?? null, nota: nota.trim() } });
    } catch (e) { setOcupado(false); return setMsg("Não consegui guardar a foto: " + (e as Error).message); }
    if (arq.current) arq.current.value = "";
    setNota("");
    setMsg("Enviando foto…");
    await processarFila(sb);
    const ficou = (await listarFila()).some((i) => i.path === path);
    setOcupado(false);
    const recusa = recusados.get(path);
    if (recusa) { // o servidor não aceitou (não é falta de sinal): mostra o motivo e atualiza a tela
      recusados.delete(path);
      setMsg(textoRecusa(recusa));
      return router.refresh();
    }
    if (fim({ status: alvo.st })) pararRastreio(alvo.id);
    if (ficou) return setMsg("Sem sinal agora: a foto ficou guardada no celular. A etapa é registrada sozinha quando a internet voltar.");
    ir(fim({ status: alvo.st }) ? `/solicitacoes?v=feitos&d=${alvo.id}` : `/solicitacoes?d=${alvo.id}`);
  }
  async function urgente(s: Item, v: boolean) {
    const r = await sb.rpc("marcar_urgente", { sid: s.id, urgente: v });
    if (r.error) setMsg("Erro: " + r.error.message); else { if (v) avisar("urgente", s.id); router.refresh(); }
  }
  // Ao finalizar com foto: primeiro abre a observação (opcional, escrita ou falada) e depois a câmera
  const fotoBtn = (s: Item, st: string, rot: string) => alvo?.id === s.id && alvo.st === st ? (
    <div style={{ border: "2px solid #2e9e5b", borderRadius: 12, padding: 10, marginTop: 8 }}>
      <label htmlFor={"nota-" + s.id} style={{ fontWeight: 700 }}>Alguma observação? (opcional)</label>
      <p className="meta" style={{ margin: "2px 0 6px" }}>Ex.: faltou 1 saco de argamassa, entrego amanhã.</p>
      <Mic valor={nota} mudar={setNota} rotulo="Falar a observação" />
      <textarea id={"nota-" + s.id} rows={3} value={nota} onChange={(e) => setNota(e.target.value)} placeholder="Escreva ou toque em Falar a observação" />
      <button disabled={ocupado} onClick={() => arq.current?.click()}
        style={{ width: "100%", minHeight: 64, fontSize: 17, fontWeight: 700, display: "flex", gap: 10, alignItems: "center", justifyContent: "center", marginTop: 8, background: "#2e9e5b", borderColor: "#2e9e5b", color: "#000" }}>
        <Cam />Tirar foto e finalizar
      </button>
      <button disabled={ocupado} onClick={() => { setAlvo(null); setNota(""); }} className="meta" style={{ border: 0, background: "none", width: "100%", marginTop: 4 }}>Cancelar</button>
    </div>
  ) : (
    <button disabled={ocupado} onClick={() => { setAlvo({ id: s.id, st }); setNota(""); }}
      style={{ width: "100%", minHeight: 64, fontSize: 17, fontWeight: 700, display: "flex", gap: 10, alignItems: "center", justifyContent: "center", marginTop: 8, background: "#2e9e5b", borderColor: "#2e9e5b", color: "#000" }}>
      <Cam />{rot}
    </button>
  );
  const btn = (s: Item, st: string, rot: string) => <button disabled={ocupado} onClick={async () => mudar(s.id, st, undefined, st === "transito" ? await gps() : null)} style={{ flex: 1 }}>{rot}</button>;

  function acoes(s: Item) {
    const a: React.ReactNode[] = [];
    if (s.tipo === "material") {
      if (s.status === "solicitado" && rua) a.push(<div key="a" style={{ display: "flex", gap: 8, marginTop: 8 }}>{btn(s, "separacao", "Separado no galpão")}{btn(s, "compra", "Retirando na loja")}</div>);
      if ((s.status === "separacao" || s.status === "compra") && rua) a.push(<div key="b" style={{ display: "flex", gap: 8, marginTop: 8 }}>{btn(s, "transito", "Saí para entrega")}</div>);
      if (s.status === "transito" && rua) a.push(<div key="c">{fotoBtn(s, "entregue", "Entreguei: tirar foto")}</div>);
      if (s.status === "transito" && !rua && obraP) a.push(<div key="d" style={{ display: "flex", marginTop: 8 }}>{btn(s, "entregue", "Confirmar recebimento")}</div>);
    } else if (s.tipo === "retirada") {
      if (s.status === "solicitado" && logis) a.push(<div key="a" style={{ display: "flex", marginTop: 8 }}>{btn(s, "agendado", "Agendar retirada")}</div>);
      if ((s.status === "solicitado" || s.status === "agendado") && perfil !== "cliente" && perfil !== "arquiteta") a.push(<div key="b">{fotoBtn(s, "concluido", "Retirado: tirar foto")}</div>);
      if (s.status === "coletado" && logis) a.push(<div key="c" style={{ display: "flex", marginTop: 8 }}>{btn(s, "concluido", "Concluído (guardado ou descartado)")}</div>);
    } else {
      if (s.status === "solicitado" && logis) a.push(<div key="a" style={{ display: "flex", marginTop: 8 }}>{btn(s, "agendado", "Agendar")}</div>);
      if ((s.status === "solicitado" || s.status === "agendado") && perfil !== "cliente" && perfil !== "arquiteta") a.push(<div key="b">{fotoBtn(s, "concluido", "Organizado: tirar foto")}</div>);
    }
    return a;
  }

  function card(s: Item) {
    const wa = s.eventos.some((e) => e.status === "entregue" || e.status === "coletado") && s.obra.tel;
    const txt = `PROPAGAR APP: ${TIPO_NOME[s.tipo]} nº ${s.num} da ${s.obra.nome} foi ${s.status === "entregue" ? "entregue" : "atualizado"} (${stNome(s)}).`;
    return (
      <div key={s.id} id={"sol-" + s.id} className="card" style={destaque === s.id ? { outline: "3px solid var(--acc)" } : undefined}>
        <div style={{ display: "flex", gap: 10, alignItems: "start" }}>
          <span title={fim(s) ? "Concluído" : "Prazo"} style={{ width: 16, height: 16, borderRadius: "50%", background: cor(s), flex: "none", marginTop: 4 }} />
          <div style={{ flex: 1 }}>
            <b>{TIPO_NOME[s.tipo]} nº {s.num}</b>{s.tipo === "retirada" && s.subtipo && <span className="meta"> · {s.subtipo === "lixo" ? "Lixo/entulho" : "Material"}</span>}{s.urgente_em && !fim(s) && <b className="ruim"> · URGENTE</b>}
            <div className="meta">{s.obra.nome}{s.obra.apto ? ` · ${s.obra.apto}` : ""}</div>
            {s.obra.end && <a className="btn-mini" style={{ margin: "4px 0", fontSize: 14 }} href={`https://maps.google.com/?q=${encodeURIComponent(s.obra.end)}`} target="_blank" rel="noopener">📍 {endCurto(s.obra.end)}</a>}
            <div className="meta">Precisa até {dataBR(s.precisa_ate)} · <b>{stNome(s)}</b></div>
          </div>
        </div>
        {s.itens.length > 0 && <ul style={{ margin: "8px 0 0", paddingLeft: 20 }}>{s.itens.map((i, k) => <li key={k}>{i.qtd} {i.un} · {i.nome}{logis || rua ? <span className="meta"> ({i.local})</span> : null}</li>)}</ul>}
        {s.obs && <p style={{ margin: "8px 0 0" }}>{s.obs}</p>}
        {s.eventos.filter((e) => e.obs).map((e) => (
          <p key={"o" + e.id} style={{ margin: "8px 0 0", padding: "6px 8px", background: "#fff6d6", borderRadius: 8, fontSize: 14 }}>
            <b>Observação ({(e.status === "concluido" && s.tipo !== "material" ? (s.tipo === "organizacao" ? "Organizado" : "Retirado") : ST_NOME[e.status] ?? e.status).toLowerCase()}{e.por ? `, ${e.por}` : ""}):</b> {e.obs}
          </p>
        ))}
        {s.anexos.filter((a) => a.tipo === "pdf").map((a, k) => (
          <a key={"pdf" + k} href={a.url} target="_blank" rel="noopener" className="btn-caixa" style={{ justifyContent: "flex-start", minHeight: 52 }}>
            <span aria-hidden style={{ fontSize: 22 }}>📄</span><span style={{ flex: 1, minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", textAlign: "left" }}>Abrir pedido{a.nome ? `: ${a.nome}` : " (PDF)"}</span>
          </a>
        ))}
        {s.anexos.some((a) => a.tipo !== "pdf") && (
          <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginTop: 8 }}>
            {s.anexos.filter((a) => a.tipo !== "pdf").map((a, k) => a.tipo === "video"
              ? <video key={k} src={a.url} controls playsInline preload="metadata" style={{ width: 220, maxWidth: "100%", borderRadius: 8, background: "#000" }} />
              : <button key={k} type="button" onClick={() => abrir(s, a.url)} aria-label={"Abrir foto " + (k + 1) + " em tela cheia"} style={{ padding: 0, border: 0, minHeight: 0, background: "none" }}><img src={a.url} alt={"Foto " + (k + 1) + " do pedido"} style={{ width: 120, height: 90, objectFit: "cover", borderRadius: 8, display: "block" }} /></button>)}
          </div>
        )}
        {acoes(s)}
        {!fim(s) && (s.criado_por === eu || ["diretor", "engenheiro", "logistica"].includes(perfil) || logistica) && (
          <Link href={`/solicitacoes/editar?id=${s.id}`} style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 8, marginTop: 10, minHeight: 52, border: "1px solid var(--line)", borderRadius: 10, background: "var(--card)", color: "inherit", fontWeight: 700, fontSize: 17, textDecoration: "none" }}><span aria-hidden style={{ fontSize: 20 }}>✎</span>Editar pedido</Link>
        )}
        {s.status === "transito" && <MapaEntrega sid={s.id} />}
        {urg && !fim(s) && <button onClick={() => urgente(s, !s.urgente_em)} style={{ marginTop: 8, width: "100%", color: s.urgente_em ? "inherit" : "var(--bad)" }}>{s.urgente_em ? "Tirar urgência" : "Urgente"}</button>}
        <details style={{ marginTop: 8 }} open={destaque === s.id}>
          <summary className="meta" style={{ cursor: "pointer" }}>Linha do tempo</summary>
          <ol style={{ listStyle: "none", padding: 0, margin: "8px 0 0" }}>
            {s.eventos.map((e) => (
              <li key={e.id} style={{ borderLeft: "2px solid var(--line)", paddingLeft: 10, marginBottom: 8 }}>
                <div style={{ fontSize: 14, fontWeight: 600 }}>{e.status === "concluido" && s.tipo !== "material" ? (s.tipo === "organizacao" ? "Organizado" : "Retirado") : ST_NOME[e.status] ?? e.status}</div>
                <div className="meta" style={{ fontSize: 13 }}>{horaBR(e.em)}{e.por ? ` · ${e.por}` : ""}</div>{e.mapa && <a href={e.mapa} target="_blank" rel="noopener" className="btn-mini" style={{ marginTop: 4, minHeight: 38, fontSize: 14 }}>📍 Ver local</a>}
                {e.foto && <button type="button" onClick={() => abrir(s, e.foto as string)} aria-label="Abrir foto em tela cheia" style={{ padding: 0, border: 0, minHeight: 0, background: "none", display: "block" }}><img src={e.foto} alt="Foto" style={{ width: 120, height: 90, objectFit: "cover", borderRadius: 8, marginTop: 4, display: "block" }} /></button>}
                {e.obs && <div className="meta" style={{ fontSize: 13 }}>Obs.: {e.obs}</div>}
                {e.mudancas.length > 0 && <ul className="meta" style={{ fontSize: 13, margin: "2px 0 0", paddingLeft: 18 }}>{e.mudancas.map((m, k) => <li key={k}>{m}</li>)}</ul>}
              </li>
            ))}
          </ol>
          {wa && <a href={`https://wa.me/55${s.obra.tel.replace(/\D/g, "").replace(/^55/, "")}?text=${encodeURIComponent(txt)}`} target="_blank" rel="noopener" className="btn-caixa">Avisar {s.obra.resp} no WhatsApp</a>}
        </details>
      </div>
    );
  }

  const abertos = lista.filter((s) => !fim(s));
  const prio = abertos.filter((s) => s.urgente_em).sort((a, b) => (a.urgente_em! < b.urgente_em! ? -1 : 1));
  const fila = abertos.filter((s) => !s.urgente_em);
  const feitos = lista.filter(fim).reverse();

  return (
    <>
      {vis && <Visualizador midias={vis.m} inicial={vis.k} fechar={() => setVis(null)} />}
      <input ref={arq} type="file" accept="image/*" capture="environment" hidden onChange={(e) => comFoto(e.target.files)} />
      <div className="abas">
        <Link href="/solicitacoes" className={ver === "abertos" ? "on" : ""}>Em aberto ({abertos.length})</Link>
        <Link href="/solicitacoes?v=feitos" className={ver === "feitos" ? "on" : ""}>Concluídas ({feitos.length})</Link>
      </div>
      {perfil !== "motorista" && (
        <div style={{ display: "flex", gap: 6, marginBottom: 12 }}>
          {(["material", "retirada", "organizacao"] as const).map((t) => (
            <Link key={t} href={`/solicitacoes/nova?tipo=${t}`} className="card acc" style={{ flex: 1, margin: 0, padding: 10, textAlign: "center", fontWeight: 700, color: "#000" }}>
              + {t === "material" ? "Pedir material" : t === "retirada" ? "Retirar material" : "Organizar obra"}
            </Link>
          ))}
        </div>
      )}
      <p className="meta" style={{ display: "flex", gap: 12, flexWrap: "wrap" }}>
        <span>🟡 no prazo</span><span>🔴 fora do prazo</span><span>🟢 entregue / concluído</span>
      </p>
      {msg && <p className="aviso" role="alert">{msg}</p>}
      {ver === "abertos" ? (
        <>
          {prio.length > 0 && <><h3 className="ruim">Prioridade</h3>{prio.map(card)}</>}
          <h3>Fila (por ordem de pedido)</h3>
          {fila.length ? fila.map(card) : <p className="meta">Nada na fila.</p>}
        </>
      ) : feitos.length ? feitos.map(card) : <p className="meta">Nada concluído ainda.</p>}
    </>
  );
}
