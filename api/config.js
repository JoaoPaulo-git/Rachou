// Configuração pública que o app lê ao abrir (GET /api/config).
// Nada aqui é segredo: a chave do Supabase é a "publishable" e a da Anthropic nunca sai do servidor.
import { SUPABASE_URL, SUPABASE_ANON_KEY } from "./_supabase.js";

export default function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  res.status(200).json({
    supabaseUrl: SUPABASE_URL,
    supabaseAnonKey: SUPABASE_ANON_KEY,
    ai: !!process.env.ANTHROPIC_API_KEY,          // liga a leitura de cupom e reserva pelo Claude
    google: process.env.LOGIN_GOOGLE === "1",      // mostra "Continuar com Google" (configure o provedor no Supabase antes)
  });
}
