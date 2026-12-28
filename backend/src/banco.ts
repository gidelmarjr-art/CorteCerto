import { attachDatabasePool } from '@vercel/functions/db-connections';
import pg from 'pg';
import { certificadoDoBanco, naVercel } from './config.ts';

// numeric chega como texto; os preços da casa cabem num número comum
pg.types.setTypeParser(pg.types.builtins.NUMERIC, Number);

export type Banco = pg.Pool;
/** Serve tanto o banco quanto uma transação aberta. */
export type Consulta = Pick<pg.Pool, 'query'>;

const emPem = (linha: string) => `-----BEGIN CERTIFICATE-----\n${linha.match(/.{1,64}/g)?.join('\n')}\n-----END CERTIFICATE-----`;
/** Fora deste computador, a conversa com o banco é sempre cifrada e com o certificado conferido. Só "sslmode=disable" no endereço abre mão disso, para bancos em rede fechada. */
function conexao(url: string, certificado: string | undefined): pg.PoolConfig {
  const u = new URL(url), aberta = u.searchParams.get('sslmode') === 'disable' || (!certificado && ['localhost', '127.0.0.1', '[::1]'].includes(u.hostname));
  u.searchParams.delete('sslmode'); // no endereço, ele passaria por cima da linha de baixo
  return { connectionString: u.href, ssl: aberta ? false : certificado ? { ca: certificado.split(',').map(emPem) } : true };
}

export function criarBanco(url: string, certificado = certificadoDoBanco()): Banco {
  // na Vercel pode haver várias cópias do servidor, e o limite de conexões é de todas juntas
  const banco = new pg.Pool({ ...conexao(url, certificado), max: naVercel ? 5 : 10, connectionTimeoutMillis: 5000, idleTimeoutMillis: naVercel ? 5000 : 10_000 });
  // uma conexão parada pode cair; sem isto, o processo cairia junto
  banco.on('error', (e) => console.error('Conexão parada com o banco caiu:', e.message));
  if (naVercel) attachDatabasePool(banco); // solta as conexões antes de a Vercel pausar o servidor
  return banco;
}

/** Tudo dentro de "f" vale junto ou não vale nada. */
export async function transacao<T>(banco: Banco, f: (t: Consulta) => Promise<T>): Promise<T> {
  const t = await banco.connect();
  try {
    await t.query('begin');
    const r = await f(t);
    await t.query('commit');
    return r;
  } catch (e) {
    await t.query('rollback').catch(() => {});
    throw e;
  } finally { t.release(); }
}
