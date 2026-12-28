/* Onde está o back end e a chave que prova a ele que o pedido veio deste site. Só o servidor lê este arquivo. */
const naVercel = !!process.env.VERCEL;
function variavel(nome: 'API_URL' | 'CHAVE_DO_SITE'): string | undefined {
  const valor = process.env[nome]?.trim();
  if (!valor && naVercel) throw new Error(`Falta ${nome} nas variáveis deste projeto na Vercel. O passo a passo está em docs/publicar.md.`);
  return valor || undefined;
}

const endereco = (variavel('API_URL') ?? 'http://localhost:3333').replace(/\/+$/, '');
/** Aceita o endereço como a Vercel mostra, sem "https://" na frente. */
export const API = /^https?:\/\//.test(endereco) ? endereco : `https://${endereco}`;
export const CHAVE = variavel('CHAVE_DO_SITE');
/** O endereço do próprio site. Na Vercel vem sozinho, e já com o domínio próprio quando houver um. */
export const SITE = process.env.NEXT_PUBLIC_SITE_URL?.trim() || (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : 'http://localhost:3000');
