// Status do RDO com os mesmos nomes e cores do Diário de Obra, que a equipe já conhece.
export const RDO_ST: Record<string, { nome: string; cor: string }> = {
  rascunho: { nome: "Preenchendo", cor: "#F28C00" },
  enviado: { nome: "Revisar", cor: "#d64933" },
  aprovado: { nome: "Aprovado", cor: "#2e9e5b" },
};
export const rdoSt = (s: string) => RDO_ST[s] ?? { nome: s, cor: "#777" };
export const numObra = (n: number) => (n === 0 ? "OBRA 00" : `OBRA ${n}`);
