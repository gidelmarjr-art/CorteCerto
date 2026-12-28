import type { Banco } from '../banco.ts';
import { guardarSenha } from '../senha.ts';

/** Cria o login do painel ou troca a senha dele. Trocar a senha derruba quem estava dentro. */
export async function porDono(banco: Banco, email: string, senha: string) {
  if (senha.length < 10) throw new Error('A senha do dono precisa de 10 caracteres ou mais.');
  const { rows: [u] } = await banco.query<{ id: string }>('insert into usuarios (email, senha) values ($1, $2) on conflict (email) do update set senha = excluded.senha returning id', [email.trim().toLowerCase(), await guardarSenha(senha)]);
  await banco.query('delete from sessoes where usuario_id = $1', [u?.id]);
}
