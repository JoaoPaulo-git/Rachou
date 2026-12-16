// Endereço e chave pública ("publishable") do Supabase, usados pelas funções do servidor.
// As variáveis de ambiente do Vercel têm prioridade; sem elas, vale o projeto padrão
// (o mesmo que está no topo de assets/app.js). Arquivos com "_" na frente não viram rota.
export const SUPABASE_URL = process.env.SUPABASE_URL || "https://heuwevqyzavezyhoagtu.supabase.co";
export const SUPABASE_ANON_KEY = process.env.SUPABASE_ANON_KEY || "sb_publishable_tP-7UuV_C9HrDdqHC3AZrA_YHapM2HC";
