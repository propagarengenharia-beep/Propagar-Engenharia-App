// Aparece na hora em que a pessoa toca numa aba, enquanto a tela é montada no servidor.
export default function Carregando() {
  const bloco = (h: number, w = "100%") => <div style={{ height: h, width: w, borderRadius: 10, background: "var(--line)", opacity: 0.6, margin: "10px 0", animation: "pulsar 1.2s ease-in-out infinite" }} />;
  return (
    <main className="wrap" aria-busy="true" aria-label="Carregando">
      <style>{"@keyframes pulsar{0%,100%{opacity:.35}50%{opacity:.8}}"}</style>
      {bloco(28, "55%")}
      {bloco(90)}
      {bloco(90)}
      {bloco(90)}
      {bloco(90)}
    </main>
  );
}
