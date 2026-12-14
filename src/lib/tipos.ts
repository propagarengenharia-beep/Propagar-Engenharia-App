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

// Login pode ser e-mail ou só um nome ("thaiane" vira thaiane@propagar.app por dentro).
export const loginParaEmail = (login: string) => {
  const l = login.trim().toLowerCase();
  return l.includes("@") ? l : `${l}@propagar.app`;
};
export const emailParaLogin = (email: string) => email.endsWith("@propagar.app") ? email.slice(0, -13) : email;
