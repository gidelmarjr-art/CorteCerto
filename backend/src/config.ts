/* Tudo o que muda de um ambiente para outro vem do .env ou da hospedagem. Falta alguma coisa? O servidor nem sobe. */
function obrigatoria(nome: string): string {
  const valor = process.env[nome]?.trim();
  if (!valor) throw new Error(`Falta ${nome}. No computador, copie .env.example para .env e preencha. Na hospedagem, cadastre a variável.`);
  return valor;
}
function numero(nome: string, padrao: number): number {
  const cru = process.env[nome], n = cru ? Number(cru) : padrao;
  if (!Number.isInteger(n) || n < 0) throw new Error(`${nome} precisa ser um número inteiro.`);
  return n;
}

export const naVercel = !!process.env.VERCEL;
export const producao = process.env.NODE_ENV === 'production' || naVercel;
export const urlDoBanco = () => obrigatoria('DATABASE_URL');
/** O certificado de quem hospeda o banco, em uma linha só. "npm run publicar" monta esta linha. */
export const certificadoDoBanco = () => process.env.BANCO_CERTIFICADO?.trim() || undefined;
/** As hospedagens costumam mandar a porta em PORT. */
export const porta = numero('PORTA', numero('PORT', 3333));
/** O segredo que o site manda junto de cada pedido. Com ele, o servidor acredita no endereço de visitante que o site informa. */
export const chaveDoSite = () => (producao ? obrigatoria('CHAVE_DO_SITE') : process.env.CHAVE_DO_SITE?.trim() || undefined);
