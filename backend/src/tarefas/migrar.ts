import { readdir, readFile } from 'node:fs/promises';
import { transacao, type Banco } from '../banco.ts';

const PASTA = new URL('../../banco/', import.meta.url);

/** Aplica, em ordem, os arquivos .sql que este banco ainda não tem. Para mudar a estrutura, crie um novo: nunca edite um já aplicado. */
export async function migrar(banco: Banco): Promise<string[]> {
  const arquivos = (await readdir(PASTA)).filter((a) => a.endsWith('.sql')).sort();
  return transacao(banco, async (t) => {
    await t.query("select pg_advisory_xact_lock(hashtext('cortecerto migrar'))"); // dois servidores subindo juntos
    await t.query('create table if not exists migracoes (arquivo text primary key, aplicada_em timestamptz not null default now())');
    await t.query('alter table migracoes enable row level security');
    const feitas = new Set((await t.query<{ arquivo: string }>('select arquivo from migracoes')).rows.map((m) => m.arquivo)), novas = arquivos.filter((a) => !feitas.has(a));
    for (const a of novas) { await t.query(await readFile(new URL(a, PASTA), 'utf8')); await t.query('insert into migracoes (arquivo) values ($1)', [a]); }
    return novas;
  });
}
