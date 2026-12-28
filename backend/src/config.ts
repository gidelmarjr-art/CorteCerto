/* Tudo o que muda de um ambiente para outro vem do .env. Falta alguma coisa? O servidor nem sobe. */
function obrigatoria(nome: string): string {
  const valor = process.env[nome];
  if (!valor) throw new Error(`Falta ${nome}. Copie .env.example para .env e preencha.`);
  return valor;
}
function numero(nome: string, padrao: number): number {
  const cru = process.env[nome], n = cru ? Number(cru) : padrao;
  if (!Number.isInteger(n) || n < 0) throw new Error(`${nome} precisa ser um número inteiro.`);
  return n;
}

export const producao = process.env.NODE_ENV === 'production';
export const urlDoBanco = () => obrigatoria('DATABASE_URL');
/** As hospedagens costumam mandar a porta em PORT. */
export const porta = numero('PORTA', numero('PORT', 3333));
/** De quais endereços aceitar o "quem pediu foi fulano". O site repassa os pedidos, então ele precisa estar aqui. */
export const proxies = process.env.PROXIES || false;
