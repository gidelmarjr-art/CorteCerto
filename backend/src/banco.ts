import pg from 'pg';

// numeric chega como texto; os preços da casa cabem num número comum
pg.types.setTypeParser(pg.types.builtins.NUMERIC, Number);

export type Banco = pg.Pool;
/** Serve tanto o banco quanto uma transação aberta. */
export type Consulta = Pick<pg.Pool, 'query'>;

export function criarBanco(url: string): Banco {
  const banco = new pg.Pool({ connectionString: url, max: 10, connectionTimeoutMillis: 5000 });
  // uma conexão parada pode cair; sem isto, o processo cairia junto
  banco.on('error', (e) => console.error('Conexão parada com o banco caiu:', e.message));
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
