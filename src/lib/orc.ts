// Solicitação de orçamento (pedido do usuário 22/12/2026): situações na ordem do funil
export const ORC_STATUS = [
  { v: "visita", rot: "Visita a fazer", cor: "#EBBE12" },
  { v: "visitado", rot: "Visitado", cor: "#4a90d9" },
  { v: "orcamento", rot: "Em orçamento", cor: "#8e6bd6" },
  { v: "enviado", rot: "Enviado ao cliente", cor: "#e08a2c" },
  { v: "fechado", rot: "Fechado", cor: "#2e9e5b" },
  { v: "nao_fechado", rot: "Não fechado", cor: "#999999" },
] as const;
export type OrcStatus = (typeof ORC_STATUS)[number]["v"];
export const orcInfo = (s: string) => ORC_STATUS.find((x) => x.v === s) ?? ORC_STATUS[0];
export const orcFinal = (s: string) => s === "fechado" || s === "nao_fechado";
