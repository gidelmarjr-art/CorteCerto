/** Erro que a tela pode mostrar para a pessoa. O resto vira 500, sem detalhe. */
export class ErroApi extends Error {
  readonly status: number;
  constructor(status: number, mensagem: string) { super(mensagem); this.status = status; }
}
/** Códigos do PostgreSQL que têm resposta própria. */
export const codigoDoBanco = (e: unknown) => (e instanceof Error && 'code' in e && typeof e.code === 'string' ? e.code : undefined);
export const SOBREPOSTO = '23P01', REPETIDO = '23505', SEM_PAR = '23503';
