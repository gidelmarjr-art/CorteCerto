import { createHash, randomBytes, scrypt, timingSafeEqual, type ScryptOptions } from 'node:crypto';

const CUSTO: ScryptOptions = { N: 2 ** 16, r: 8, p: 1, maxmem: 128 * 1024 * 1024 };
const derivar = (senha: string, sal: Buffer) => new Promise<Buffer>((ok, falha) => scrypt(senha.normalize('NFKC'), sal, 32, CUSTO, (e, chave) => (e ? falha(e) : ok(chave))));

export async function guardarSenha(senha: string): Promise<string> {
  const sal = randomBytes(16);
  return `${sal.toString('base64url')}.${(await derivar(senha, sal)).toString('base64url')}`;
}
/** Sem usuário, faz a mesma conta: o tempo de resposta não entrega quais e-mails existem. */
export async function confereSenha(senha: string, guardada: string | undefined): Promise<boolean> {
  const [sal = '', certa = ''] = (guardada ?? '').split('.'), chave = await derivar(senha, Buffer.from(sal, 'base64url')), esperada = Buffer.from(certa, 'base64url');
  return esperada.length === chave.length && timingSafeEqual(chave, esperada);
}

/** Um segredo que vai para a pessoa. O banco guarda só o resumo dele. */
export const novoCodigo = () => randomBytes(24).toString('base64url');
export const resumo = (codigo: string) => createHash('sha256').update(codigo).digest();
