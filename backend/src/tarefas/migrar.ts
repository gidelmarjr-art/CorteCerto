import { readdir, readFile } from 'node:fs/promises';
import { transacao, type Banco, type Consulta } from '../banco.ts';

const PASTA = new URL('../../banco/', import.meta.url);

/** Alguém já rodou este arquivo à mão, no SQL Editor do Supabase? Sim, se todas as tabelas que ele cria existem: o editor aplica o arquivo inteiro ou nada. */
async function feitoAMao(t: Consulta, sql: string): Promise<boolean> {
  const tabelas = [...sql.matchAll(/^create table (\w+)/gm)].map((m) => m[1]);
  if (!tabelas.length) return false;
  const { rows } = await t.query("select 1 from pg_class where relkind = 'r' and relnamespace = 'public'::regnamespace and relname = any($1)", [tabelas]);
  return rows.length === tabelas.length;
}

/** Aplica, em ordem, os arquivos .sql que este banco ainda não tem. Para mudar a estrutura, crie um novo: nunca edite um já aplicado. */
export async function migrar(banco: Banco): Promise<string[]> {
  const arquivos = (await readdir(PASTA)).filter((a) => a.endsWith('.sql')).sort();
  return transacao(banco, async (t) => {
    await t.query("select pg_advisory_xact_lock(hashtext('cortecerto migrar'))"); // dois servidores subindo juntos
    await t.query('create table if not exists migracoes (arquivo text primary key, aplicada_em timestamptz not null default now())');
    await t.query('alter table migracoes enable row level security');
    const novas: string[] = [], feitas = new Set((await t.query<{ arquivo: string }>('select arquivo from migracoes')).rows.map((m) => m.arquivo));
    for (const a of arquivos.filter((x) => !feitas.has(x))) {
      const sql = await readFile(new URL(a, PASTA), 'utf8');
      if (!(await feitoAMao(t, sql))) { await t.query(sql); novas.push(a); }
      await t.query('insert into migracoes (arquivo) values ($1)', [a]);
    }
    return novas;
  });
}
