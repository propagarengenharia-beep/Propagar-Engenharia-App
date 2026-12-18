export type Sol = {
  id: string; num: number; tipo: "material" | "retirada" | "organizacao"; obra_id: string; status: string;
  precisa_ate: string; obs: string; criado_em: string; urgente_em: string | null; criado_por?: string | null; subtipo?: "lixo" | "material" | null;
};
export const TIPO_NOME = { material: "Pedido de material", retirada: "Retirada de material", organizacao: "Organização da obra" } as const;
export const ST_NOME: Record<string, string> = {
  solicitado: "Solicitado", separacao: "Separado no galpão", compra: "Retirando na loja", transito: "Saiu para entrega",
  entregue: "Entregue", agendado: "Agendado", coletado: "Retirado da obra", concluido: "Concluído",
  urgente: "Marcado como urgente", nao_urgente: "Urgência retirada", editado: "Pedido editado",
};
export const stNome = (s: Pick<Sol, "tipo" | "status">) => (s.tipo === "organizacao" && s.status === "concluido" ? "Organizado" : s.tipo === "retirada" && s.status === "concluido" ? "Retirado" : ST_NOME[s.status] ?? s.status);
export const fim = (s: Pick<Sol, "status">) => s.status === "entregue" || s.status === "concluido";
export const hojeBR = () => new Date(Date.now() - 3 * 3600e3).toISOString().slice(0, 10);
// Bolinha: verde = entregue/concluído, vermelho = fora do prazo, amarelo = no prazo
export const cor = (s: Sol) => (fim(s) ? "#2e9e5b" : s.precisa_ate < hojeBR() ? "#d64933" : "#EBBE12");
export const dataBR = (d: string) => new Date(d.length === 10 ? d + "T12:00" : d).toLocaleDateString("pt-BR");
export const horaBR = (d: string) => new Date(d).toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });
