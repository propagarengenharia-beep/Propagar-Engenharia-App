export type Perfil = "diretor" | "engenheiro" | "encarregado" | "logistica" | "motorista" | "arquiteta" | "cliente";

export const PERFIL_NOME: Record<Perfil, string> = {
  diretor: "Diretor",
  engenheiro: "Engenheiro",
  encarregado: "Mestre / encarregado",
  logistica: "Logística",
  motorista: "Motorista (rua)",
  arquiteta: "Arquiteta parceira",
  cliente: "Cliente",
};

export const brl = (v: number | null | undefined) =>
  (v ?? 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL", maximumFractionDigits: 0 });
