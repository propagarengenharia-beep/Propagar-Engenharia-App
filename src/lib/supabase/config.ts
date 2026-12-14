// Endereço do projeto Supabase e chave pública (publishable). A chave pública pode ficar no código:
// ela vai para o navegador de qualquer forma e o acesso aos dados é controlado pelas regras (RLS) do banco.
// Variáveis de ambiente, se definidas, têm prioridade.
export const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL || "https://eswywqfcmdsfkrmsdhqe.supabase.co";
export const SUPABASE_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || "sb_publishable_gENwN4LOMwkYYlmlxOMo-g_yWhpOEO2";
